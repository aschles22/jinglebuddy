import { describe, expect, it } from "vitest";
import { STARTER_MISSION_TEMPLATES } from "../../lib/mission-templates";

describe("starter mission templates", () => {
  it("keeps the founder-approved brief suggestions in one editable list", () => {
    expect(STARTER_MISSION_TEMPLATES).toEqual([
      { id: "put-toys-or-books-away", title: "Put toys or books away", points: 5 },
      { id: "make-bed-or-tidy-space", title: "Make bed / tidy personal space", points: 5 },
      { id: "set-or-clear-table", title: "Set or clear the table", points: 10 },
      { id: "feed-pet-with-permission", title: "Feed a pet with parent permission", points: 10 },
      { id: "help-sort-laundry", title: "Help sort laundry", points: 10 },
      { id: "help-prepare-meal", title: "Help prepare a meal", points: 15 },
      { id: "help-family-clean-up", title: "Help with a family clean-up", points: 15 },
      { id: "parent-defined-bigger-project", title: "Complete a parent-defined bigger project", points: 20 },
    ]);
  });

  it("uses unique ids and positive integer suggested points", () => {
    const ids = STARTER_MISSION_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const template of STARTER_MISSION_TEMPLATES) {
      expect(template.title.trim().length).toBeGreaterThan(0);
      expect(Number.isInteger(template.points)).toBe(true);
      expect(template.points).toBeGreaterThan(0);
    }
  });
});
