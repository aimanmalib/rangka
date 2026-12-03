import { useLocale, useTranslations } from "next-intl";
import { demoUntukLaman, urlDemoLaman } from "@/lib/konfigLaman";
import styles from "./masuk.module.css";

// Satu baris di atas borang log masuk: dua pautan ke halaman log masuk demo setiap aplikasi (dari konfig.json).
// One line above the sign-in form: two links to the demo sign-in page of each app, built from konfig.json.
export default function PautanDemo() {
  const t = useTranslations("laman.cuba");
  const locale = useLocale();
  const demo = demoUntukLaman().filter((d) => d.sedia);

  return (
    <p className={styles.demo} data-pautan-demo="">
      {demo.map((d) => (
        <a key={d.kunci} href={urlDemoLaman(d, locale)} className={styles.demoPautan} data-demo={d.kunci}>
          {t(d.kunci)}
        </a>
      ))}
    </p>
  );
}
