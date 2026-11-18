// Kulit aplikasi dikongsi (kod pelayan): layout lokaliti dan halaman tiada-dijumpai. Gaya: "@rangka/aplikasi/kulit.module.css".
// Togol bahasa ialah komponen klien dan ada pintu masuk sendiri, "@rangka/aplikasi/kulit/togol": modul klien tidak boleh
// mengimport barel ini kerana ia menarik next/font dan next-intl/server.
// Shared app shell (server code): locale layout and not-found pages. Styles: "@rangka/aplikasi/kulit.module.css".
// The language toggle is a client component with its own entry, "@rangka/aplikasi/kulit/togol": a client module
// must not import this barrel because it pulls in next/font and next-intl/server.

export type { PropsBarRangkaApp } from "./BarRangkaApp";
export { BarRangkaApp } from "./BarRangkaApp";
export type { PropsLayout } from "./LayoutLokaliti";
export { LayoutLokaliti, metadataAplikasi } from "./LayoutLokaliti";
export { laluanTanpaLokaliti, paramLokaliti } from "./laluan";
export type { MesejTiada } from "./TiadaAkar";
export { TiadaAkar } from "./TiadaAkar";
export type { PautanUtama } from "./TiadaLokaliti";
export { TiadaLokaliti } from "./TiadaLokaliti";
