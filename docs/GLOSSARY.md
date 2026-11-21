# Glossary: the Malay words in Rangka

The screens speak Malay and English. The code, folders and files use Malay names, because the people this is built for (school offices
and small businesses in Malaysia) use those words for these things. This list covers the words you will meet when reading the code.

## Projects and folders

| Malay | English | Where you see it |
| --- | --- | --- |
| rangka | skeleton, frame | the project name; the shared code in `packages/` |
| teras | core | `packages/teras`: database, organisations, roles, settings, audit, seed |
| aplikasi | application | `packages/aplikasi`: the glue every app shares (sign-in, layout, demo, X-ray) |
| penjana | generator | `packages/penjana`: `pnpm rangka baharu <name>` |
| baharu | new | `pnpm rangka baharu` = "rangka, new app" |
| laman | site, page | `apps/laman`: the Rangka website |
| tempah | to book | `apps/tempah`: room and equipment booking |
| hadir | to be present | `apps/hadir`: attendance |
| pinjam | to borrow, to lend | `apps/pinjam`: the third app (loans of items) |
| konsep | concept | `konsep/`: the three early design sketches |
| kait | to hook, to link | `scripts/kait/`: the script behind the Kiro hooks |
| asal-usul | origin, provenance | `scripts/asal-usul.mjs`: which Kiro session built which part (X-ray) |
| peratus | percentage | `scripts/peratus-rangka.mjs`: how much of an app is skeleton |
| angka | numbers | `scripts/angka.mjs`: the repository numbers quoted in the documents |
| sapuan | sweep | `e2e/sapuan.py`: the check of every live screen |
| gerbang | gate | `scripts/gerbang-ujian.sh`: lint, types, tests, messages |
| sesi | session | `docs/kiro/sesi/`: one log per Kiro session; in Hadir, an attendance session |
| kredit | credits | `docs/kiro/kredit.tsv`: Kiro credits per session |

## Things in the apps

| Malay | English | Meaning |
| --- | --- | --- |
| organisasi | organisation | a tenant: one school or business |
| penyewa | tenant | same as organisation, used for the demo copies |
| ahli | member | a person in an organisation |
| peranan | role | `pentadbir`, `staf` or `pengguna` |
| pentadbir | administrator | can change settings and approve |
| staf | staff | a teacher or office worker; "Try as teacher" signs in with this role |
| pengguna | user | an ordinary member |
| kebenaran, izin | permission | what a role may do (`domain/izin.ts` in each app) |
| tetapan | settings | values the office can change without code |
| benih | seed | fictional starting data |
| mesej | messages | `mesej/ms.json` and `mesej/en.json`: all display text |
| audit | audit | the log of who changed what |
| sumber | resource | a room, hall, lab or item that can be booked |
| tempahan | booking | one booking of a resource for a time range |
| slot | slot | one step of the day grid (for example 30 minutes) |
| waktu operasi | opening hours | when a resource can be booked |
| zon masa | time zone | each organisation's zone, used for every date and time |
| bertindih | overlapping | two bookings of one resource at the same time; refused |
| kelulusan | approval | the admin's screen of bookings waiting for a yes or no |
| menunggu, diluluskan, ditolak, dibatalkan | waiting, approved, refused, cancelled | booking states |
| sebab | reason | the reason given when a booking is refused |
| laporan | report | utilisation (Tempah) or attendance (Hadir) per week or month |
| kehadiran | attendance | one person's presence in one session |
| jangkaan | expected | the people expected at a session |
| kod | code | the rotating number shown on the projector |
| tetingkap | window | the time a code is valid before it changes |
| paparan | display | the projector screen |
| denyut | heartbeat | the projector asking the server for the current code |
| daftar masuk | check in | typing the code on a phone |
| cubaan | attempt | a wrong code; too many and the check-in locks for a while |
| tambahan | extra | someone present who was not expected |
| manual | manual | marked present by staff instead of by code |
| tutup | close | ending a session (by hand or when its time is up) |
| tempoh | period | a loan period in Pinjam; a report period |
| set semula | reset | `pnpm demo:set-semula`: delete demo copies and rebuild the templates |
| undur | roll back | the previous image kept for each deploy |

## Short forms

| Form | Means |
| --- | --- |
| BM | Bahasa Melayu (Malay) |
| EN | English |
| `ms` | the language code for Malay in file names and URLs (`/ms/…`) |
