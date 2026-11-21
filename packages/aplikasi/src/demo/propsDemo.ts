// Props of the demo block for the sign-in page (demo R3). Free of next/*.

import type { HasilTetapanDemo } from "./tetapan";

export interface PropsDemo {
  butang: readonly { kunci: string; label: string }[];
  umurJam: number;
  /** The rate-limit window in minutes, shown only when a hand-typed URL carries no wait. */
  tetingkapMinit: number;
}

/**
 * What the client form may know: the button keys, their label keys and the lifetime in hours. Never the secret or a role.
 * `undefined` while the demo is off, so the page passes no demo block.
 */
export function propsDemo({ tetapan }: HasilTetapanDemo): PropsDemo | undefined {
  if (!tetapan.hidup) return undefined;
  return {
    butang: tetapan.butang.map(({ kunci, label }) => ({ kunci, label })),
    umurJam: tetapan.umurJam,
    tetingkapMinit: tetapan.had.tetingkapMinit,
  };
}
