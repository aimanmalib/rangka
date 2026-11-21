// The mounted start route of Hadir against its real database and seed; the body is shared (`ujiLaluanMula`).

import { ujiLaluanMula, ujiPengepalaMula } from "@rangka/aplikasi/demo/ujian";
import * as route from "@/app/api/demo/mula/route";
import { konfig } from "@/konfig";
import * as pelayan from "@/lib/pelayan";
import { semaiTemplatHadir } from "./ujian/fixture";

ujiLaluanMula({ route, pelayan, semaiTemplat: semaiTemplatHadir });
ujiPengepalaMula(konfig);
