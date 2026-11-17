# Rangka power

Packages the Rangka skeleton (a bilingual BM + EN SaaS skeleton for Malaysian schools and SMEs) as a Kiro power in the
Agent Plugins format.

## What it gives an agent

- An MCP server named `rangka` with four tools:
  - `senarai_modul`: lists the workspace packages and apps.
  - `skema_tetapan`: returns the organisation settings schema and its defaults.
  - `keperluan_spec`: reads the requirements of a spec under `.kiro/specs/`.
  - `cipta_skrin`: scaffolds one screen plus its BM and EN messages in a generated app. It is the only tool that writes.
- Two skills:
  - `new-app`: create a new app with `pnpm rangka baharu <name>` and fill in its config and messages.
  - `screen-from-spec`: turn one spec requirement into a screen, with a done-checklist.

## Files

```
powers/rangka/
├── plugin.json
├── mcp.json
├── README.md
└── skills/
    ├── new-app/
    │   └── SKILL.md
    └── screen-from-spec/
        ├── SKILL.md
        └── references/
            └── checklist.md
```

## Install locally

CLI, from the repository root:

```bash
kiro-cli powers install ./powers/rangka
```

IDE: Powers panel, Add Custom Power, Import power from a folder, then choose `powers/rangka`.

## Keywords that activate it

`rangka`, `skeleton`, `new app`, `scaffold`, `settings schema`, `tetapan`, `spec requirement`, `bilingual`, `BM`, `screen`.

## Limit

The power starts the repository's own MCP server (`pnpm --silent -C packages/mcp-rangka mula`). That command is relative to the
repository root, so the power only works inside a Rangka checkout and Kiro must be run from the repo root. It does not work
as a standalone install. `mcp.json` holds no secrets and no environment values.
