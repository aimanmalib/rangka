// Focus a form control and bring its whole field (label, control, hint, error) into view between the sticky top bar and,
// on a phone, the fixed bottom navigation. Browsers scroll a focused control only to the viewport edge, which leaves it
// under the sticky bar, and WebKit ignores `scroll-margin-top`; so focus without scrolling, measure the bars, then scroll.
// Browser only: call it from an event handler or an effect.

import { JARAK_LALAI, jarakTatal, panjangPx } from "./tatal";

/** The element that holds a field: the `Medan` wrapper, else the closest fieldset, else the control itself. */
function medanDari(kawalan: HTMLElement): HTMLElement {
  return kawalan.closest<HTMLElement>("[data-medan], fieldset") ?? kawalan;
}

export default function fokusTampak(kawalan: HTMLElement): void {
  kawalan.focus({ preventScroll: true });
  const bar = document.querySelector<HTMLElement>("[data-bar-rangka]");
  const nav = document.querySelector<HTMLElement>("[data-nav-rangka]");
  const jarak = panjangPx(getComputedStyle(document.documentElement).getPropertyValue("--ruang-1"), JARAK_LALAI);
  const atas = bar?.getBoundingClientRect().bottom ?? 0;
  // The navigation is a fixed bar only on a phone; from 1024 px it is a side rail and takes no height.
  const navBawah = nav !== null && getComputedStyle(nav).position === "fixed" ? nav.getBoundingClientRect().top : null;
  const bawah = Math.min(window.innerHeight, navBawah ?? window.innerHeight);
  const kotak = medanDari(kawalan).getBoundingClientRect();
  const jauh = jarakTatal({ atas: kotak.top, bawah: kotak.bottom }, { atas, bawah }, jarak);
  if (Math.abs(jauh) >= 1) window.scrollTo({ top: window.scrollY + jauh, behavior: "auto" });
}
