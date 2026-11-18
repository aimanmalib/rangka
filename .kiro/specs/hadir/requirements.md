# Requirements — hadir (App B: attendance with a rotating code)

Hadir is plain attendance with a rotating code. A pentadbir or staf opens a **sesi** (an attendance session: a class, a meeting, an
assembly, a shift). The projector page shows a short numeric code in large type, a countdown to the next change and the live count
("27 / 31 hadir"). People sign in on their phones and type the code, or scan the QR on the projector that opens the check-in page for
that sesi, to mark themselves **hadir** (present).
It is app B on the Rangka skeleton (`apps/hadir`, created with `pnpm rangka baharu hadir`). It reuses the skeleton requirements of
`rangka-teras` and does not restate them: R1 tooling, R2 bilingual files, R3 tenancy, R4 roles and sign-in, R5 settings, R6 audit,
R7 UI kit and shell, R8 generator, R9 demo data. In this file "skeleton R<n>" means a requirement of `rangka-teras`; plain R<n> means this spec.
Source: owner's product brief, `.kiro/steering/product.md`, concept K1 (`konsep/k1`, the Hadir panel: big code, countdown bar, live count).
Tempah (`.kiro/specs/tempah`) is the model for format and for reuse.

Terms (BM, English meaning): **sesi** attendance session; **kehadiran** attendance record (one person in one sesi); **kod** code;
**hadir** present; **lewat** late; **pentadbir** admin; **staf** staff or teacher; **pengguna** ordinary user.
Sesi states: `dibuka` open, `ditutup` closed.

**The method is deliberately plain.** Each kod is a random number from a cryptographically secure generator, stored on the server
with the sesi and the time window it belongs to. It is valid in the current window and, if a grace setting allows, in at most one
previous window. Nothing more: no location or geofence, no device fingerprinting, no Bluetooth, no camera check, no signal or sensor
data, no codes derived on the phone, no offline check-in.

## R1 — Hadir on the skeleton
**User story:** As a developer, I want Hadir to be a thin app on the skeleton, so that two very different apps prove it is reusable.
- The system SHALL provide `apps/hadir` created by the generator (skeleton R8), using the shared shell, auth, settings service, audit
  service and tokens, with no code copied from another app.
- Anything Hadir needs that Tempah already has (sign-in form and session glue, CSV cell guard, local QR generation, the pattern of a
  per-app settings table with a defaults file) SHALL be imported from a shared package. If it still lives inside `apps/tempah`, it
  SHALL be moved to `packages/` first, not duplicated.
- WHEN any Hadir screen renders text THEN the system SHALL read it from `apps/hadir/mesej/{ms,en}.json` merged over the skeleton
  messages, with identical keys in both files and `ms` as default (skeleton R2).
- WHEN Hadir reads or writes data THEN the system SHALL scope every query to the organisation named by the slug in the request
  (skeleton R3). A sesi or kehadiran id from another organisation SHALL behave as not found.
- WHEN a sesi is opened or closed, a check-in or manual mark is recorded, or a Hadir setting is saved THEN the system SHALL append an
  audit entry (skeleton R6) with the actor, an action name, the target id and the changed values.
- IF validation fails THEN the system SHALL return translated `ralat.*` keys, never raw strings.
- Demo data for Hadir (`pnpm seed`, skeleton R9) SHALL be fictional only: invented people and sesi, no real people, schools,
  celebrities or third-party logos. It SHALL be created through the service layer with an injected clock and SHALL be idempotent.

## R2 — Sesi
**User story:** As a staf member, I want to open a sesi in a few taps, so that I can start attendance at the start of the lesson.
- A sesi SHALL belong to one organisation and have a stable id, a title, a type, the opener, an expected list (R5), an opened-at
  instant `mula`, a planned length, and a state (`dibuka`, `ditutup`) with a closed-at instant `tamat` once closed.
- The type SHALL be chosen from the list of sesi types in Hadir settings (R3), for example kelas (class), mesyuarat (meeting),
  perhimpunan (assembly), syif (shift). The list SHALL NOT be fixed in code, and each type SHALL have `ms` and `en` labels.
- WHEN a user with permission (R10) opens a sesi THEN the system SHALL create it as `dibuka`, with `mula` set from server time, a
  planned length defaulting to the default sesi length setting and editable per sesi, and SHALL start the code rotation (R6).
- WHEN the planned length has passed, or a user with permission closes the sesi THEN the system SHALL treat the sesi as `ditutup`.
  A closed sesi SHALL stay closed: it cannot be reopened, it accepts no check-in and no new code, and its stored codes SHALL be erased.
  Whether an open sesi has passed its planned length SHALL be decided from server time at the moment of each request.
- A sesi MAY be opened at any time of day and on any weekday; the organisation `waktuOperasi` (skeleton R5) SHALL NOT restrict it.
- WHEN a sesi is opened or closed THEN the system SHALL append an audit entry.
- Existing kehadiran SHALL be kept when a sesi is closed. A sesi with kehadiran SHALL NOT be hard-deleted.

## R3 — Hadir settings with defaults
**User story:** As a pentadbir, I want attendance rules as settings, so that I can tune them without a developer.
- The system SHALL store Hadir settings per organisation in the database, next to the skeleton settings, validated by a schema, with
  defaults read from one config file in `apps/hadir` (never constants in code). Hadir settings SHALL NOT change the meaning of the
  skeleton settings schema.
- The settings SHALL include at least:
  - code length (number of digits);
  - rotation seconds (how long one code window lasts);
  - grace: whether the previous window is still accepted, 0 or 1 previous windows, never more;
  - wrong-code limit per person per sesi, and the lockout length in seconds once it is reached (R8);
  - the minutes after `mula` after which a check-in counts as `lewat` (late);
  - default sesi length in minutes;
  - the list of sesi types (R2);
  - which roles count as expected by default (R5);
  - the polling interval of the projector page in seconds (R9);
  - the manual-mark days: the number of days after a sesi closes during which a staf or pentadbir may still mark someone by hand (R10).
- Validation SHALL require: code length, rotation seconds, wrong-code limit, lockout seconds, default sesi length and polling interval
  positive whole numbers; grace 0 or 1; the late threshold and the manual-mark days each a whole number ≥ 0; sesi types non-empty, each with a unique slug key and
  `ms` and `en` labels; expected roles a non-empty subset of the skeleton roles. The allowed minimum and maximum of each number SHALL
  also come from the config file, not from constants in code.
- WHEN a pentadbir saves Hadir settings THEN the system SHALL validate them, persist them and record an audit entry (skeleton R5, R6).
- WHEN a sesi is opened THEN the system SHALL copy the code length, rotation seconds, grace, wrong-code limit, lockout seconds and late threshold onto
  the sesi. A later settings change SHALL apply to new sesi only and SHALL NOT alter or invalidate an open or closed sesi. The polling
  interval is read on each page load.
- Code and tests SHALL read these values from settings or fixtures. Tests SHALL NOT assert the default numbers.

## R4 — Time and time zone
**User story:** As a user, I want times shown in my school's local time, so that "08:05" means 08:05 where I am.
- The system SHALL store every instant (`mula`, `tamat`, check-in time, code window start) as a UTC instant.
- The system SHALL use the organisation's `zonMasa` setting (skeleton R5) to decide how an instant is displayed and which calendar day
  a sesi belongs to (the local date of `mula`). The viewer's device time zone SHALL NOT be used.
- Code windows SHALL be computed from server time only. Window `n` of a sesi starts at `mula + n × rotation seconds`, so daylight-saving
  changes cannot shift a window. No time sent by a phone or a projector browser SHALL decide whether a code is valid.
- WHEN `zonMasa` changes THEN existing sesi and kehadiran SHALL keep their UTC instants and be displayed in the new zone.

## R5 — Expected list and extra attendees
**User story:** As a staf member, I want the count to read "x / y", so that I see at once who is missing.
- WHEN a sesi is opened THEN the system SHALL build its expected list in one of two ways, chosen by the opener: all members of the
  organisation who hold any of the chosen roles (default: the expected-roles setting, R3), or a chosen subset of members.
  The list SHALL be stored with the sesi as a snapshot. Later membership or role changes SHALL NOT change the list of a sesi already opened.
- The count "x / y" SHALL show x = expected people marked present (`hadir` or `lewat`) and y = size of the expected list.
- A member of the organisation who is not on the expected list MAY still check in. The system SHALL record them as an extra, SHALL show
  extras separately from the expected people (for example "+3"), and SHALL NOT count them in x, y or any percentage (R13).
- A person who is not a member of the organisation SHALL NOT be able to check in (R7).
- An expected list that is empty SHALL be accepted. The count then reads "0 / 0" and the report shows no percentage (R13).

## R6 — Rotating code
**User story:** As a staf member, I want a code that changes every few seconds, so that someone outside the room cannot pass it on.
- WHEN a sesi is open THEN for each code window the system SHALL hold exactly one kod: a random number of the sesi's code length,
  leading zeros allowed, drawn from a cryptographically secure random generator, stored server-side with the sesi and the window.
- The kod of a window SHALL be created the first time it is needed (projector request or check-in) and SHALL differ from the kod of
  the window just before it, so a grace window never accepts two meanings.
- The system SHALL NOT derive the kod from a shared secret on a phone, from the time alone, from the person, or from any device or
  location data. A phone never computes a kod.
- A kod SHALL be valid when its window is the current window, or, if the sesi's grace is 1, the window just before the current one.
  Any older window, and any window that has not started, SHALL be invalid.
- The current kod SHALL NOT be written to the audit log, to application logs or to error messages. It SHALL NOT be sent to any client
  except the projector page of a user who may show it (R9, R10). It SHALL NOT appear in a URL.
- WHEN a sesi is closed THEN the system SHALL stop issuing codes and erase the stored codes (R2).

## R7 — Check-in
**User story:** As a pupil or teacher, I want to mark myself present by typing the code, so that it takes less than 30 seconds.
- WHEN a signed-in member of the organisation submits a kod for an open sesi THEN the system SHALL compare it on the server with the
  valid kod or kods (R6), and if it matches SHALL create one kehadiran for that person and sesi, with the server time as the check-in
  instant and the status `hadir`, or `lewat` when the check-in is later than the late threshold after `mula` (R3).
- The check-in page SHALL be reachable by the organisation-scoped URL of the sesi (the target of the projector QR, R9) and by the
  list of open sesi the person can check in to. The URL SHALL carry no kod.
- IF the person is not signed in or is not a member of the organisation THEN the system SHALL send them to sign-in (skeleton R4) and SHALL show no data.
- IF the sesi does not exist, is in another organisation, or is closed (R2) THEN the system SHALL refuse with a translated error and create nothing.
- IF the kod does not match a valid window (wrong, or expired) THEN the system SHALL refuse with a translated error, create nothing,
  and count a wrong attempt (R8). The error SHALL NOT reveal the right kod, how many digits match, or whether the kod was valid earlier.
- A person SHALL NEVER be counted twice in the same sesi. The database SHALL hold a unique constraint on (sesi, person), so that two
  simultaneous check-ins by one person (two tabs, two phones) leave one row.
- WHEN the person already has a kehadiran in that sesi THEN the system SHALL keep the first row unchanged, SHALL NOT change its time or
  status, and SHALL answer with a translated "already marked" message showing the original check-in time, not an error.
- WHEN a kehadiran is created THEN the system SHALL append an audit entry. The entry SHALL NOT contain the kod.
- The system SHALL NOT use location, device identity, camera, Bluetooth or any sensor to accept or refuse a check-in, and SHALL NOT work offline.

## R8 — Wrong-code limit
**User story:** As a staf member, I want guessing to be hard, so that a short numeric code cannot be brute-forced from a seat.
- WHEN a check-in fails because the kod is wrong or expired THEN the system SHALL count one wrong attempt for that person in that sesi.
- IF the count reaches the wrong-code limit copied onto the sesi (R3) THEN the system SHALL refuse every check-in by that person in that
  sesi for the lockout length (R3), without comparing the kod, and SHALL show a translated message with the remaining time.
- The limit SHALL be per person per sesi. One person's wrong attempts SHALL NOT affect another person or another sesi.
- The count SHALL be kept in the database, so that it survives a restart and applies across processes.
- A correct check-in SHALL NOT be refused for wrong attempts made before the limit was reached.
- WHEN the limit is reached THEN the system SHALL append one audit entry for the lockout. Individual wrong attempts are counted, not
  audited, and the typed kod SHALL NOT be stored or logged.

## R9 — Projector page and live count
**User story:** As a teacher, I want a page for the projector with a big code and a live count, so that the class can check in while I talk.
- WHEN a user who may show the sesi (R10) opens its projector page THEN the system SHALL show: the sesi title, the current kod in
  large type, a countdown bar and text of the seconds left until the code changes, the count "x / y hadir" and the number of extras (R5),
  and a QR code that opens the check-in page of that sesi (R7).
- The countdown SHALL be based on the remaining time sent by the server for the current window. A browser with a wrong clock SHALL
  NOT show a kod as valid when the server would reject it.
- The page SHALL update the kod, the countdown window and the count without a full page reload, by polling the server at the polling
  interval from settings (R3). Websockets are not required.
- The page SHALL NOT list names. Names are shown to staf on the attendance list (R10, R13), not on the shared screen.
- The QR SHALL be generated inside the app, with no third-party service and no network call, SHALL encode only the organisation-scoped
  URL of the sesi's check-in page, and SHALL NOT contain the kod, a secret or personal data.
- WHEN the sesi is closed THEN the page SHALL stop showing a kod and SHALL show a translated "closed" state with the final count.
- IF the polling request fails THEN the page SHALL keep the last count, mark the kod and countdown as not current in text, and retry; it
  SHALL NOT keep presenting an expired kod as current.
- Text SHALL NOT rely on colour alone. The kod and count SHALL use tabular figures. With `prefers-reduced-motion` the countdown bar SHALL NOT animate.

## R10 — Roles and permissions
**User story:** As a pentadbir, I want each role to do only its part, so that people cannot mark each other present.
- The system SHALL use the skeleton roles (skeleton R4) per organisation with these rules, kept in one permission table in
  `apps/hadir` like Tempah's:

  | Action | pentadbir | staf | pengguna |
  |---|---|---|---|
  | Open a sesi | yes | yes | no |
  | Close a sesi | any | own | no |
  | Show the projector page (the kod) | any | own | no |
  | Check in to an open sesi | yes | yes | yes |
  | See the list of sesi and who attended each | yes | yes | no |
  | Mark a person present by hand, or undo a manual mark | any sesi | own sesi | no |
  | See own kehadiran | yes | yes | yes |
  | Edit Hadir settings, view the report, export CSV | yes | no | no |

  "Own" means a sesi the user opened.
- IF a user lacks the permission for an action THEN the system SHALL refuse it on the server with a translated message, and SHALL hide
  or disable the control in the UI. Hiding alone SHALL NOT count as enforcement.
- WHEN a pengguna views Hadir THEN the system SHALL show only the open sesi they can check in to and their own kehadiran, and no names of others.
- WHEN a staf or pentadbir marks a person present by hand THEN the system SHALL create one kehadiran flagged as manual with the marker's
  id, SHALL follow the same uniqueness rule (R7), SHALL accept it only for a person on the expected list or a member of the
  organisation, SHALL accept it while the sesi is open or within a window after close given by a setting (R3: manual-mark days), and
  SHALL append an audit entry with the marker, the person and the sesi. The manual flag SHALL be visible in the list and the report.
- IF a visitor is not signed in or not a member of the organisation THEN the system SHALL send them to sign-in and SHALL show no data.

## R11 — Phone layout
**User story:** As a pupil with a phone, I want to check in from my seat, so that I do not need a computer.
- The check-in page, the sesi list and the forms SHALL work at 320 px and on WebKit iPhone 13 with no horizontal overflow of the page
  (`scrollWidth <= clientWidth`).
- Touch targets SHALL be ≥ 44 px and keyboard focus SHALL be visible (`--pensel` ring), per skeleton R7. The kod field SHALL open the
  numeric keypad on a phone and SHALL accept only digits of the sesi's code length.
- The check-in flow (open the page from the QR or the sesi list, type the kod, confirm) SHALL take at most 4 taps, and the main action
  SHALL stay reachable without scrolling to the page end.
- The projector page SHALL be readable at 1920 × 1080 from the back of a classroom: the kod SHALL be the largest element on the screen.
  At 320 px it SHALL stack with no overflow.
- WHEN the viewport is ≥ 1024 px THEN the shell SHALL use the left navigation column and the content SHALL be at most 960 px wide, except the projector page, which MAY use the full width.
- A Playwright WebKit iPhone 13 flow SHALL cover: staf opens a sesi, a pengguna signs in and checks in with the shown kod, a wrong kod is
  refused, a second check-in shows "already marked", and staf closes the sesi and a further check-in is refused.

## R12 — Hadir settings screen
**User story:** As a pentadbir, I want one screen for attendance rules, so that I never need a developer.
- The pentadbir settings area (skeleton R5) SHALL gain a Hadir section holding the R3 settings: code length, rotation seconds, grace,
  wrong-code limit and lockout, late threshold, default sesi length, sesi types, default expected roles, polling interval.
- WHEN a pentadbir saves THEN the system SHALL validate on the server, show translated errors next to the fields, persist and audit.
- IF a non-pentadbir opens the section THEN the system SHALL refuse with a translated message (skeleton R4).
- IF a pentadbir removes a sesi type that an existing sesi uses THEN the system SHALL refuse with a translated message.
- The screen SHALL state that a change applies to new sesi only and that existing sesi and kehadiran are kept (R3).
- Every value SHALL be editable without a deploy.

## R13 — Attendance report and CSV
**User story:** As a pentadbir, I want to see attendance as percentages, so that I can follow up and report to the school.
- WHEN a pentadbir picks a period (week or month, local dates) THEN the system SHALL show, per sesi: title, type, local date and time,
  size of the expected list, number `hadir`, number `lewat`, number absent, number of extras, and the attendance percentage.
- The percentage of a sesi SHALL be expected people present (`hadir` or `lewat`) ÷ expected × 100. Extras SHALL NOT enter it. A sesi with
  an empty expected list SHALL show no percentage, not 0 or 100.
- The report SHALL also show, per person: the number of sesi in the period they were expected in, the number they attended, and the
  percentage. Only sesi they were expected in count. A sesi still `dibuka` SHALL be shown but marked as not final, and SHALL NOT count in the per-person percentage.
- The period SHALL be cut at local midnight using `zonMasa` (R4); a sesi belongs to the day of its `mula`.
- WHEN the pentadbir exports THEN the system SHALL download a UTF-8 CSV of the rows in the period (per sesi, per person, or each
  kehadiran) with local-time columns, status, the manual flag, and sesi type and names in the user's locale.
- The CSV SHALL neutralise cells that start with `=`, `+`, `-` or `@` so a title or a name cannot run as a spreadsheet formula. This guard
  SHALL be the same code Tempah uses (R1).
- The report SHALL be scoped to the organisation (R1), SHALL never contain a kod, and the export SHALL append an audit entry.
- Numbers in the table SHALL be right-aligned with tabular figures (`docs/REKA.md`).

## R14 — Empty and error states
**User story:** As a user, I want clear messages when there is nothing to show or something goes wrong, so that I know what to do next.
- WHEN there is no open sesi THEN the sesi list and the check-in page SHALL show a translated empty state. For staf and pentadbir it
  SHALL offer "open a sesi".
- WHEN a period has no sesi THEN the report SHALL show a translated empty state and SHALL disable the export.
- WHEN a person opens the check-in page of a closed or unknown sesi, or a sesi of another organisation THEN the system SHALL show the
  same translated "not available" page, without revealing which case it was.
- Every refusal of R7 and R8 (wrong or expired kod, locked out, sesi closed, already marked, not a member, no permission, server busy)
  SHALL have its own translated `ralat.*` or `status.*` key in both languages, shown next to the field or in an alert region, never
  by colour alone and never as a raw error.
- IF the database is busy or the server fails THEN the system SHALL show a translated "try again" message and SHALL NOT create a
  kehadiran twice when the person retries.
- WHEN a user is signed in but is not a member of the organisation THEN the system SHALL show a translated refusal and no data.

## Out of scope
- Location, geofence, IP or Wi-Fi checks.
- Device fingerprinting, Bluetooth, camera checks, signal or sensor data, biometrics, face recognition.
- Codes computed on the phone, shared secrets or time-based one-time password apps, and offline check-in.
- Native mobile apps. Hadir is a web app and PWA only.
- Payroll, shift pay, overtime, leave, timetables, and recurring or scheduled sesi.
- WhatsApp, SMS, email or push messages. Only in-app status is shown.
- Reopening a closed sesi, editing a kehadiran time, and deleting a kehadiran (undo of a manual mark only, R10).
- Real people, schools or personal data in demo data.
- Anything beyond the plain method described at the top of this file.

## Build phases

| Requirement | Phase | Note |
|---|---|---|
| R1 Hadir on the skeleton | P9 | App generated, messages, tenancy, audit, fictional seed; shared code moved out of Tempah first |
| R2 Sesi | P9 | Open, close, auto-close by length, types from settings |
| R3 Hadir settings with defaults | P9 | Schema, defaults file, storage, snapshot onto sesi. Screen in P10 (R12) |
| R4 Time and time zone | P9 | UTC storage, server-time windows |
| R5 Expected list and extra attendees | P9 | Snapshot list, "x / y", extras shown separately |
| R6 Rotating code | P9 | Secure random, stored per window, grace, never logged |
| R7 Check-in | P9 | Expired code refused, no double count (database unique), already-marked answer |
| R8 Wrong-code limit | P9 | Per person per sesi, stored in the database |
| R9 Projector page and live count | P9 | Big code, countdown, count, local QR, polling. Phone polish in P10 |
| R10 Roles and permissions | P10 | Permission table, server enforcement, UI hiding, manual mark. P9 checks sign-in and membership only |
| R11 Phone layout | P10 | 320 px, iPhone 13, e2e flow |
| R12 Hadir settings screen | P10 | Section in the settings area |
| R13 Attendance report and CSV | P11 | Per sesi and per person, CSV formula guard shared with Tempah |
| R14 Empty and error states | P11 | Every refusal keyed in both languages; P9 ships the keys it needs for R7 and R8 |

Property tests (written in P9 with the core, as for Tempah): no two kehadiran for one (sesi, person) under any sequence of check-ins
including concurrent ones; a kod is accepted iff its window is current or (grace on) just before; an expired or future window is
refused; a closed sesi accepts nothing; wrong attempts beyond the limit are refused without comparing the kod; windows are computed
from server time only and are identical in any time zone; every query of organisation A leaves organisation B untouched.
