import { describe, expect, it } from "vitest";
import { household } from "../../lib/mock-household";

describe("mock household", () => {
  it("gives each child a unique id", () => {
    const ids = household.children.map((child) => child.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stores only non-identifying child fields", () => {
    for (const child of household.children) {
      expect(Object.keys(child).sort()).toEqual(["avatar", "id", "nickname"]);
    }
  });
});
