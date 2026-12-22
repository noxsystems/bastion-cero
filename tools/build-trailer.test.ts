import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

it.each([["1", "19"], ["0"], ["2.5"], ["two"]])("refuses to record clips that do not exist: %s %s", (...clips) => {
  const { status, stdout, stderr } = spawnSync("node", ["tools/build-trailer.ts", ...clips], { encoding: "utf8", timeout: 4000 });
  expect({ status, stdout }).toEqual({ status: 1, stdout: "" });
  expect(stderr).toContain(`There is no clip ${clips.at(-1)}`);
});
