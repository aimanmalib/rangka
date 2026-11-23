import "@rangka/ui/tokens.css";
import { LayoutLokaliti, metadataAplikasi, type PropsLayout, paramLokaliti } from "@rangka/aplikasi/kulit";
import { muatMeta } from "@rangka/aplikasi/meta";
import { routing } from "@/i18n/routing";
import konfig from "../../../konfig.json" with { type: "json" };

const meta = muatMeta(konfig.meta);

export const generateStaticParams = () => paramLokaliti(routing.locales);
export const generateMetadata = ({ params }: PropsLayout) => metadataAplikasi(params, "/ikon/aplikasi.svg", meta);

export default function Layout(props: PropsLayout) {
  return <LayoutLokaliti locales={routing.locales} aplikasi="tempah" {...props} />;
}
