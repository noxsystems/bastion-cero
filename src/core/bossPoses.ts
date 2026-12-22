import type { BossState } from "./boss.ts";

export interface BossPose {
  readonly sheet: "slam" | "leap" | "fall";
  readonly frame: number;
}

const BREAKING_MS = 700;

export function bossPose({ mode, attack }: Pick<BossState, "mode" | "attack">, now: number, sinceDefeatMs: number): BossPose {
  switch (mode) {
    case "idle":
      return { sheet: "slam", frame: Math.floor(now / 500) % 2 };
    case "windup":
      if (attack === "slam") return { sheet: "slam", frame: 2 };
      return attack === "leap" ? { sheet: "leap", frame: 1 } : { sheet: "fall", frame: 1 };
    case "strike":
      if (attack === "slam") return { sheet: "slam", frame: 3 };
      return attack === "leap" ? { sheet: "leap", frame: 2 } : { sheet: "fall", frame: 1 };
    case "open":
      return { sheet: "leap", frame: 3 };
    case "defeated":
      return { sheet: "fall", frame: sinceDefeatMs < BREAKING_MS ? 2 : 3 };
  }
}
