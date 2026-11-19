"use client";

// "Close sesi" on the attendance page: the same two-step control as the projector page, plus a refresh of the server
// render after the close, so the state badge, the count and the controls follow. Texts are those of `hadir.paparan`.

import { useRouter } from "next/navigation";
import TutupSesi from "./TutupSesi";

type Tutup = Parameters<typeof TutupSesi>[0]["tutup"];

interface Props {
  slug: string;
  sesiId: string;
  tutup: Tutup;
}

export default function TutupHalaman({ slug, sesiId, tutup }: Props) {
  const router = useRouter();
  return <TutupSesi slug={slug} sesiId={sesiId} tutup={tutup} selepas={() => router.refresh()} />;
}
