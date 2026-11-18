// Test helper shared by the apps: the default auth URL of an app must use the port of its dev script.
// Import as "@rangka/aplikasi/ujian" from test files only (it needs vitest).

import { readFileSync } from "node:fs";
import { expect } from "vitest";

/** Read the `-p <port>` of the `dev` script in a package.json and compare it with the port of `urlAsasLalai`. */
export function semakPortLalaiAuth(urlPackageJson: URL, urlAsasLalai: string): void {
  const pkg = JSON.parse(readFileSync(urlPackageJson, "utf8")) as { scripts: { dev: string } };
  const port = /-p (\d+)/.exec(pkg.scripts.dev)?.[1];
  expect(port).toBeDefined();
  expect(new URL(urlAsasLalai).port).toBe(port);
}
