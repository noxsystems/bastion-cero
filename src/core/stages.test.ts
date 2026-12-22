import { describe, expect, it } from "vitest";
import { BACKDROPS, bossSongOf, STAGES } from "./stages.ts";

describe("stages", () => {
  it("keeps the first one as it was: castle, plain floor and the Gatekeeper", () => {
    expect(STAGES[0]).toMatchObject({ backdrop: "castle", floorTint: 0xffffff, boss: "gatekeeper" });
  });

  it("follows with the ruined suburb and the Bell Ringer", () => {
    expect(STAGES[1]).toMatchObject({ name: "Arrabal en ruinas", song: "castle", backdrop: "suburb", boss: "bellringer" });
    expect(STAGES[1]!.victory).not.toBe("");
  });

  it("goes on with the armory, the joust, the crypt and the throne, in this order", () => {
    const later = ["Armería", "Campo de justas", "Cripta del alquimista", "Sala del trono"].map((name) => STAGES.findIndex((stage) => stage.name === name));
    expect(later).toEqual([...later].sort((a, b) => a - b));
    expect(later.map((i) => STAGES[i])).toMatchObject([
      { song: "iron", backdrop: "armory", boss: "armorer" },
      { song: "castle", backdrop: "joust", boss: "jouster" },
      { song: "depths", backdrop: "crypt", boss: "chimera" },
      { song: "iron", backdrop: "throne", boss: "king", bossSong: "king" },
    ]);
    expect(later.at(-1)).toBe(STAGES.length - 1);
  });

  it("never explains the entity when a boss falls", () => {
    for (const { name, victory } of STAGES) {
      expect(victory, name).not.toBe("");
      // What fits in one line of the victory screen.
      expect(victory.length, name).toBeLessThanOrEqual(74);
      expect(victory, name).not.toMatch(/\bente\b/i);
    }
  });

  it("asks for as much as the first stages, and not much more", () => {
    // A spawn is three enemies, and a gargoyle or a rider asks for more than a squire.
    const weight = (symbol: string) => (symbol === "Q" ? 3 : "YH".includes(symbol) ? 2 : 1);
    const threat = (name: string) => {
      const { map } = STAGES.find((stage) => stage.name === name)!;
      return map.join("").match(/[EBAMWYHQead]/g)!.reduce((sum, symbol) => sum + weight(symbol), 0) / (map[0]!.length / 20);
    };
    for (const name of ["Armería", "Campo de justas", "Cripta del alquimista", "Sala del trono"]) {
      expect(threat(name), name).toBeGreaterThan(threat("El Portón"));
      expect(threat(name), name).toBeLessThan(threat("Arrabal en ruinas") * 1.25);
    }
  });

  it.each([
    ["Catacumbas", "depths", "catacombs", "ossuary", undefined],
    ["Torre helada", "depths", "tower", "frost", undefined],
    ["Gran Forja", "iron", "forge", "smith", undefined],
    ["Observatorio", "castle", "observatory", "astronomer", 0.5],
  ] as const)("has %s, with its song, backdrop, boss and gravity", (name, song, backdrop, boss, gravity) => {
    const stage = STAGES.find((s) => s.name === name)!;
    expect(stage).toMatchObject({ song, backdrop, boss });
    expect(stage.gravity).toBe(gravity);
    expect(bossSongOf(stage)).toBe("boss");
  });

  it("keeps the order of the campaign, each stage with its own name, backdrop, boss, map and ending", () => {
    const places = STAGES.slice(1).map(({ backdrop }) => BACKDROPS.indexOf(backdrop as (typeof BACKDROPS)[number]));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    for (const key of ["name", "backdrop", "boss", "map", "victory"] as const) expect(new Set(STAGES.map((stage) => stage[key])).size, key).toBe(STAGES.length);
  });

  it("leaves gravity and the boss song of the first one as they were", () => {
    expect(STAGES[0]?.gravity ?? 1).toBe(1);
    expect(bossSongOf(STAGES[0]!)).toBe("boss");
  });

  it("lets a stage give its boss another song", () => {
    expect(bossSongOf({ ...STAGES[0]!, bossSong: "king" })).toBe("king");
  });

  it("knows a single image for each stage from the second to the tenth", () => {
    expect(BACKDROPS).toEqual(["suburb", "catacombs", "armory", "joust", "tower", "forge", "crypt", "observatory", "throne"]);
  });
});
