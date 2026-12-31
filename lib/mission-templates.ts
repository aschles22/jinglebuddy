/**
 * Founder-approved starter mission templates for Epic 4 (2026-12-31).
 * Suggested point values come from product/requirements/achievement-and-north-pole-progression-mvp.md
 * section 4.2. Edit this file only when those suggestions change.
 *
 * Templates are suggestions. Choosing one fills the create form; the parent can
 * edit the title or points, assign the resulting mission, or ignore the list
 * and create a fully custom mission. Creating from a template uses the existing
 * POST /api/parent/missions operation and stores a normal household mission.
 */
export const STARTER_MISSION_TEMPLATES = [
  { id: "put-toys-or-books-away", title: "Put toys or books away", points: 5 },
  { id: "make-bed-or-tidy-space", title: "Make bed / tidy personal space", points: 5 },
  { id: "set-or-clear-table", title: "Set or clear the table", points: 10 },
  { id: "feed-pet-with-permission", title: "Feed a pet with parent permission", points: 10 },
  { id: "help-sort-laundry", title: "Help sort laundry", points: 10 },
  { id: "help-prepare-meal", title: "Help prepare a meal", points: 15 },
  { id: "help-family-clean-up", title: "Help with a family clean-up", points: 15 },
  { id: "parent-defined-bigger-project", title: "Complete a parent-defined bigger project", points: 20 },
] as const;

export type StarterMissionTemplate = (typeof STARTER_MISSION_TEMPLATES)[number];
