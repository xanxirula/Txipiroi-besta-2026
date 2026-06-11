# Jaietako Txandak — PRD

## Original problem statement (FR)
> J'ai besoin d'une application ou un mini-site responsive (smartphone / portable / fixe) avec une base de données de festivités. 10 festivités, dont certaines avec des sous-organisations → 17 blocs au total. Chaque bloc a un jour, un horaire, et une capacité. Le système doit calculer automatiquement les places restantes. Formulaire d'inscription public, instantané. Si la capacité est de 6 et que 8 personnes répondent en même temps, seules les 6 premières doivent être enregistrées ; les autres doivent être bloquées.

## User choices
- No auth.
- Fields: Name + Email + Phone.
- Generic seed data (admin-editable).
- Email confirmation via **Resend** (key to be added later by user).
- Interface language: **Basque (Euskara)**.
- Admin page accessible at `/admin` without password.

## Architecture
- **Backend**: FastAPI + Motor (MongoDB) + Resend
  - Collections: `festivities`, `slots`, `registrations`
  - Atomic capacity check via `findOneAndUpdate` with `$expr: {$lt: ["$registered_count", "$capacity"]}` and `$inc` — race-condition safe.
  - Auto-seed on first startup (10 festivities + 17 slots).
  - Email send is fire-and-forget (`asyncio.create_task` + try/except). No-op if `RESEND_API_KEY` is empty.
- **Frontend**: React 19 + react-router + axios + shadcn/ui (Accordion, Card, Dialog, Progress, Tabs, Table, Select, Textarea, Sonner)
  - `/` Landing page with hero + accordion of festivities + slot cards with progress bar.
  - `/admin` 3-tab admin (Festivities / Slots / Registrations) with full CRUD.
  - Auto-refetch every 10s for live capacity updates.

## Implemented (2026-02-10)
- [x] 10 festivities + 17 slots seeded automatically.
- [x] Public landing page in Basque with hero + accordion + slot cards.
- [x] Slot card with capacity progress bar, remaining count, "Beteta" full state.
- [x] Registration dialog (Name + Email + Phone) with inline Basque validation.
- [x] Atomic concurrent registration (verified: 9 parallel POSTs on cap=6 slot → 6×200, 3×409).
- [x] In-screen confirmation after successful registration.
- [x] Resend email integration (silently no-op when key missing).
- [x] Admin page `/admin` with 3 tabs: Festivities / Slots / Registrations.
- [x] Admin CRUD: create/edit/delete festivities & slots; delete registrations (decrements count).
- [x] Cascade delete on festivities → removes child slots & registrations.
- [x] Backend tests (22/22 passing, atomic concurrency test included).

## Backlog
### P0 — High value, blocking nothing
- [ ] Add `RESEND_API_KEY` in `/app/backend/.env` once user provides it to enable confirmation emails.
- [ ] CSV / Excel export of registrations per slot (admin).

### P1
- [ ] Email reminder 24h before slot day (scheduled job).
- [ ] Per-slot waitlist (if full → user can opt to be queued).
- [ ] Light auth on `/admin` (simple PIN) for safety.

### P2
- [ ] PWA / offline shell.
- [ ] Multi-language toggle (EU / FR / ES).
- [ ] Calendar (ICS) attachment in confirmation email.

## Personas
- **Public registrant**: opens link on phone → picks festivity → picks slot → enters name/email/phone → confirmation.
- **Organizer (admin)**: opens `/admin` on laptop → edits 17 slots, watches registrations live, removes mistaken entries.

## Test credentials
None — no authentication.
