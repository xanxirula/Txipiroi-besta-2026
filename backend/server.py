"""
Jaietako Txandak - Festivity Slot Registration Backend
Atomic capacity-checked registration using MongoDB findOneAndUpdate.
"""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import asyncio
import logging
import uuid
import secrets
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone, timedelta

import bcrypt
import jwt
import resend

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# Mongo
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# Resend
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "onboarding@resend.dev")
if RESEND_API_KEY:
    resend.api_key = RESEND_API_KEY

# Auth
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_DAYS = 30
ADMIN_EMAIL = os.environ["ADMIN_EMAIL"].lower().strip()
ADMIN_PASSWORD = os.environ["ADMIN_PASSWORD"]
LOCKOUT_THRESHOLD = 5
LOCKOUT_MINUTES = 15

app = FastAPI(title="Jaietako Txandak API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ---------- Models ----------
class Slot(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    festivity_id: str
    title: str  # sub-organization / role e.g. "Sukaldea (Kitchen)"
    day: str  # human friendly date e.g. "2026-02-05" or "Larunbata"
    time: str  # e.g. "10:00 - 14:00"
    capacity: int
    registered_count: int = 0
    order: int = 0


class SlotCreate(BaseModel):
    festivity_id: str
    title: str
    day: str
    time: str
    capacity: int
    order: int = 0


class SlotUpdate(BaseModel):
    title: Optional[str] = None
    day: Optional[str] = None
    time: Optional[str] = None
    capacity: Optional[int] = None
    order: Optional[int] = None


class Festivity(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: Optional[str] = ""
    order: int = 0


class FestivityCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    order: int = 0


class FestivityUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    order: Optional[int] = None


class FestivityWithSlots(Festivity):
    slots: List[Slot] = []


class Registration(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    slot_id: str
    festivity_id: str
    name: str
    email: EmailStr
    phone: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class RegistrationCreate(BaseModel):
    slot_id: str
    name: str
    email: EmailStr
    phone: str


# ---------- Email helper ----------
def _build_email_html(reg: Registration, slot: Slot, festivity: Festivity) -> str:
    return f"""
    <table width="100%" cellpadding="0" cellspacing="0" style="font-family: Arial, sans-serif; background:#FDFBF7; padding:24px;">
      <tr><td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#FFFFFF; border:1px solid rgba(0,0,0,0.08); border-radius:16px; padding:32px;">
          <tr><td>
            <p style="font-size:12px; letter-spacing:2px; color:#C54A3B; margin:0 0 8px 0;">JAIETAKO TXANDAK</p>
            <h2 style="font-size:22px; color:#1F2937; margin:0 0 16px 0;">Eskerrik asko, {reg.name}!</h2>
            <p style="font-size:15px; color:#4B5563; line-height:1.6; margin:0 0 16px 0;">
              Zure izen-ematea ondo burutu da. Hona hemen xehetasunak:
            </p>
            <table width="100%" cellpadding="8" cellspacing="0" style="background:#F5F2EA; border-radius:12px; color:#1F2937; font-size:14px;">
              <tr><td style="font-weight:bold;">Jaia</td><td>{festivity.name}</td></tr>
              <tr><td style="font-weight:bold;">Txanda</td><td>{slot.title}</td></tr>
              <tr><td style="font-weight:bold;">Eguna</td><td>{slot.day}</td></tr>
              <tr><td style="font-weight:bold;">Ordutegia</td><td>{slot.time}</td></tr>
            </table>
            <p style="font-size:13px; color:#6B7280; margin:20px 0 0 0;">Aurrera!</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
    """


async def _send_confirmation_email(reg: Registration, slot: Slot, festivity: Festivity) -> None:
    if not RESEND_API_KEY:
        logger.info("RESEND_API_KEY not set — skipping email send.")
        return
    try:
        params = {
            "from": SENDER_EMAIL,
            "to": [reg.email],
            "subject": f"Izen-ematea baieztatua — {festivity.name}",
            "html": _build_email_html(reg, slot, festivity),
        }
        await asyncio.to_thread(resend.Emails.send, params)
        logger.info(f"Confirmation email sent to {reg.email}")
    except Exception as e:
        logger.error(f"Resend send failed: {e}")


# ---------- Auth ----------
class LoginPayload(BaseModel):
    email: EmailStr
    password: str


class LoginResponse(BaseModel):
    token: str
    email: str
    expires_at: str


def _hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def _create_token(email: str) -> tuple[str, datetime]:
    expires = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRY_DAYS)
    payload = {"sub": email, "exp": expires, "type": "admin"}
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return token, expires


async def _check_lockout(identifier: str) -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=LOCKOUT_MINUTES)
    cutoff_iso = cutoff.isoformat()
    fails = await db.login_attempts.count_documents(
        {"identifier": identifier, "at": {"$gte": cutoff_iso}, "success": False}
    )
    if fails >= LOCKOUT_THRESHOLD:
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed attempts. Try again in {LOCKOUT_MINUTES} minutes.",
        )


async def _log_attempt(identifier: str, success: bool) -> None:
    await db.login_attempts.insert_one(
        {
            "identifier": identifier,
            "success": success,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    )


async def require_admin(request: Request) -> dict:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = auth_header[7:]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "admin":
            raise HTTPException(status_code=401, detail="Invalid token type")
        if payload.get("sub", "").lower() != ADMIN_EMAIL:
            raise HTTPException(status_code=401, detail="Invalid admin")
        return {"email": payload["sub"]}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


@api_router.post("/auth/login", response_model=LoginResponse)
async def admin_login(payload: LoginPayload, request: Request):
    email = payload.email.lower().strip()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"

    await _check_lockout(identifier)

    admin = await db.admin_users.find_one({"email": ADMIN_EMAIL}, {"_id": 0})
    valid = (
        admin is not None
        and email == ADMIN_EMAIL
        and _verify_password(payload.password, admin["password_hash"])
    )

    await _log_attempt(identifier, valid)

    if not valid:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token, expires = _create_token(ADMIN_EMAIL)
    return LoginResponse(token=token, email=ADMIN_EMAIL, expires_at=expires.isoformat())


@api_router.get("/auth/me")
async def admin_me(admin: dict = Depends(require_admin)):
    return admin


# ---------- Festivities endpoints ----------
@api_router.get("/festivities", response_model=List[FestivityWithSlots])
async def list_festivities():
    fests = await db.festivities.find({}, {"_id": 0}).sort("order", 1).to_list(1000)
    slots = await db.slots.find({}, {"_id": 0}).sort("order", 1).to_list(2000)
    by_fest: dict = {}
    for s in slots:
        by_fest.setdefault(s["festivity_id"], []).append(s)
    result = []
    for f in fests:
        result.append({**f, "slots": by_fest.get(f["id"], [])})
    return result


@api_router.post("/admin/recompute-counters")
async def recompute_counters(admin: dict = Depends(require_admin)):
    """Recompute registered_count for every slot from actual registrations.
    Useful if any drift has occurred."""
    slots = await db.slots.find({}, {"_id": 0, "id": 1, "registered_count": 1}).to_list(2000)
    fixed = []
    for s in slots:
        actual = await db.registrations.count_documents({"slot_id": s["id"]})
        if actual != s.get("registered_count", 0):
            await db.slots.update_one(
                {"id": s["id"]}, {"$set": {"registered_count": actual}}
            )
            fixed.append({"slot_id": s["id"], "old": s.get("registered_count", 0), "new": actual})
    return {"status": "ok", "fixed_count": len(fixed), "fixed": fixed}


@api_router.post("/festivities", response_model=Festivity)
async def create_festivity(payload: FestivityCreate, admin: dict = Depends(require_admin)):
    f = Festivity(**payload.model_dump())
    await db.festivities.insert_one(f.model_dump())
    return f


@api_router.patch("/festivities/{festivity_id}", response_model=Festivity)
async def update_festivity(festivity_id: str, payload: FestivityUpdate, admin: dict = Depends(require_admin)):
    update_doc = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update_doc:
        raise HTTPException(status_code=400, detail="No fields to update")
    res = await db.festivities.find_one_and_update(
        {"id": festivity_id}, {"$set": update_doc}, return_document=True, projection={"_id": 0}
    )
    if not res:
        raise HTTPException(status_code=404, detail="Festivity not found")
    return res


@api_router.delete("/festivities/{festivity_id}")
async def delete_festivity(festivity_id: str, admin: dict = Depends(require_admin)):
    await db.slots.delete_many({"festivity_id": festivity_id})
    await db.registrations.delete_many({"festivity_id": festivity_id})
    res = await db.festivities.delete_one({"id": festivity_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Festivity not found")
    return {"status": "deleted"}


# ---------- Slots endpoints ----------
@api_router.post("/slots", response_model=Slot)
async def create_slot(payload: SlotCreate, admin: dict = Depends(require_admin)):
    fest = await db.festivities.find_one({"id": payload.festivity_id}, {"_id": 0})
    if not fest:
        raise HTTPException(status_code=404, detail="Festivity not found")
    s = Slot(**payload.model_dump())
    await db.slots.insert_one(s.model_dump())
    return s


@api_router.patch("/slots/{slot_id}", response_model=Slot)
async def update_slot(slot_id: str, payload: SlotUpdate, admin: dict = Depends(require_admin)):
    update_doc = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update_doc:
        raise HTTPException(status_code=400, detail="No fields to update")
    res = await db.slots.find_one_and_update(
        {"id": slot_id}, {"$set": update_doc}, return_document=True, projection={"_id": 0}
    )
    if not res:
        raise HTTPException(status_code=404, detail="Slot not found")
    return res


@api_router.delete("/slots/{slot_id}")
async def delete_slot(slot_id: str, admin: dict = Depends(require_admin)):
    await db.registrations.delete_many({"slot_id": slot_id})
    res = await db.slots.delete_one({"id": slot_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Slot not found")
    return {"status": "deleted"}


# ---------- Registration (ATOMIC) ----------
@api_router.post("/registrations", response_model=Registration)
async def create_registration(payload: RegistrationCreate):
    """
    Atomic capacity check using MongoDB findOneAndUpdate.
    We only increment registered_count if it is strictly less than capacity.
    This prevents race conditions when many users register concurrently.
    """
    slot_doc = await db.slots.find_one_and_update(
        {"id": payload.slot_id, "$expr": {"$lt": ["$registered_count", "$capacity"]}},
        {"$inc": {"registered_count": 1}},
        return_document=True,
        projection={"_id": 0},
    )
    if not slot_doc:
        # Either slot doesn't exist or it's full
        existing = await db.slots.find_one({"id": payload.slot_id}, {"_id": 0})
        if not existing:
            raise HTTPException(status_code=404, detail="Slot not found")
        raise HTTPException(status_code=409, detail="Slot is full")

    reg = Registration(
        slot_id=payload.slot_id,
        festivity_id=slot_doc["festivity_id"],
        name=payload.name.strip(),
        email=payload.email,
        phone=payload.phone.strip(),
    )
    await db.registrations.insert_one(reg.model_dump())

    fest_doc = await db.festivities.find_one({"id": slot_doc["festivity_id"]}, {"_id": 0})
    if fest_doc:
        # Fire & forget — do not block API response
        asyncio.create_task(
            _send_confirmation_email(reg, Slot(**slot_doc), Festivity(**fest_doc))
        )
    return reg


@api_router.get("/registrations", response_model=List[Registration])
async def list_registrations(
    slot_id: Optional[str] = None,
    festivity_id: Optional[str] = None,
    admin: dict = Depends(require_admin),
):
    q: dict = {}
    if slot_id:
        q["slot_id"] = slot_id
    if festivity_id:
        q["festivity_id"] = festivity_id
    regs = await db.registrations.find(q, {"_id": 0}).sort("created_at", -1).to_list(5000)
    return regs


@api_router.delete("/registrations/{registration_id}")
async def delete_registration(registration_id: str, admin: dict = Depends(require_admin)):
    reg = await db.registrations.find_one({"id": registration_id}, {"_id": 0})
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")
    await db.registrations.delete_one({"id": registration_id})
    # Decrement registered_count (never below 0)
    await db.slots.update_one(
        {"id": reg["slot_id"], "registered_count": {"$gt": 0}},
        {"$inc": {"registered_count": -1}},
    )
    return {"status": "deleted"}


# ---------- Seed ----------
DEFAULT_FESTIVITIES = [
    ("San Sebastian — Danborrada", "Donostiako jai handia, danborradaren inguruan."),
    ("Inauteriak", "Karnabalak: mozorroak, dantza eta jaia herrian."),
    ("Santa Ageda", "Bezperako kantua eta ohiturak."),
    ("San Prudentzio", "Arabako patroiaren ospakizuna."),
    ("Donibane Sua", "San Juan sua eta uda hasiera."),
    ("San Fermin", "Iruñeko jaiak, entzierroak."),
    ("Aste Nagusia", "Bilbo eta Donostiako uztaileko jai nagusia."),
    ("Santo Tomas Azoka", "Abenduko herri azoka eta txistorra."),
    ("Olentzero", "Eguberriak — Olentzeroren etorrera."),
    ("Euskararen Eguna", "Euskararen ospakizuna abenduaren 3an."),
]

# 17 slots distributed across the 10 festivities
DEFAULT_SLOTS = [
    # San Sebastian — Danborrada (2)
    (0, "Sukaldea — Goizeko txanda", "2026-01-20", "06:00 - 10:00", 6),
    (0, "Barra — Arratsaldea", "2026-01-20", "16:00 - 20:00", 8),
    # Inauteriak (2)
    (1, "Mozorro lehiaketa antolaketa", "2026-02-14", "10:00 - 14:00", 5),
    (1, "Txosna — Gaueko txanda", "2026-02-14", "20:00 - 02:00", 10),
    # Santa Ageda (1)
    (2, "Kantari taldea laguntzaileak", "2026-02-04", "18:00 - 22:00", 4),
    # San Prudentzio (1)
    (3, "Tortilla lehiaketa", "2026-04-27", "11:00 - 15:00", 6),
    # Donibane Sua (2)
    (4, "Sua prestatzea", "2026-06-23", "18:00 - 22:00", 8),
    (4, "Barra — Gaua", "2026-06-23", "22:00 - 03:00", 6),
    # San Fermin (2)
    (5, "Txupinazo — Antolaketa", "2026-07-06", "10:00 - 13:00", 10),
    (5, "Entzierro laguntzaileak", "2026-07-07", "07:00 - 09:00", 6),
    # Aste Nagusia (2)
    (6, "Txosna eraikitzea", "2026-08-15", "08:00 - 12:00", 8),
    (6, "Sukaldea — Bazkaria", "2026-08-16", "11:00 - 16:00", 6),
    # Santo Tomas Azoka (1)
    (7, "Txistorra postua", "2026-12-21", "09:00 - 14:00", 5),
    # Olentzero (2)
    (8, "Olentzeroren konitiba", "2026-12-24", "17:00 - 20:00", 12),
    (8, "Txokolatea banatzea", "2026-12-24", "16:00 - 19:00", 4),
    # Euskararen Eguna (2)
    (9, "Eskolarteko ekitaldia", "2026-12-03", "10:00 - 13:00", 6),
    (9, "Kontzertua — Atezaintza", "2026-12-03", "20:00 - 00:00", 6),
]


@api_router.post("/seed")
async def seed():
    """Seed default data only if collections are empty."""
    if await db.festivities.count_documents({}) > 0:
        return {"status": "already_seeded"}

    fest_ids = []
    for i, (name, desc) in enumerate(DEFAULT_FESTIVITIES):
        f = Festivity(name=name, description=desc, order=i)
        await db.festivities.insert_one(f.model_dump())
        fest_ids.append(f.id)

    for order, (fest_idx, title, day, time, cap) in enumerate(DEFAULT_SLOTS):
        s = Slot(
            festivity_id=fest_ids[fest_idx],
            title=title,
            day=day,
            time=time,
            capacity=cap,
            order=order,
        )
        await db.slots.insert_one(s.model_dump())
    return {"status": "seeded", "festivities": len(fest_ids), "slots": len(DEFAULT_SLOTS)}


@api_router.get("/")
async def root():
    return {"message": "Jaietako Txandak API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    # Auto-seed festivities on first run
    if await db.festivities.count_documents({}) == 0:
        logger.info("Database empty — seeding default festivities & slots.")
        await seed()

    # Self-heal: recompute registered_count from actual registrations on every startup
    drift = 0
    async for s in db.slots.find({}, {"_id": 0, "id": 1, "registered_count": 1}):
        actual = await db.registrations.count_documents({"slot_id": s["id"]})
        if actual != s.get("registered_count", 0):
            await db.slots.update_one(
                {"id": s["id"]}, {"$set": {"registered_count": actual}}
            )
            drift += 1
    if drift > 0:
        logger.info(f"Startup self-heal: fixed {drift} slot counter(s).")

    # Admin seeding (idempotent): create or update bcrypt hash if .env password changed
    existing = await db.admin_users.find_one({"email": ADMIN_EMAIL})
    if existing is None:
        await db.admin_users.insert_one(
            {
                "email": ADMIN_EMAIL,
                "password_hash": _hash_password(ADMIN_PASSWORD),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        logger.info(f"Admin user seeded: {ADMIN_EMAIL}")
    elif not _verify_password(ADMIN_PASSWORD, existing["password_hash"]):
        await db.admin_users.update_one(
            {"email": ADMIN_EMAIL},
            {"$set": {"password_hash": _hash_password(ADMIN_PASSWORD)}},
        )
        logger.info(f"Admin password updated from .env: {ADMIN_EMAIL}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
