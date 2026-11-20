// Layout of the ordinary Hadir pages: content at most 960 px. The wiring is in LayoutHadir.

import LayoutHadir, { type PropsLayoutHadir } from "@/kerangka/LayoutHadir";

export default function LayoutBiasa(props: PropsLayoutHadir) {
  return <LayoutHadir {...props} />;
}
