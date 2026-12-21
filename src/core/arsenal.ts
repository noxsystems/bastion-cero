import type { Weapon } from "./weapons.ts";

export type SpecialWeapon = Exclude<Weapon, "normal">;

/** The hero's own weapon is always carried, plus at most one special weapon. */
export interface Arsenal {
  readonly special: SpecialWeapon | undefined;
  readonly usingSpecial: boolean;
}

export const EMPTY_ARSENAL: Arsenal = { special: undefined, usingSpecial: false };

export function pickUp(special: SpecialWeapon): Arsenal {
  return { special, usingSpecial: true };
}

export function swap(arsenal: Arsenal): Arsenal {
  return arsenal.special ? { ...arsenal, usingSpecial: !arsenal.usingSpecial } : arsenal;
}

export function inHand({ special, usingSpecial }: Arsenal): Weapon {
  return special && usingSpecial ? special : "normal";
}

/** The weapon that swapping would bring out. */
export function spare({ special, usingSpecial }: Arsenal): Weapon | undefined {
  return special && usingSpecial ? "normal" : special;
}
