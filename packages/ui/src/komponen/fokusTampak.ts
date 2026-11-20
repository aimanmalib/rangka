// Focus a form control and bring its whole field (label, control, hint, error) into view between the sticky top bar and,
// on a phone, the fixed bottom navigation. Browsers scroll a focused control only to the viewport edge, which leaves it
// under the sticky bar, and WebKit ignores `scroll-margin-top`; so focus without scrolling, measure the bars, then scroll.
// `tampakkan` does the same for any elements without focus (a result message). Extra elements given to `fokusTampak`
// are kept in view together with the field. A sticky band marked `data-pita-bawah` (a primary action above the bottom
// bar) counts as part of the bottom edge. Browser only: call from an event handler or an effect.

import { gabungTepi, JARAK_LALAI, jarakTatal, panjangPx } from "./tatal";

/** The element that holds a field: the `Medan` wrapper, else the closest fieldset, else the control itself. */
function medanDari(kawalan: HTMLElement): HTMLElement {
  return kawalan.closest<HTMLElement>("[data-medan], fieldset") ?? kawalan;
}

/** Scroll the window so all `elemen` sit together between the sticky top bar and the fixed bottom bar (if any). */
export function tampakkan(...elemen: HTMLElement[]): void {
  const bar = document.querySelector<HTMLElement>("[data-bar-rangka]");
  const nav = document.querySelector<HTMLElement>("[data-nav-rangka]");
  const jarak = panjangPx(getComputedStyle(document.documentElement).getPropertyValue("--ruang-1"), JARAK_LALAI);
  const atas = bar?.getBoundingClientRect().bottom ?? 0;
  // The navigation is a fixed bar only on a phone; from 1024 px it is a side rail and takes no height.
  const navBawah = nav !== null && getComputedStyle(nav).position === "fixed" ? nav.getBoundingClientRect().top : null;
  // A band stuck above the bottom bar (`data-pita-bawah`, e.g. the "Hadir" button) also covers the bottom of the view.
  const pita = document.querySelector<HTMLElement>("[data-pita-bawah]");
  const pitaTetap = pita !== null && ["sticky", "fixed"].includes(getComputedStyle(pita).position);
  const bawah = Math.min(
    window.innerHeight,
    navBawah ?? window.innerHeight,
    pitaTetap ? pita.getBoundingClientRect().top : window.innerHeight,
  );
  const kotak = gabungTepi(
    elemen.map((e) => {
      const r = e.getBoundingClientRect();
      return { atas: r.top, bawah: r.bottom };
    }),
  );
  const jauh = jarakTatal(kotak, { atas, bawah }, jarak);
  // Always instant: this also respects `prefers-reduced-motion`.
  if (Math.abs(jauh) >= 1) window.scrollTo({ top: window.scrollY + jauh, behavior: "auto" });
}

export default function fokusTampak(kawalan: HTMLElement, ...tambahan: HTMLElement[]): void {
  kawalan.focus({ preventScroll: true });
  tampakkan(medanDari(kawalan), ...tambahan);
}
