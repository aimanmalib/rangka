# @rangka/mcp-rangka

MCP server (stdio) that lets a Kiro agent ask the Rangka skeleton about itself and scaffold screens from the spec.
It runs from source with `tsx`, so there is no build step.

## Tools

| Tool | Input | Returns |
|---|---|---|
| `senarai_modul` | none | Every package in `packages/*` and app in `apps/*`: `{ nama, jenis, laluan, keterangan, eksport[] }`, sorted by path. |
| `skema_tetapan` | none | `{ skema, lalai }`: the organisation settings schema as JSON Schema and the defaults from `tetapan.lalai.json`. |
| `keperluan_spec` | `spec` (default `rangka-teras`), `id?` | Requirements from `.kiro/specs/<spec>/requirements.md` as `[{ id, tajuk, teks }]`, or one when `id` is given. |
| `cipta_skrin` | `aplikasi`, `skrin`, `keperluan[]`, `tajuk{ms,en}`, `keterangan{ms,en}` | Writes `apps/<aplikasi>/src/app/[locale]/<skrin>/page.tsx` and the `skrin.<key>` messages in both `mesej/ms.json` and `mesej/en.json`. Returns `{ fail: [...] }`. Refuses, writing nothing, if the page or key already exists. |

Errors come back as tool results with `isError: true` and a plain message.

`cipta_skrin` is the only tool that writes. The generated page imports `@rangka/aplikasi/kulit.module.css`, the shared
shell stylesheet every app can use.

## Start it from Kiro

Add to `.kiro/settings/mcp.json` (run Kiro from the repo root):

```json
{
  "mcpServers": {
    "rangka": {
      "command": "pnpm",
      "args": ["--silent", "-C", "packages/mcp-rangka", "mula"]
    }
  }
}
```

`--silent` keeps pnpm from printing a banner, because stdout carries the protocol. The server finds the repo root by
walking up to `pnpm-workspace.yaml`. Set `RANGKA_AKAR` to use another root.

## Example call

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "cipta_skrin",
    "arguments": {
      "aplikasi": "tempah",
      "skrin": "jadual-minggu",
      "keperluan": ["R7"],
      "tajuk": { "ms": "Jadual minggu", "en": "Weekly schedule" },
      "keterangan": { "ms": "Slot bilik untuk minggu ini.", "en": "Room slots for this week." }
    }
  }
}
```

Result: `{ "fail": ["apps/tempah/src/app/[locale]/jadual-minggu/page.tsx", "apps/tempah/mesej/ms.json", "apps/tempah/mesej/en.json"] }`

## Develop

```bash
pnpm --filter @rangka/mcp-rangka typecheck
pnpm -s vitest run --project mcp-rangka
```
