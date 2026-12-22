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

  it("never explains the entity when a boss falls", () => {
    for (const { victory } of STAGES) expect(victory).not.toMatch(/\bente\b/);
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
