"""
Backend tests for Jaietako Txandak (Basque Festivity Slot Registration).
Covers: seed, CRUD (festivities, slots, registrations), atomic concurrency,
        validation, email-key-missing safe handling.
"""
import os
import asyncio
import uuid
import pytest
import requests
import httpx

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://volunteer-shifts-2.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


# --------- Fixtures ---------
@pytest.fixture(scope="module")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# --------- Health / Seed ---------
class TestHealthAndSeed:
    def test_root(self, api_client):
        r = api_client.get(f"{API}/")
        assert r.status_code == 200
        assert "message" in r.json()

    def test_festivities_seeded(self, api_client):
        r = api_client.get(f"{API}/festivities")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) == 10, f"Expected 10 festivities, got {len(data)}"
        total_slots = sum(len(f["slots"]) for f in data)
        assert total_slots == 18, f"Expected 18 slots, got {total_slots}"
        # Validate slot fields
        f0 = data[0]
        assert "id" in f0 and "name" in f0 and "slots" in f0
        s0 = f0["slots"][0]
        for k in ("id", "festivity_id", "title", "day", "time", "capacity", "registered_count"):
            assert k in s0
        # no Mongo _id leaks
        assert "_id" not in f0
        assert "_id" not in s0


# --------- Festivities CRUD ---------
class TestFestivityCRUD:
    created_id = None

    def test_create_festivity(self, api_client):
        payload = {"name": "TEST_Festival", "description": "TEST desc", "order": 99}
        r = api_client.post(f"{API}/festivities", json=payload)
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == "TEST_Festival"
        assert "id" in data
        TestFestivityCRUD.created_id = data["id"]

    def test_patch_festivity(self, api_client):
        fid = TestFestivityCRUD.created_id
        r = api_client.patch(f"{API}/festivities/{fid}", json={"name": "TEST_Festival_Edited"})
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Festival_Edited"
        # verify via list
        r2 = api_client.get(f"{API}/festivities")
        names = [f["name"] for f in r2.json()]
        assert "TEST_Festival_Edited" in names

    def test_patch_festivity_404(self, api_client):
        r = api_client.patch(f"{API}/festivities/nonexistent-id", json={"name": "x"})
        assert r.status_code == 404

    def test_delete_festivity_cascades(self, api_client):
        fid = TestFestivityCRUD.created_id
        # create a slot under it then verify cascade
        slot = api_client.post(f"{API}/slots", json={
            "festivity_id": fid, "title": "TEST_slot", "day": "2026-01-01",
            "time": "10:00", "capacity": 3
        }).json()
        # delete festivity
        r = api_client.delete(f"{API}/festivities/{fid}")
        assert r.status_code == 200
        # slot should be gone too — verify by trying to register
        reg = api_client.post(f"{API}/registrations", json={
            "slot_id": slot["id"], "name": "x", "email": "x@x.com", "phone": "1"
        })
        assert reg.status_code == 404


# --------- Slot CRUD ---------
class TestSlotCRUD:
    fest_id = None
    slot_id = None

    def test_setup(self, api_client):
        f = api_client.post(f"{API}/festivities", json={"name": "TEST_SlotFest"}).json()
        TestSlotCRUD.fest_id = f["id"]

    def test_create_slot(self, api_client):
        r = api_client.post(f"{API}/slots", json={
            "festivity_id": TestSlotCRUD.fest_id,
            "title": "TEST_slot",
            "day": "2026-03-01",
            "time": "12:00 - 14:00",
            "capacity": 2,
        })
        assert r.status_code == 200
        TestSlotCRUD.slot_id = r.json()["id"]
        assert r.json()["registered_count"] == 0

    def test_create_slot_invalid_festivity(self, api_client):
        r = api_client.post(f"{API}/slots", json={
            "festivity_id": "bad-id", "title": "x", "day": "x", "time": "x", "capacity": 1
        })
        assert r.status_code == 404

    def test_patch_slot(self, api_client):
        r = api_client.patch(f"{API}/slots/{TestSlotCRUD.slot_id}", json={"capacity": 5})
        assert r.status_code == 200
        assert r.json()["capacity"] == 5

    def test_delete_slot(self, api_client):
        r = api_client.delete(f"{API}/slots/{TestSlotCRUD.slot_id}")
        assert r.status_code == 200
        # cleanup festivity
        api_client.delete(f"{API}/festivities/{TestSlotCRUD.fest_id}")


# --------- Registration & Validation ---------
class TestRegistration:
    fest_id = None
    slot_id = None

    def test_setup(self, api_client):
        f = api_client.post(f"{API}/festivities", json={"name": "TEST_RegFest"}).json()
        TestRegistration.fest_id = f["id"]
        s = api_client.post(f"{API}/slots", json={
            "festivity_id": f["id"], "title": "T", "day": "d", "time": "t", "capacity": 3
        }).json()
        TestRegistration.slot_id = s["id"]

    def test_valid_registration(self, api_client):
        r = api_client.post(f"{API}/registrations", json={
            "slot_id": TestRegistration.slot_id,
            "name": "Aitor", "email": "aitor@test.com", "phone": "+34600111222"
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["name"] == "Aitor"
        # verify slot count increased
        fl = api_client.get(f"{API}/festivities").json()
        slot = next(s for f in fl for s in f["slots"] if s["id"] == TestRegistration.slot_id)
        assert slot["registered_count"] == 1

    def test_invalid_email(self, api_client):
        r = api_client.post(f"{API}/registrations", json={
            "slot_id": TestRegistration.slot_id,
            "name": "X", "email": "not-an-email", "phone": "1"
        })
        assert r.status_code == 422

    def test_missing_fields(self, api_client):
        r = api_client.post(f"{API}/registrations", json={"slot_id": TestRegistration.slot_id})
        assert r.status_code == 422

    def test_slot_not_found(self, api_client):
        r = api_client.post(f"{API}/registrations", json={
            "slot_id": "nope", "name": "X", "email": "a@a.com", "phone": "1"
        })
        assert r.status_code == 404

    def test_list_registrations_filter(self, api_client):
        r = api_client.get(f"{API}/registrations", params={"slot_id": TestRegistration.slot_id})
        assert r.status_code == 200
        regs = r.json()
        assert any(reg["slot_id"] == TestRegistration.slot_id for reg in regs)

    def test_delete_registration_decrements(self, api_client):
        regs = api_client.get(f"{API}/registrations", params={"slot_id": TestRegistration.slot_id}).json()
        rid = regs[0]["id"]
        before = next(s for f in api_client.get(f"{API}/festivities").json()
                      for s in f["slots"] if s["id"] == TestRegistration.slot_id)["registered_count"]
        r = api_client.delete(f"{API}/registrations/{rid}")
        assert r.status_code == 200
        after = next(s for f in api_client.get(f"{API}/festivities").json()
                     for s in f["slots"] if s["id"] == TestRegistration.slot_id)["registered_count"]
        assert after == before - 1

    def test_teardown(self, api_client):
        api_client.delete(f"{API}/festivities/{TestRegistration.fest_id}")


# --------- CRITICAL: Atomic concurrency ---------
class TestAtomicCapacity:
    def test_atomic_no_overbook(self, api_client):
        # Setup an isolated slot with capacity N
        f = api_client.post(f"{API}/festivities", json={"name": "TEST_ConcurrencyFest"}).json()
        N = 6
        s = api_client.post(f"{API}/slots", json={
            "festivity_id": f["id"], "title": "Concurrency",
            "day": "2026-05-01", "time": "10:00", "capacity": N
        }).json()
        slot_id = s["id"]
        total_requests = N + 3  # 9 requests, only 6 should succeed

        async def fire():
            async with httpx.AsyncClient(timeout=30.0) as ac:
                tasks = []
                for i in range(total_requests):
                    tasks.append(ac.post(f"{API}/registrations", json={
                        "slot_id": slot_id,
                        "name": f"User_{i}",
                        "email": f"user{i}_{uuid.uuid4().hex[:6]}@test.com",
                        "phone": f"+3460000{i:04d}",
                    }))
                return await asyncio.gather(*tasks, return_exceptions=True)

        responses = asyncio.run(fire())
        statuses = [r.status_code if hasattr(r, "status_code") else 0 for r in responses]
        ok = sum(1 for c in statuses if c == 200)
        conflict = sum(1 for c in statuses if c == 409)

        print(f"\nAtomic test results: 200={ok}, 409={conflict}, statuses={statuses}")

        assert ok == N, f"Expected exactly {N} successes, got {ok}"
        assert conflict == 3, f"Expected 3 conflicts (409), got {conflict}"

        # verify final registered_count == capacity (no over-booking)
        fl = api_client.get(f"{API}/festivities").json()
        slot = next(sl for fst in fl for sl in fst["slots"] if sl["id"] == slot_id)
        assert slot["registered_count"] == N, f"Over/under-book detected! got {slot['registered_count']}"

        # verify exactly N registration rows exist
        regs = api_client.get(f"{API}/registrations", params={"slot_id": slot_id}).json()
        assert len(regs) == N, f"Expected {N} registrations rows, got {len(regs)}"

        # 409 detail should mention 'Slot is full'
        for r in responses:
            if hasattr(r, "status_code") and r.status_code == 409:
                assert "full" in r.json().get("detail", "").lower()
                break

        # cleanup
        fid = f["id"]
        api_client.delete(f"{API}/festivities/{fid}")

    def test_full_slot_returns_409(self, api_client):
        f = api_client.post(f"{API}/festivities", json={"name": "TEST_FullFest"}).json()
        s = api_client.post(f"{API}/slots", json={
            "festivity_id": f["id"], "title": "Full", "day": "d", "time": "t", "capacity": 1
        }).json()
        # First registration
        r1 = api_client.post(f"{API}/registrations", json={
            "slot_id": s["id"], "name": "A", "email": "a@a.com", "phone": "1"
        })
        assert r1.status_code == 200
        # Second should fail
        r2 = api_client.post(f"{API}/registrations", json={
            "slot_id": s["id"], "name": "B", "email": "b@b.com", "phone": "2"
        })
        assert r2.status_code == 409
        assert "full" in r2.json()["detail"].lower()
        api_client.delete(f"{API}/festivities/{f['id']}")


# --------- Email graceful skip (RESEND_API_KEY empty) ---------
class TestEmailSkip:
    def test_registration_succeeds_without_email_key(self, api_client):
        """With RESEND_API_KEY empty, registration must still succeed (silent skip)."""
        f = api_client.post(f"{API}/festivities", json={"name": "TEST_EmailFest"}).json()
        s = api_client.post(f"{API}/slots", json={
            "festivity_id": f["id"], "title": "E", "day": "d", "time": "t", "capacity": 1
        }).json()
        r = api_client.post(f"{API}/registrations", json={
            "slot_id": s["id"], "name": "NoEmail", "email": "noemail@test.com", "phone": "1"
        })
        assert r.status_code == 200, f"Email skip failed: {r.text}"
        fid = f["id"]
        api_client.delete(f"{API}/festivities/{fid}")
