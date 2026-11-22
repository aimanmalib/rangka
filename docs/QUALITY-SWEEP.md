# Quality sweep of the live URLs (P13, 21 Nov 2026)

What was checked on the three production URLs, what failed, what was fixed, and how to run it again. Every number below comes from a
run of the committed scripts; nothing is estimated.

| URL | App |
|---|---|
| https://rangka.sasateguh.com | laman (the skeleton's site) |
| https://tempah-rangka.sasateguh.com | Tempah (room and equipment booking) |
| https://hadir-rangka.sasateguh.com | Hadir (attendance with a rotating code) |

## How it is run

`e2e/sapuan.py` (written by Kiro, session `docs/kiro/sesi/P13-1-sapuan-prod.md`) opens WebKit on three faces — iPhone 13, 320×640 and
1440×900 — in BM and EN. On production it signs in only through the demo buttons, the same path a juror takes, pressing each button at
most once per run (the demo start limit is 10 per address per hour). One app per run:

```
~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/sapuan.py --app laman|tempah|hadir [--lang ms|en|both] [--url …] [--gambar DIR]
```

| Check | What must hold |
|---|---|
| J | Jury path: from "Try as admin" / "Try as teacher" to the organisation home heading in ≤ 10 s (laman: both app links answer 200) |
| L | Every screen: `scrollWidth <= clientWidth` at the top and bottom of the scroll, no fixed or sticky boxes overlapping, HTTP status < 400 |
| M | Phones: after scrolling to the bottom, each menu opens inside the viewport without overflow and closes again |
| F | Invalid forms (sign-in, Tempah settings, Hadir settings, new Hadir session): an error is shown, the invalid field **and its label** sit between the sticky bar and the bottom bar, nothing is saved |
| K | Unknown organisation and unknown page: 404 with the app's not-found heading |
| C | iPhone 13, every screen: scroll to the bottom, wait 6 s, no WebKit crash, the page still answers |
| T | The run finishes in 480 s (a guard for the browser queue, not a product check) |

Screens: laman `/`, `/komponen`, `/masuk`; Tempah day grid, my bookings, approvals, report, settings, QR print sheet; Hadir home, my
attendance, report, settings, new session, session detail, projector view, and the teacher's home and attendance.

## Results

### Before (production `f9977cf`)

| App | J | L | M | F | K | C | Total |
|---|---|---|---|---|---|---|---|
| laman (BM + EN) | 2/2 | 18/18 | 12/12 | 6/6 | 2/2 | 6/6 | 47/47 |
| Tempah (BM + EN) | 1/1 | 36/36 | 24/24 | **6/12** | 4/4 | 12/12 | 83/90 (one more: T, 491 s) |
| Hadir BM | 3/3 | 27/27 | 18/18 | 9/9 | 2/2 | 9/9 | 69/69 |
| Hadir EN | 3/3 | 27/27 | 18/18 | 9/9 | 2/2 | 9/9 | 68/69 (T only, 1 274 s under host load) |

The one product failure: on Tempah settings, after saving an invalid value (slot length cleared), the error was rendered but the invalid
input stayed 1 195–1 275 px **above** the viewport and focus stayed on Save — on every face, in both languages.

### Fixes (all by Kiro, sessions P13-2 … P13-5)

1. Tempah's settings forms (`BorangPeraturan`, `BorangSumber`) focus the first invalid field with the shared `fokusTampak` after a rejected
   save, as Hadir's forms already did (P13-2).
2. Tempah's field wrapper carries `data-medan`, so the label and error come into view with the control, not just the input (P13-3; check F
   now measures the label too — red 3/3 with the old wrapper, label top 36.2 px under a 56 px bar).
3. The focus runs after the error list is laid out. Before, in BM at 1440 px a neighbour label wrapping to two lines moved the field up 24 px
   after the scroll (production `fdf8f89`: label top 40.8 px) (P13-5).
4. Every page has a meta description from the message files (Lighthouse `meta-description` failed on all six measured URLs) (P13-2).
5. Tempah's message files no longer ship the generator's placeholder intro (it was not shown, but was in every page payload) (P13-2).
6. Next.js 16.4.3 → 16.4.5: `pnpm audit --prod` listed 7 moderate advisories fixed in 16.4.5; after the bump: "No known vulnerabilities
   found" (P13-4, decision D93).

### After (production `fdf8f89`; Tempah `92ee586`)

| App | J | L | M | F | K | C | Total |
|---|---|---|---|---|---|---|---|
| laman (BM + EN) | 2/2 | 18/18 | 12/12 | 6/6 | 2/2 | 6/6 | 47/47 |
| Tempah BM, `fdf8f89` | 1/1 | 18/18 | 12/12 | 5/6 | 2/2 | 6/6 | 45/46 (1440 BM label, fixed in P13-5) |
| Tempah EN, `fdf8f89` | 1/1 | 18/18 | 12/12 | 6/6 | 2/2 | 6/6 | 46/46 |
| Tempah BM + EN, `92ee586` | 2/2 | 36/36 | 24/24 | 12/12 | 4/4 | 12/12 | **92/92** (+ T 2/2) |
| Hadir BM | 3/3 | 27/27 | 18/18 | 9/9 | 2/2 | 9/9 | 68/69 (T only, 705 s under host load) |

Jury path on production: 0.6–3.8 s from the demo button to the organisation home (Tempah 0.6–3.8 s, Hadir 1.0–2.4 s). No WebKit crash on
any screen (C), no horizontal overflow on any screen or open menu (L, M).

## Lighthouse (mobile, Chromium, production)

| URL | Accessibility | Best practices | SEO before → after | Performance |
|---|---|---|---|---|
| laman `/en`, `/ms` | 100, 100 | 100, 100 | 54 → 63 | 55–67 |
| Tempah `/en/masuk`, `/ms/masuk` | 100, 100 | 100, 100 | 54 → 63 | 46–69 |
| Hadir `/en/masuk`, `/ms/masuk` | 100, 100 | 100, 100 | 54 → 63 | 45–63 |

- SEO: the only remaining failure is `is-crawlable`, on purpose — every URL sends `X-Robots-Tag: noindex` until the repository is public
  (plan P18).
- Performance is **not** a reliable number on this host: the same pages scored 45–69 between runs because the shared server ran at a load
  average of 19–53 on 16 cores, and Lighthouse's simulated slow CPU multiplies that (total blocking time 1.3–21.6 s for an identical
  ~290 KiB page). What does not depend on the host: page weight 288–298 KiB, first contentful paint 1.2–2.1 s, layout shift 0.
- Signed-in screens: `e2e/lighthouse_a11y.py` (P11) measures accessibility 100 on all 16 Tempah and 24 Hadir screens.

## Not covered

- Pinjam (`apps/pinjam`) is not deployed, so it is not in this sweep (`e2e/p12c_ketiga.py` covers it on a dev server).
- The sweep does not write bookings or attendance on production; booking and attendance flows are covered by the dev-server suites
  (`e2e/tempah_*.py`, `e2e/hadir_*.py`).
