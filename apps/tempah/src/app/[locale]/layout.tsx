import "@rangka/ui/tokens.css";
import { LayoutLokaliti, metadataAplikasi, type PropsLayout, paramLokaliti } from "@rangka/aplikasi/kulit";
import { routing } from "@/i18n/routing";

export const generateStaticParams = () => paramLokaliti(routing.locales);
export const generateMetadata = ({ params }: PropsLayout) => metadataAplikasi(params, "/ikon/aplikasi.svg");

export default function Layout(props: PropsLayout) {
  return <LayoutLokaliti locales={routing.locales} aplikasi="tempah" {...props} />;
}
