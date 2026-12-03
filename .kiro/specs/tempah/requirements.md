# Requirements — tempah (App A: facility booking)

Tempah lets a school or small organisation book shared **sumber** (resources): rooms, labs, the hall, equipment such as a projector.
It is app A on the Rangka skeleton (`apps/tempah`, created with `pnpm rangka baharu tempah`). It reuses the skeleton requirements of
`rangka-teras` and does not restate them: R1 tooling, R2 bilingual files, R3 tenancy, R4 roles and sign-in, R5 settings, R6 audit,
R7 UI kit and shell, R8 generator, R9 demo data. In this file "skeleton R<n>" means a requirement of `rangka-teras`; plain R<n> means this spec.
Source: owner's product brief, `.kiro/steering/product.md`, concept K1 (`konsep/k1`, the Tempah panel).

Terms (BM, English meaning): **sumber** resource; **tempahan** booking; **slot** one bookable time unit; **pentadbir** admin;
**staf** staff or teacher; **pengguna** ordinary user. Statuses: `menunggu` pending, `diluluskan` approved, `ditolak` rejected,
`dibatalkan` cancelled.

## R1 — Tempah on the skeleton
**User story:** As a developer, I want Tempah to be a thin app on the skeleton, so that it proves the skeleton is reusable.
- The system SHALL provide `apps/tempah` created by the generator (skeleton R8), using the shared shell, auth, settings service,
  audit service and tokens, with no code copied from another app.
- WHEN any Tempah screen renders text THEN the system SHALL read it from `apps/tempah/mesej/{ms,en}.json` merged over the skeleton
  messages, with identical keys in both files and `ms` as default (skeleton R2).
- WHEN Tempah reads or writes data THEN the system SHALL scope every query to the organisation named by the slug in the request
  (skeleton R3). A sumber or tempahan id from another organisation SHALL behave as not found.
- WHEN a sumber, tempahan or Tempah setting is created, changed, approved, rejected or cancelled THEN the system SHALL append an audit
  entry (skeleton R6) with the actor, an action name, the target id and the changed values.
- IF validation fails THEN the system SHALL return translated `ralat.*` keys, never raw strings.
- Demo data for Tempah (`pnpm seed`, skeleton R9) SHALL be fictional only: invented organisations, users and sumber, no real people or schools.

## R2 — Sumber (resources)
**User story:** As a pentadbir, I want to keep a list of what can be booked, so that staff book real rooms and equipment.
- Each sumber SHALL belong to one organisation and have a stable id, a name in both `ms` and `en`, a type, an optional capacity and an
  active flag.
- The type of a sumber SHALL be chosen from the list of resource types in Tempah settings (R3), for example room, lab, hall, equipment.
  The list of types SHALL NOT be fixed in code.
- WHEN a pentadbir deactivates a sumber THEN the system SHALL hide it from new bookings and SHALL keep its existing tempahan and history.
  A sumber with tempahan SHALL NOT be hard-deleted.
- WHEN a sumber is created, renamed or deactivated THEN the system SHALL append an audit entry.
- The set of sumber is stored per organisation; the screen to edit it is R12.

## R3 — Tempah settings with defaults
**User story:** As a pentadbir, I want booking rules as settings, so that I can tune them without a developer.
- The system SHALL store Tempah settings per organisation in the database, next to the skeleton settings, validated by a schema, with
  defaults read from one config file in `apps/tempah` (never constants in code). Tempah settings SHALL NOT change the meaning of the
  skeleton settings schema.
- The settings SHALL include at least: slot length in minutes, maximum booking length in minutes, how many days ahead a booking may be
  made, whether approval is required, the list of resource types, and the list of sumber (R2).
- Validation SHALL require: slot length a positive integer that divides 60 or a multiple of it; maximum booking length a positive
  multiple of slot length; days ahead a whole number ≥ 0; the approval flag a boolean; resource types non-empty, each with `ms` and `en` labels.
- WHEN a pentadbir saves Tempah settings THEN the system SHALL validate them, persist them and record an audit entry (skeleton R5, R6).
- Code and tests SHALL read these values from settings or fixtures. Tests SHALL NOT assert the default numbers.
- WHEN a setting changes THEN the system SHALL apply it to new bookings only and SHALL NOT alter or invalidate existing tempahan.

## R4 — Time and time zone
**User story:** As a user, I want times shown in my school's local time, so that "10:00" means 10:00 where I am.
- The system SHALL store every tempahan as two UTC instants, `mula` (start) and `tamat` (end).
- The system SHALL use the organisation's `zonMasa` setting (skeleton R5) to decide how an instant is displayed and which calendar day
  and weekday a slot belongs to. The viewer's device time zone SHALL NOT be used.
- IF the zone has a daylight-saving change THEN a local time that does not exist SHALL produce no slot, and a repeated local time SHALL
  be treated by its UTC instant, so no two slots overlap.
- WHEN `zonMasa` changes THEN existing tempahan SHALL keep their UTC instants and be displayed in the new zone.

## R5 — Bookable slots
**User story:** As a staf member, I want to see which times can be booked on a day, so that I only pick valid times.
- WHEN slots are requested for a sumber and a local date THEN the system SHALL derive them from the skeleton `waktuOperasi` entry for
  that weekday and the slot length setting (R3).
- IF the weekday's `waktuOperasi` entry is `null` THEN the system SHALL return no slots for that date (closed).
- The system SHALL start slots at `buka` and step by the slot length. A slot that would end after `tutup` SHALL NOT be offered.
- WHEN the slot length or opening hours change THEN the system SHALL derive future slots from the new values on the next request.
- The system SHALL NOT offer slots that start in the past, or on a date further ahead than the days-ahead setting (R3).
- Each slot SHALL report its state for the sumber: free, taken (by a blocking tempahan, R7) or not bookable (past or out of range).

## R6 — Making a tempahan
**User story:** As a staf member, I want to book a sumber for a time in under 30 seconds, so that I can do it between lessons.
- WHEN a user with permission (R10) submits a sumber, a local date, a start slot and an end slot, and an optional title and note THEN the
  system SHALL create a tempahan with the converted UTC `mula` and `tamat`, the booker and the organisation.
- IF `mula` is not on a slot boundary, or `tamat` is not after `mula`, or the range leaves the day's opening hours THEN the system SHALL
  reject it with a translated error.
- IF the length exceeds the maximum booking length setting, or the date is beyond the days-ahead setting, or `mula` is in the past THEN
  the system SHALL reject it with a translated error naming the rule, and the limit shown SHALL come from settings.
- IF the sumber is inactive or in another organisation THEN the system SHALL reject it as not found.
- IF approval is required (R3) THEN the new tempahan SHALL start as `menunggu`, otherwise as `diluluskan`.
- WHEN two requests for the same sumber arrive at the same time THEN the system SHALL accept at most one of any overlapping pair. The
  check and the insert SHALL be one atomic step, not a check followed by a separate write.
- WHEN a tempahan is created THEN the system SHALL append an audit entry.

## R7 — Overlap and blocking statuses
**User story:** As a user, I want the system to stop double bookings, so that two classes never arrive at the same room.
- Two tempahan on the same sumber SHALL overlap when their half-open intervals `[mula, tamat)` intersect, that is
  `mula₁ < tamat₂` and `mula₂ < tamat₁`.
- Back-to-back tempahan SHALL be allowed: one ending at 10:00 and another starting at 10:00 do not overlap.
- Tempahan on different sumber, or in different organisations, SHALL never conflict.
- The statuses `menunggu` and `diluluskan` SHALL block a slot. The statuses `ditolak` and `dibatalkan` SHALL NOT block a slot, so a
  rejected or cancelled period can be booked again.
- IF a new tempahan overlaps a blocking tempahan THEN the system SHALL refuse it, create nothing, and return a translated conflict
  message that identifies the clashing slot (not the other booker's personal details unless the viewer may see them, R10).
- WHEN a tempahan changes status THEN the system SHALL recheck the overlap rule if the new status blocks and the old one did not.

## R8 — Day view and slot grid
**User story:** As a user, I want one screen showing a day for several sumber, so that I can see what is free and book it.
- WHEN a user opens Tempah THEN the system SHALL show a date strip and a grid of slots (rows) by active sumber (columns) for the
  chosen local date, matching the K1 concept: free, taken with the booking title, the user's current selection, and conflict.
- The grid SHALL use the opening hours and slot length from settings and SHALL show a closed day as an empty state with a translated message.
- WHEN no date is chosen AND today is closed THEN the grid SHALL open on the first open day within the days-ahead window AND SHALL say that today is closed.
- WHEN no date is chosen AND no slot of today can still be booked THEN the grid SHALL open on the first open day after today within the days-ahead window AND SHALL say that today's slots have passed. A date the visitor chose is always kept, and when no later day in the window is open the grid stays on today.
- WHEN a user selects a free range THEN the system SHALL show a single confirm action labelled with the range in local time.
- IF a selected range now conflicts (someone booked it first) THEN the system SHALL mark it with the conflict style (`--semak`) and a
  text label, never colour alone, and SHALL NOT create the tempahan.
- WHEN a user filters by resource type THEN the grid SHALL show only sumber of that type.

## R9 — Approval workflow
**User story:** As a pentadbir, I want to approve or reject requests, so that important rooms are not taken without my say.
- WHILE approval is required (R3), a new tempahan SHALL be `menunggu` and SHALL block its slot (R7) until decided.
- WHEN a pentadbir approves a `menunggu` tempahan THEN the system SHALL set `diluluskan`. WHEN a pentadbir rejects it THEN the system
  SHALL set `ditolak` with an optional reason and free the slot.
- WHEN the booker or a pentadbir cancels a `menunggu` or `diluluskan` tempahan that has not started THEN the system SHALL set
  `dibatalkan` and free the slot. A cancelled, rejected or past tempahan SHALL NOT change status again.
- WHEN a pentadbir turns approval off THEN existing `menunggu` tempahan SHALL stay `menunggu` until decided (R3).
- Every status change SHALL append an audit entry with actor, old status and new status.
- The booker SHALL see the current status and the rejection reason on their own tempahan list. Sending messages outside the app is out of scope.

## R10 — Roles and permissions
**User story:** As a pentadbir, I want each role to do only its part, so that students and visitors cannot take rooms.
- The system SHALL use the skeleton roles (skeleton R4) per organisation with these rules:

  | Action | pentadbir | staf | pengguna |
  |---|---|---|---|
  | View the day grid (taken or free, booking title) | yes | yes | yes |
  | Make a tempahan | yes | yes | no |
  | Cancel own tempahan | yes | yes | no |
  | Cancel or approve or reject any tempahan | yes | no | no |
  | See the booker's name on a tempahan | yes | yes | no |
  | Edit sumber and Tempah settings, view the report | yes | no | no |

- IF a user lacks the permission for an action THEN the system SHALL refuse it on the server with a translated message, and SHALL hide
  or disable the control in the UI. Hiding alone SHALL NOT count as enforcement.
- IF a visitor is not signed in or not a member of the organisation THEN the system SHALL send them to sign-in and SHALL show no data.
- WHEN a role grants no name view THEN the grid SHALL show the title only, or a translated "booked" label if no title is set.

## R11 — Phone layout
**User story:** As a teacher with a phone, I want to book from the corridor, so that I do not need a computer.
- The grid and forms SHALL work at 320 px and on WebKit iPhone 13 with no horizontal overflow of the page (`scrollWidth <= clientWidth`).
  The grid MAY scroll sideways inside its own container.
- Touch targets SHALL be ≥ 44 px and keyboard focus SHALL be visible (`--pensel` ring), per skeleton R7.
- The main booking action SHALL stay reachable without scrolling to the page end once a range is selected.
- WHEN the viewport is ≥ 1024 px THEN the shell SHALL use the left navigation column and the content SHALL be at most 960 px wide.
- The booking flow (open Tempah, pick a free range, confirm) SHALL complete in at most 4 taps from the grid.
- A Playwright WebKit iPhone 13 flow SHALL cover: sign in as staf, book a free range, see the conflict on a second attempt, and cancel.

## R12 — Tempah settings screen
**User story:** As a pentadbir, I want one screen for booking rules and the sumber list, so that I never need a developer.
- The existing pentadbir settings screen (skeleton R5) SHALL gain a Tempah section holding the R3 settings and the list of sumber
  (add, rename in both languages, change type, deactivate).
- WHEN a pentadbir saves THEN the system SHALL validate on the server, show translated errors next to the fields, persist and audit.
- IF a non-pentadbir opens the section THEN the system SHALL refuse with a translated message (skeleton R4).
- Slot length, maximum booking length, days ahead, approval on/off and resource types SHALL be editable here and SHALL NOT need a deploy.
- WHEN a setting that affects bookable times changes THEN the screen SHALL state that existing tempahan are kept (R3).

## R13 — Utilisation report and CSV
**User story:** As a pentadbir, I want to see how much each room is used, so that I can plan and report to the school.
- WHEN a pentadbir picks a period (week or month, local dates) THEN the system SHALL show per sumber: number of `diluluskan`
  tempahan, booked minutes, available minutes from `waktuOperasi`, and utilisation as a percentage.
- Only `diluluskan` tempahan SHALL count as used. Cancelled, rejected and pending ones SHALL NOT.
- Closed days SHALL add no available minutes. The period SHALL be cut at local midnight using `zonMasa` (R4).
- WHEN the pentadbir exports THEN the system SHALL download a UTF-8 CSV of the tempahan in the period with local-time columns, status
  and sumber name in the user's locale.
- The CSV SHALL neutralise cells that start with `=`, `+`, `-` or `@` so a title cannot run as a spreadsheet formula.
- The report SHALL be scoped to the organisation (R1) and the export SHALL append an audit entry.
- Numbers in the table SHALL be right-aligned with tabular figures (`docs/REKA.md`).

## R14 — Printable QR per sumber
**User story:** As a pentadbir, I want a QR sign for each room door, so that a teacher can scan it and book that room.
- WHEN a pentadbir opens a sumber THEN the system SHALL offer a print page with the sumber name in both languages, the QR code and
  the organisation name, laid out for A4 with the QR at least 4 cm square.
- The QR SHALL encode the organisation-scoped URL of that sumber's day view and SHALL NOT contain a secret or personal data.
- WHEN someone scans it THEN the system SHALL open that sumber's day view for today, after sign-in (R10).
- The QR SHALL be generated inside the app, with no third-party service and no network call. The print page SHALL print without app navigation.
- IF the sumber is inactive THEN the system SHALL show a translated "not available" page instead of the grid.

## Out of scope
- Payments or deposits.
- WhatsApp, SMS or push messages. Only the in-app status is shown (R9).
- Native mobile apps. Tempah is a web app and PWA only.
- Recurring bookings (weekly timetable). Judged not needed to prove the skeleton; a booker repeats a booking by hand in Phase 1.
- Booking several sumber in one request, waiting lists, and editing a tempahan in place (cancel and re-book instead).
- Calendar sync (Google, Outlook, iCal).
- Sumber-specific opening hours. All sumber follow the organisation `waktuOperasi`.
- Real people, schools or personal data in demo data.

## Build phases

| Requirement | Phase | Note |
|---|---|---|
| R1 Tempah on the skeleton | P6 | App generated, messages, tenancy, audit, fictional seed |
| R2 Sumber | P6 | Data model, seeded list. Edit screen in P7 (R12) |
| R3 Tempah settings with defaults | P6 | Schema, defaults file, storage. Screen in P7 |
| R4 Time and time zone | P6 | UTC storage, zone conversion |
| R5 Bookable slots | P6 | Pure functions plus tests |
| R6 Making a tempahan | P6 | Server action, limits, atomic check |
| R7 Overlap and blocking statuses | P6 | Half-open rule, status set |
| R8 Day view and slot grid | P6 | Working grid; phone polish in P7 |
| R9 Approval workflow | P7 | Pending, approve, reject, cancel |
| R10 Roles and permissions | P7 | Server enforcement plus UI hiding |
| R11 Phone layout | P7 | 320 px, iPhone 13, e2e flow |
| R12 Tempah settings screen | P7 | Section in the shared settings screen |
| R13 Utilisation report and CSV | P8 | Includes CSV formula guard |
| R14 Printable QR per sumber | P8 | Local QR generation, print page |
