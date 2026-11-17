import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** Runs a tool and wraps the result as JSON text content; a thrown error becomes `isError: true`. */
export async function bungkus(kerja: () => unknown | Promise<unknown>): Promise<CallToolResult> {
  try {
    const hasil = await kerja();
    return { content: [{ type: "text", text: JSON.stringify(hasil, null, 2) }] };
  } catch (ralat) {
    const mesej = ralat instanceof Error ? ralat.message : String(ralat);
    return { content: [{ type: "text", text: mesej }], isError: true };
  }
}
