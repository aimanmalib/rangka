// Tests for the error boundary and loading state of /o/<slug>.
// Testing Library and a DOM are not installed in this repo, so the tests render to static
// markup (like packages/ui) and read the retry handler from the element tree.

import { Children, createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Echo the key and its params so the output shows which message was asked for.
vi.mock("next-intl", () => ({
  useTranslations: (ns: string) => (kunci: string, param?: Record<string, string>) =>
    `${ns}.${kunci}${param ? `(${Object.values(param).join(",")})` : ""}`,
}));

import RalatOrganisasi from "./error";
import MemuatOrganisasi from "./loading";

/** First element in the tree (depth first) whose props satisfy `padan`. */
function cari(node: ReactNode, padan: (p: Record<string, unknown>) => boolean): ReactElement | undefined {
  if (!isValidElement(node)) return undefined;
  const props = node.props as Record<string, unknown>;
  if (padan(props)) return node;
  for (const nilai of Object.values(props)) {
    for (const anak of Children.toArray(nilai as ReactNode)) {
      const jumpa = cari(anak, padan);
      if (jumpa) return jumpa;
    }
  }
  return undefined;
}

describe("RalatOrganisasi", () => {
  const ralat = Object.assign(new Error("rahsia-dalaman /srv/state/db.sqlite"), { digest: "abc123" });

  it("renders an alert with title, sentence and retry label", () => {
    const html = renderToStaticMarkup(createElement(RalatOrganisasi, { error: ralat, reset: () => {} }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("keadaan.ralatTajuk");
    expect(html).toContain("keadaan.ralatTeks");
    expect(html).toContain("keadaan.cubaLagi");
  });

  it("calls reset when the retry button is pressed", () => {
    const reset = vi.fn();
    const pokok = RalatOrganisasi({ error: ralat, reset });
    const tindakan = cari(pokok, (p) => "tindakan" in p)?.props as { tindakan: ReactNode };
    const butang = cari(tindakan.tindakan, (p) => typeof p.onClick === "function");
    expect(butang).toBeDefined();
    const { onClick } = (butang?.props ?? {}) as { onClick?: () => void };
    onClick?.();
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("never renders error.message and shows the digest as a reference", () => {
    const html = renderToStaticMarkup(createElement(RalatOrganisasi, { error: ralat, reset: () => {} }));
    expect(html).not.toContain("rahsia-dalaman");
    expect(html).toContain("keadaan.rujukan(abc123)");
  });

  it("shows no reference when there is no digest", () => {
    const html = renderToStaticMarkup(createElement(RalatOrganisasi, { error: new Error("x"), reset: () => {} }));
    expect(html).not.toContain("keadaan.rujukan");
  });
});

describe("MemuatOrganisasi", () => {
  it("renders the loading label", () => {
    const html = renderToStaticMarkup(createElement(MemuatOrganisasi));
    expect(html).toContain('role="status"');
    expect(html).toContain("keadaan.memuat");
  });
});
