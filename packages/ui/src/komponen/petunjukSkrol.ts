// petunjukSkrol.ts — helper for scroll hint logic

/**
 * Returns true when a scroll region overflows and needs a hint.
 * @param scrollWidth — the full scrollable width of the content
 * @param clientWidth — the visible width of the scroll container
 */
export function perluPetunjuk(scrollWidth: number, clientWidth: number): boolean {
  return scrollWidth - clientWidth > 1;
}
