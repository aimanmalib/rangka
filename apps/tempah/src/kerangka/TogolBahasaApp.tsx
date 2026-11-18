"use client";

import { TogolBahasaApp as Togol } from "@rangka/aplikasi/kulit/togol";
import { routing } from "@/i18n/routing";
import Pautan from "./Pautan";

// The shared toggle is a client component, so the function prop `Pautan` must be passed from a client module.
export default function TogolBahasaApp() {
  return <Togol Pautan={Pautan} locales={routing.locales} />;
}
