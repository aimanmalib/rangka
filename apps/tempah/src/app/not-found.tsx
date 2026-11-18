// Not-found outside any locale: the shared page owns <html> and <body> because the root has no layout.
import "@rangka/ui/tokens.css";
import { TiadaAkar } from "@rangka/aplikasi/kulit";
import en from "../../mesej/en.json";
import ms from "../../mesej/ms.json";
import { konfig } from "../konfig";

export default function TiadaDiAkar() {
  return <TiadaAkar mesej={{ ms, en }} lalai={konfig.lokaliti.lalai} />;
}
