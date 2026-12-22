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
