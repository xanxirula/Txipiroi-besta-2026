"""
One-off script: clear all festivities/slots/registrations and load the real data
provided by the user. Run with: python /app/backend/reseed_real.py
"""
import asyncio
import os
import sys
import uuid
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")

mongo_url = os.environ["MONGO_URL"]
db_name = os.environ["DB_NAME"]


# (festivity_name, description, [ (title, day, time, capacity), ... ])
DATA = [
    (
        "Pintxo pote",
        "Irandatz Ikastola",
        [
            ("Taloak + taberna", "2026-10-16", "17:00 - 22:00", 6),
            ("Taloak + taberna", "2027-02-06", "17:00 - 22:00", 6),
            ("Taloak + taberna", "2027-04-03", "17:00 - 22:00", 6),
        ],
    ),
    (
        "Txokolatezko egutegiak",
        "Egutegi salmenta",
        [
            ("Goizeko txanda", "2026-10-18", "08:00 - 12:00", 15),
            ("Arratsaldeko txanda", "2026-10-18", "12:00 - 16:00", 14),
            ("Goizeko txanda", "2026-10-19", "08:00 - 12:00", 15),
            ("Arratsaldeko txanda", "2026-10-19", "12:00 - 16:00", 15),
            ("Arratsaldeko txanda", "2026-10-20", "16:00 - 20:00", 6),
            (
                "Egutegien salmenta konkretu batzuk",
                "Eskaeren arabera",
                "Egun osoa",
                14,
            ),
        ],
    ),
    (
        "Bixintxoak",
        "Gaztelu Aretoa",
        [("Bixintxoak", "2027-01-24", "Egun osoa", 44)],
    ),
    (
        "Ihauteriak",
        "Gaztelu aretoko goiko plaza",
        [("Ihauteriak", "2027-02-21", "Egun osoa", 27)],
    ),
    (
        "Maiatz Lili",
        "Lore besta",
        [
            ("Lore sortak egin", "2027-04-30", "17:00 - 20:00", 20),
            ("Lore salmenta", "2027-05-01", "Egun osoa", 14),
        ],
    ),
    (
        "Ikastolaren eguna",
        "Irandatz ikastola",
        [("Ikastolaren eguna", "2027-06-07", "Egun osoa", 40)],
    ),
    (
        "Sagardon eguna",
        "Errepublika plaza",
        [("Sagardon eguna", "2027-06-13", "Egun osoa", 20)],
    ),
    (
        "Udaburu sua",
        "Gazteluzar frontoiaren belardia",
        [("Udaburu sua", "2027-06-23", "Egun osoa", 18)],
    ),
    (
        "Txipiroi besta",
        "Mimosak etorbidea",
        [("Txipiroi besta", "2027-07-13", "Egun osoa", 38)],
    ),
    (
        "Euskal besta",
        "Ondarraitz estadioa",
        [("Euskal besta", "2027-08-09", "Egun osoa", 36)],
    ),
]


async def main():
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]

    print(f"[reseed] Connected to {db_name}")
    # Clear collections
    await db.registrations.delete_many({})
    await db.slots.delete_many({})
    await db.festivities.delete_many({})
    print("[reseed] Cleared festivities/slots/registrations")

    slot_count = 0
    for f_order, (name, desc, slots) in enumerate(DATA):
        fest_id = str(uuid.uuid4())
        await db.festivities.insert_one(
            {"id": fest_id, "name": name, "description": desc, "order": f_order}
        )
        for s_order, (title, day, time, capacity) in enumerate(slots):
            await db.slots.insert_one(
                {
                    "id": str(uuid.uuid4()),
                    "festivity_id": fest_id,
                    "title": title,
                    "day": day,
                    "time": time,
                    "capacity": capacity,
                    "registered_count": 0,
                    "order": slot_count,
                }
            )
            slot_count += 1
        print(f"[reseed] {name}: {len(slots)} slots")

    print(f"[reseed] DONE — {len(DATA)} festivities, {slot_count} slots inserted")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
