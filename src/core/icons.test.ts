import { describe, expect, it } from "vitest";
import { barsOf, ICON_SIZE, ICONS, rowsOf } from "./icons.ts";

describe("icons", () => {
  it.each(ICONS)("%s fills the square grid", (icon) => {
    expect(rowsOf(icon)).toHaveLength(ICON_SIZE);
    for (const row of rowsOf(icon)) expect(row).toMatch(new RegExp(`^[.#]{${ICON_SIZE}}$`));
  });

  it("turns a drawing into runs of dots", () => {
    expect(barsOf("pause").slice(0, 3)).toEqual([{ x: 3, y: 2, width: 2 }, { x: 8, y: 2, width: 2 }, { x: 3, y: 3, width: 2 }]);
  });
});
