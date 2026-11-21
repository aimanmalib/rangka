// The mounted start route of Tempah against its real database and seed; the body is shared (`ujiLaluanMula`).

import { ujiLaluanMula, ujiPengepalaMula } from "@rangka/aplikasi/demo/ujian";
import * as route from "@/app/api/demo/mula/route";
import { konfig } from "@/konfig";
import * as pelayan from "@/lib/pelayan";
import { semaiTemplatTempah } from "./ujian/fixture";

ujiLaluanMula({ route, pelayan, semaiTemplat: semaiTemplatTempah });
ujiPengepalaMula(konfig);
