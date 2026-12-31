// All FAQ wording lives here so it can be changed without touching the page.
// Answers describe the current prototype. Update them when behaviour changes.

export type FaqSection = { id: string; title: string; items: { q: string; a: string }[] };

export const FAQ: FaqSection[] = [
  {
    id: "getting-started",
    title: "Getting started",
    items: [
      { q: "What is JingleBuddy?", a: "A parent-first Christmas adventure. Grown-ups set small missions, children complete them, and approved points unlock stops at the North Pole for the whole family. JingleBuddy is a working name." },
      { q: "What ages is it for?", a: "It is designed with children of about 4 to 10 in mind." },
      { q: "Is this the finished product?", a: "No. This is an early prototype with sample child profiles. It is not ready for public launch." },
      { q: "What does it cost?", a: "Pricing has not been decided. There is nothing to pay for in the prototype." },
    ],
  },
  {
    id: "missions",
    title: "Missions and points",
    items: [
      { q: "How do I give a child a mission?", a: "Sign in as a grown-up, open Parent home on a trusted parent device, then create and assign a mission to a child." },
      { q: "How many points can a mission be worth?", a: "Any whole number from 1 to 100. New missions start at 15." },
      { q: "What happens when a child taps Done?", a: "The mission waits for a grown-up. No points are awarded until you approve it." },
      { q: "What if the mission needs another try?", a: "Choose Request redo. The child sees a friendly note and can send it again." },
    ],
  },
  {
    id: "north-pole",
    title: "The North Pole map",
    items: [
      { q: "How do places unlock?", a: "Everyone's approved points count together. The targets are 60 points per child for Reindeer Stables, 135 for the Toy Factory and 225 for the Sleigh Launchpad." },
      { q: "Why did the map not move?", a: "Points count by the date a grown-up approves them. In November they count only toward Reindeer Stables, and after December 23 nothing new unlocks." },
      { q: "Can unlocked places lock again?", a: "No. Once a place is open it stays open." },
    ],
  },
  {
    id: "safety",
    title: "Privacy and safety",
    items: [
      { q: "Is the parent PIN secure?", a: "The parent PIN is a separate step-up check after adult sign-in. It is not the sign-in password, and it does not pair a device. Current Parent home actions still use adult sign-in, membership, and device trust. This local prototype is still not ready for real household data." },
      { q: "Where is our progress saved?", a: "Authenticated parent missions are stored on the local server for the signed-in household. Kid Mode still uses sample progress in this browser until that path is connected." },
      { q: "Should I type real names or private details?", a: "No. Please use made-up nicknames and keep private information out of mission names." },
      { q: "Are there ads or chat for children?", a: "No. There are no child-facing ads, trackers, chat, social features or shopping links." },
    ],
  },
];
