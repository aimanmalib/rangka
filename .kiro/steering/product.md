---
inclusion: always
---

# Product — Rangka

## What is Rangka?

Rangka ("skeleton" in Malay) is a bilingual (BM/EN), config-driven, multi-tenant SaaS
skeleton for Malaysian schools and SMEs. It is the shared foundation — auth, roles,
settings, UI tokens, i18n, audit log — that two very different apps are built on top of,
proving the skeleton is genuinely reusable. This is the Kiroween 2026 Skeleton Crew entry.

A third app can be created from the skeleton with one command:
`pnpm rangka baharu <nama>`

## Two apps built on Rangka (default K1)

### Tempah — facility booking (`apps/tempah`)
- Books bilik (rooms), dewan (halls), and peralatan (equipment) by time slot.
- Slot grid per resource × time; conflict detection (merah semak highlight).
- Approval flow; QR code printed/displayed at the room door.
- Reports: utilisation per resource, per week/month.

### Hadir — QR attendance (`apps/hadir`)
- Rotating QR / putar kod for kelas, mesyuarat, or syif check-in.
- Large code display for projector/screen; scan from phone in < 30 s.
- Live hadir count during session; percentage report + CSV export.

Both apps share: the same auth (better-auth), the same pentadbir settings screen,
the same UI token set, and the same BM/EN message files structure.

## Users (pengguna)

| Role | Malay term | Responsibility |
|---|---|---|
| Admin | Pentadbir | Set name, logo, colours, hours, rooms/staff lists — no code needed |
| Daily user | Pengguna harian | Book a slot or mark attendance from phone in < 30 s |
| Developer | Pembangun | Clone skeleton, run one command, get a third app |

## Out of scope (Fasa 1 — from PRD §3)

- Real payments (pembayaran sebenar)
- Real WhatsApp/SMS (notification UI + test email only)
- Native mobile apps
- Migrating customers from existing in-house products (this is a new codebase)
- Copying code from other repositories
- Real personal data — all demo data is fictional (data demo rekaan)
- Other hackathon categories (Resurrection / Frankenstein / Costume Contest)
- Multi-organisation federation (each deploy = one organisation slug)
