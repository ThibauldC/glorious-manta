// The back room: a small text adventure made of static pages. Eleventy renders one page
// per room (backroom.njk) and the Worker uses the same list to label visits.
//
// Following links reaches every room without a `stage`. The staged rooms are linked from
// nowhere: a visitor has to read the clues and work out the address. The map is finite.
export const ROOT = "/backroom/";

const lobby = { to: "", label: "Go back to the lobby" };

export const rooms = [
  {
    slug: "",
    title: "The back room",
    text: [
      "You are behind the games room. It is dark, apart from the standby light of an old console.",
      "Somewhere in here is a vault. To open it you need the lights on, and for that you need the right fuse.",
    ],
    links: [
      { to: "shelf/", label: "Look at the shelf" },
      { to: "workshop/", label: "Enter the workshop" },
      { to: "corridor/", label: "Walk down the corridor" },
      { to: "vault/", label: "Try the vault" },
    ],
  },
  {
    slug: "shelf/",
    title: "The shelf",
    text: [
      "Nine consoles stand in a row, all of them grey with dust.",
      "Two have a broken disc lid and do not start. One of the others is missing its power cable and does not start either. The rest still work.",
    ],
    links: [{ to: "workshop/", label: "Enter the workshop" }, lobby],
  },
  {
    slug: "workshop/",
    title: "The workshop",
    text: [
      "A fuse box hangs on the wall, with fuses numbered 1 to 12. A note is taped to it:",
      "Flip the fuse whose number is the count of consoles on the shelf that still work. A fuse is at /backroom/fuse/NUMBER/, with the number in place of NUMBER.",
    ],
    links: [{ to: "shelf/", label: "Look at the shelf" }, lobby],
  },
  {
    slug: "corridor/",
    title: "The corridor",
    text: ["The corridor is longer than the building. Two doors are open."],
    links: [{ to: "cellar/", label: "Take the stairs down" }, { to: "attic/", label: "Take the stairs up" }, lobby],
  },
  {
    slug: "cellar/",
    title: "The cellar",
    text: ["Boxes of memory cards, all full. There is nothing here to help you."],
    links: [{ to: "corridor/", label: "Return to the corridor" }],
  },
  {
    slug: "attic/",
    title: "The attic",
    text: ["A single controller, its cable chewed through. There is nothing here to help you."],
    links: [{ to: "corridor/", label: "Return to the corridor" }],
  },
  {
    slug: "vault/",
    title: "The vault",
    text: [
      "A steel door with a keypad that takes one word of five letters, in lower case.",
      "The vault opens at /backroom/vault/WORD/, with the right word in place of WORD. It is too dark to see if the word is written anywhere.",
    ],
    links: [{ to: "workshop/", label: "Enter the workshop" }, lobby],
  },
  {
    slug: "fuse/6/",
    stage: "fuse",
    title: "The lights come on",
    text: [
      "Fuse 6 clicks, and the lights come on. Five posters hang on the wall, from left to right:",
      "PRESS START. INSERT DISC TWO. X TO JUMP. EXTRA LIFE. LOAD GAME.",
      "Under them someone wrote: the first letters are the word.",
    ],
    links: [{ to: "vault/", label: "Go to the vault" }],
  },
  {
    slug: "vault/pixel/",
    stage: "win",
    title: "You win",
    text: [
      "The door swings open. Inside is one memory card with one free block, and it is yours.",
      "You read the clues instead of only following the links. Your visit is in the log as a completed game.",
    ],
    links: [lobby],
  },
  {
    slug: "ledger/",
    stage: "ledger",
    title: "The ledger",
    text: [
      "No page links here. The address is written in one place only: robots.txt, in the list of places not to go.",
      "So you read the rules, and then used them as a map. The ledger has a line for that, and now it has your visit.",
    ],
    links: [lobby],
  },
];

const bySlug = new Map(rooms.map((room) => [room.slug, room]));

// What a visit to a back room path means: "room", a room's own stage, "wrong" for a
// guessed fuse or word, "unknown" for anything else. Null outside the back room.
export function stageOf(pathname) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (!path.startsWith(ROOT)) return null;
  const slug = path.slice(ROOT.length);
  const room = bySlug.get(slug);
  if (room) return room.stage || "room";
  return /^(fuse|vault)\/[^/]+\/$/.test(slug) ? "wrong" : "unknown";
}
