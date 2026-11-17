# P4b-4 — Valid SVG icon sources + regression test

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep --model claude-haiku-4.5` (model `claude-haiku-4.5`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T06:59:47Z → 2026-11-17T07:01:27Z
- **Credits:** **0.30** (`/usage` kiroween-26: 39.52 → 39.82 of 4000).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `apps/laman/public/ikon/rangka.svg`, `apps/laman/public/ikon/rangka-maskable.svg` (comments without "--",
  mark moved down 24 units so it is centred), `apps/laman/src/lib/ikonPwa.test.ts` (new)

## Hooks — what they printed (quoted from `KAIT_LOG`)
- 3 × `postToolUse`: `no check applies`. App tests and public files are outside the `packages/*/src` rule.
- `stop` (07:08:30Z): `i18n: OK`, then `typecheck: problems`, quoted:
  `src/lib/ikonPwa.test.ts(22,42): error TS2554: Expected 1 arguments, but got 2.` (five lines). Kiro had passed the failure
  messages to the matchers instead of to `expect`. Fixed in P4b-5.

## Orchestrator
`node scripts/ikon-pwa.mjs` then rendered all four PNGs (192, 512, maskable 512, apple-touch 180). The regression test fails on the old SVGs
(the comment check) and passes on the new ones.

## Prompt

```text
Task P4b-4 (Rangka, small fix). Do not run commands yourself; the agent hooks run the checks.

Bug: apps/laman/public/ikon/rangka.svg and rangka-maskable.svg are not well-formed XML. Their comments contain "--" (e.g. "a --papan field"), which XML forbids inside comments, so sharp refuses them ("Double hyphen within comment") and a browser loading /ikon/rangka.svg as the favicon would fail the same way.
1. Rewrite the comments in both SVGs without any "--" (say "the papan green field" / "pencil yellow"); while there, centre the mark vertically: its strokes span y = 68…396 (centre 232) in a 512 box, so shift every y coordinate by +24 (keep the drawing otherwise the same).
2. Regression test apps/laman/src/lib/ikonPwa.test.ts (vitest, node; resolve paths from the test file with `new URL("../../public/ikon/", import.meta.url)`, no absolute paths): for every *.svg in apps/laman/public/ikon: no comment contains "--" (check the text between "<!--" and "-->"), it starts with "<svg" and has an xmlns; and every icon `src` that apps/laman/src/app/manifest.ts returns (import the default export and call it) exists as a file under apps/laman/public. Also assert that every manifest icon has `sizes` matching "NxN".
At the end, list the files you changed or created.
```
