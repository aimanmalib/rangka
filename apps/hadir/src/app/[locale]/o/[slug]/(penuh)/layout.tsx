// Layout of the projector page: the same wiring (LayoutHadir), the content column at the full width.

import LayoutHadir, { type PropsLayoutHadir } from "@/kerangka/LayoutHadir";

export default function LayoutPenuh(props: PropsLayoutHadir) {
  return <LayoutHadir {...props} lebarPenuh />;
}
