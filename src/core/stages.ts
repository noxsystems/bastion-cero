import type { BossKind } from "./bosses.ts";
import { CASTLE_LEVEL } from "./level.ts";
import type { SongName } from "./songs.ts";
import { SUBURB_LEVEL } from "./suburb.ts";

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
];
