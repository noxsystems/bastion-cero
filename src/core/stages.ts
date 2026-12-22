import { ARMORY_LEVEL } from "./armory.ts";
import type { BossKind } from "./bosses.ts";
import { CATACOMBS_LEVEL } from "./catacombs.ts";
import { CRYPT_LEVEL } from "./crypt.ts";
import { FORGE_LEVEL } from "./forge.ts";
import { JOUST_LEVEL } from "./joust.ts";
import { CASTLE_LEVEL } from "./level.ts";
import { OBSERVATORY_LEVEL } from "./observatory.ts";
import type { SongName } from "./songs.ts";
import { SUBURB_LEVEL } from "./suburb.ts";
import { THRONE_LEVEL } from "./throne.ts";
import { TOWER_LEVEL } from "./tower.ts";

/** Backdrops made of a single image, from the second stage to the tenth. The first one has its own layers. */
export const BACKDROPS = ["suburb", "catacombs", "armory", "joust", "tower", "forge", "crypt", "observatory", "throne"] as const;
export type BackdropName = "castle" | (typeof BACKDROPS)[number];

/** One stage of the campaign. "Level" is the growth of a hero. */
export interface Stage {
  readonly name: string;
  readonly map: readonly string[];
  readonly song: SongName;
  readonly backdrop: BackdropName;
  /** Multiplies the colour of the floor tiles. White leaves them as drawn. */
  readonly floorTint: number;
  readonly boss: "gatekeeper" | BossKind;
  /** Told when its boss falls. */
  readonly victory: string;
  /** Song of the boss fight, `boss` when missing. */
  readonly bossSong?: SongName;
  /** Part of the usual gravity the hero feels, 1 when missing. See the limits in `level.ts`. */
  readonly gravity?: number;
}

export function bossSongOf({ bossSong }: Stage): SongName {
  return bossSong ?? "boss";
}

/** The campaign, in order. */
export const STAGES: readonly Stage[] = [
  {
    name: "El Portón", map: CASTLE_LEVEL, song: "castle", backdrop: "castle", floorTint: 0xffffff, boss: "gatekeeper",
    victory: "El Guardián ha caído. El portón está abierto.",
  },
  {
    name: "Arrabal en ruinas", map: SUBURB_LEVEL, song: "castle", backdrop: "suburb", floorTint: 0xb49cb4, boss: "bellringer",
    victory: "La campana calló. Ya nadie llama al refugio.",
  },
  {
    name: "Catacumbas", map: CATACOMBS_LEVEL, song: "depths", backdrop: "catacombs", floorTint: 0xd8ccae, boss: "ossuary",
    victory: "Los huesos vuelven a ser huesos. Que descansen, esta vez.",
  },
  {
    name: "Armería", map: ARMORY_LEVEL, song: "iron", backdrop: "armory", floorTint: 0xa8b8d0, boss: "armorer",
    victory: "El Maestro Armero soltó las armas. Ya no apuntan a nadie.",
  },
  {
    name: "Campo de justas", map: JOUST_LEVEL, song: "castle", backdrop: "joust", floorTint: 0xd8b890, boss: "jouster",
    victory: "El Justador desmontó. En las gradas nadie aplaude.",
  },
  {
    name: "Torre helada", map: TOWER_LEVEL, song: "depths", backdrop: "tower", floorTint: 0x9aa4c8, boss: "frost",
    victory: "La escarcha cede. Los dormidos siguen esperando su turno.",
  },
  {
    name: "Gran Forja", map: FORGE_LEVEL, song: "iron", backdrop: "forge", floorTint: 0xa89090, boss: "smith",
    victory: "El martillo calló. Quedó un cuerpo a medio hacer.",
  },
  {
    name: "Cripta del alquimista", map: CRYPT_LEVEL, song: "depths", backdrop: "crypt", floorTint: 0xa0c0a8, boss: "chimera",
    victory: "La Quimera descansa. Los dos pacientes ya pueden irse.",
  },
  {
    name: "Observatorio", map: OBSERVATORY_LEVEL, song: "castle", backdrop: "observatory", floorTint: 0xb0a4cc, boss: "astronomer", gravity: 0.5,
    victory: "Las esferas se detienen. Su última frase quedó sin terminar.",
  },
  {
    name: "Sala del trono", map: THRONE_LEVEL, song: "iron", backdrop: "throne", floorTint: 0xc89098, boss: "king", bossSong: "king",
    victory: "La corona quedó en el suelo. Nadie se agachó a levantarla.",
  },
];
