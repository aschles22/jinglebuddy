import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("authenticated parent workspace data source", () => {
  it("loads missions from the parent missions API and does not read prototype localStorage", () => {
    const source = readFileSync(path.join(root, "components/parent-application.tsx"), "utf8");
    expect(source).toContain("/api/parent/missions?householdId=");
    expect(source).toContain("STARTER_MISSION_TEMPLATES");
    expect(source).toContain("Create, edit, assign, and review real household missions from server-backed data.");
    expect(source).not.toContain("jinglebuddy.prototype.v1");
    expect(source).not.toContain("mock-household");
    expect(source).not.toContain("useGame");
  });

  it("clears leftover prototype persistence instead of rewriting it", () => {
    const source = readFileSync(path.join(root, "components/game.tsx"), "utf8");
    expect(source).toContain("clearPersisted()");
    expect(source).not.toContain("savePersisted");
    expect(source).not.toContain("loadPersisted");
  });
});
