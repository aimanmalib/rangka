# Screen done-checklist

A screen is done when every line is true.

## Language
- [ ] Every user-facing string is in `mesej/ms.json` and `mesej/en.json`.
- [ ] Both files have identical keys and no empty values (`node scripts/semak-i18n.mjs` is clean).
- [ ] The screen works at `/ms/...` and `/en/...` and keeps the same page when the language is switched.

## Layout
- [ ] No horizontal overflow at 320 px (`scrollWidth <= clientWidth`).
- [ ] Also checked on WebKit iPhone 13.
- [ ] Touch targets are at least 44 px; the keyboard focus ring is visible.

## States
- [ ] Empty state: shown when there is no data, with a message from the message files.
- [ ] Error state: translated message (`ralat.*` keys), never a raw error string.
- [ ] Loading state: shown while data is fetched.

## Rules
- [ ] No hard-coded business values; they come from settings or `konfig.json`.
- [ ] Colours, spacing and type come from `packages/ui/tokens.css`; no raw hex.
- [ ] No `backdrop-filter`, no `filter: blur`, no ALL CAPS labels, no emoji icons.

## Test
- [ ] A vitest test covers the screen's logic, using fixtures.
- [ ] The test does not assert owner-editable values.
- [ ] `pnpm -s typecheck` passes.
