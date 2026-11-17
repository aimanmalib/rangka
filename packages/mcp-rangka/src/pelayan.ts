import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { cariAkar } from "./akar";
import { bentukCiptaSkrin, ciptaSkrin } from "./alat/ciptaSkrin";
import { keperluanSpec } from "./alat/keperluanSpec";
import { senaraiModul } from "./alat/senaraiModul";
import { skemaTetapan } from "./alat/skemaTetapan";
import { bungkus } from "./hasil";

// stdout belongs to the MCP protocol. Log to stderr only.
const akar = process.env.RANGKA_AKAR || cariAkar(dirname(fileURLToPath(import.meta.url)));

const server = new McpServer({ name: "rangka", version: "0.1.0" });

server.registerTool(
  "senarai_modul",
  {
    description:
      "List every workspace package (packages/*) and app (apps/*) in the Rangka monorepo. Returns a JSON array of " +
      "{ nama, jenis ('pakej' | 'aplikasi'), laluan, keterangan, eksport[] } sorted by path. Use it first to learn " +
      "what shared code exists (and what each package exports) before writing code or adding a dependency.",
    annotations: { readOnlyHint: true },
  },
  () => bungkus(() => senaraiModul(akar)),
);

server.registerTool(
  "skema_tetapan",
  {
    description:
      "Return the organisation settings schema as JSON Schema ('skema') plus the default values from " +
      "tetapan.lalai.json ('lalai'). Use it before reading or writing any organisation setting (name, logo, colour, " +
      "time zone, opening hours, headline text) so you do not invent fields or hard-code owner-editable values.",
    annotations: { readOnlyHint: true },
  },
  () => bungkus(() => skemaTetapan()),
);

server.registerTool(
  "keperluan_spec",
  {
    description:
      "Read the requirements of a spec in .kiro/specs/<spec>/requirements.md, split into " +
      "[{ id, tajuk, teks }] (id like 'R8'). Pass 'id' to get one requirement. Use it to check the acceptance " +
      "criteria of a requirement before implementing it, and to get the ids to pass to cipta_skrin.",
    inputSchema: {
      spec: z.string().default("rangka-teras").describe("Spec folder name under .kiro/specs, lowercase with dashes"),
      id: z.string().optional().describe("Requirement id such as 'R8'. Omit to get all requirements."),
    },
    annotations: { readOnlyHint: true },
  },
  ({ spec, id }) => bungkus(() => keperluanSpec(akar, spec, id)),
);

server.registerTool(
  "cipta_skrin",
  {
    description:
      "Scaffold one screen in an existing generated app (apps/<aplikasi>): writes " +
      "src/app/[locale]/<skrin>/page.tsx and adds skrin.<key> messages (garis, tajuk, keterangan) to both " +
      "mesej/ms.json and mesej/en.json. Returns { fail: [...] }, the repo-relative files written or changed. " +
      "It refuses, writing nothing, when the page or the message key already exists. Provide Malay and English " +
      "text for both languages. Use it to start a screen for a requirement, then fill in the real content.",
    inputSchema: bentukCiptaSkrin,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
  (input) => bungkus(() => ciptaSkrin(akar, input)),
);

await server.connect(new StdioServerTransport());
console.error(`[rangka-mcp] ready, root ${akar}`);
