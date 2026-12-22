import { CASTLE_LEVEL } from "./level.ts";
import type { SongName } from "./songs.ts";

/** One stage of the campaign. "Level" is the growth of a hero. */
export interface Stage {
  readonly name: string;
  readonly map: readonly string[];
  readonly song: SongName;
  /** Told when its boss falls. */
  readonly victory: string;
}

/** The campaign, in order. */
export const STAGES: readonly Stage[] = [
  { name: "El Portón", map: CASTLE_LEVEL, song: "castle", victory: "El Guardián ha caído. El portón está abierto." },
];
