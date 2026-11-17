import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const ikonsDir = new URL("../../public/ikon/", import.meta.url);
const ikonsDirPath = fileURLToPath(ikonsDir);

describe("Icon SVG well-formedness and manifest", () => {
  it("every SVG has valid comments (no double hyphens)", () => {
    const svgs = readdirSync(ikonsDirPath).filter((f) => f.endsWith(".svg"));
    expect(svgs.length).toBeGreaterThan(0);

    for (const filename of svgs) {
      const content = readFileSync(join(ikonsDirPath, filename), "utf8");
      const commentMatches = content.match(/<!--([\s\S]*?)-->/g) || [];

      for (const comment of commentMatches) {
        // Extract the text between <!-- and -->
        const text = comment.slice(4, -3);
        expect(text, `SVG ${filename} has -- in comment: ${comment}`).not.toContain("--");
      }
    }
  });

  it("every SVG starts with <svg and has xmlns", () => {
    const svgs = readdirSync(ikonsDirPath).filter((f) => f.endsWith(".svg"));

    for (const filename of svgs) {
      const content = readFileSync(join(ikonsDirPath, filename), "utf8");
      expect(content.trim(), `SVG ${filename} does not start with <svg`).toMatch(/^<svg\s/);
      expect(content, `SVG ${filename} missing xmlns`).toContain('xmlns="http://www.w3.org/2000/svg"');
    }
  });

  it("every manifest icon src exists as a file under public/ikon", () => {
    const m = manifest();
    const existingFiles = readdirSync(ikonsDirPath);

    for (const icon of m.icons || []) {
      const src = icon.src as string;
      const filename = src.split("/").pop();
      expect(filename).toBeDefined();
      expect(existingFiles, `Manifest references ${src} which does not exist in public/ikon`).toContain(filename);
    }
  });

  it("every manifest icon has sizes matching NxN format", () => {
    const m = manifest();

    for (const icon of m.icons || []) {
      const sizes = icon.sizes as string;
      expect(sizes, `Icon ${icon.src} has invalid sizes format: ${sizes}`).toMatch(/^\d+x\d+$/);
    }
  });
});
