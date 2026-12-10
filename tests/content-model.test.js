import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { playtime, genre, difficulty, numberPosts, formatNumber, cartridge } from "../scripts/content-model.js";

const words = (n) => Array(n).fill("word").join(" ");

test("playtime rounds up with a minimum of 1", () => {
  assert.equal(playtime(""), 1);
  assert.equal(playtime(words(230)), 1);
  assert.equal(playtime(words(231)), 2);
});

test("playtime ignores front matter, fenced code and HTML", () => {
  const src = `---\ntitle: ${words(500)}\n---\n${words(10)}\n\`\`\`py\n${words(500)}\n\`\`\`\n~~~\n${words(500)}\n~~~\n<div class="${words(500)}">hi</div>`;
  assert.equal(playtime(src), 1);
});

test("genre is the first category", () => {
  assert.equal(genre({ categories: ["A", "B"] }), "A");
  assert.equal(genre({}), null);
});

test("difficulty validates and names the file", () => {
  for (const d of ["Tutorial", "Normal", "Hard"]) assert.equal(difficulty({ difficulty: d }, "x.md"), d);
  for (const bad of [undefined, "Easy", "normal"]) {
    assert.throws(() => difficulty({ difficulty: bad }, "content/posts/x.md"), /content\/posts\/x\.md/);
  }
  assert.throws(() => difficulty({}, "f"), /got nothing/);
});

test("numberPosts is oldest-first and stable when a newer post is added", () => {
  const a = { inputPath: "a", date: new Date("2025-01-01") };
  const b = { inputPath: "b", date: new Date("2025-02-01") };
  const before = numberPosts([b, a]);
  assert.equal(before.get("a"), 1);
  const after = numberPosts([{ inputPath: "c", date: new Date("2025-03-01") }, b, a]);
  assert.equal(after.get("a"), 1);
  assert.equal(after.get("b"), 2);
  assert.equal(after.get("c"), 3);
});

test("numberPosts breaks date ties by inputPath", () => {
  const d = new Date("2025-01-01");
  const n = numberPosts([{ inputPath: "z", date: d }, { inputPath: "y", date: d }]);
  assert.equal(n.get("y"), 1);
  assert.equal(n.get("z"), 2);
});

test("formatNumber pads to two digits", () => {
  assert.equal(formatNumber(7), "No. 07");
  assert.equal(formatNumber(123), "No. 123");
});

test("cartridge has exactly the eight keys", () => {
  const post = { url: "/posts/x/", inputPath: "x.md", source: words(5), data: { title: "T", date: new Date("2025-01-01"), categories: ["G"], difficulty: "Normal" } };
  const c = cartridge(post, 3);
  assert.deepEqual(Object.keys(c).sort(), ["date", "difficulty", "genre", "number", "patched", "playtime", "tags", "title", "url"]);
  assert.equal(c.patched, null);
  assert.equal(c.number, 3);
  assert.ok(cartridge({ ...post, data: { ...post.data, patched: "2026-11-02" } }, 3).patched instanceof Date);
  assert.throws(() => cartridge({ ...post, data: { ...post.data, patched: "nope" } }, 3), /x\.md/);
});

test("every real post has a valid difficulty", () => {
  for (const f of readdirSync("content/posts").filter((f) => f.endsWith(".md"))) {
    const front = readFileSync(`content/posts/${f}`, "utf8").match(/^---\n([\s\S]*?)\n---/)[1];
    difficulty({ difficulty: front.match(/^difficulty:\s*(\S+)\s*$/m)?.[1] }, f);
  }
});

test("talks.json has the Spark detective with null venue and date", () => {
  const talks = JSON.parse(readFileSync("_data/talks.json", "utf8"));
  const spark = talks.filter((t) => t.playable);
  assert.equal(spark.length, 1);
  assert.equal(spark[0].playable, "/spark-ui/");
  assert.equal(spark[0].venue, null);
  assert.equal(spark[0].date, null);
});

test("postSlug drops the date prefix", async () => {
  const { postSlug } = await import("../scripts/content-model.js");
  assert.equal(postSlug("2025-07-11-direct-lake"), "direct-lake");
  assert.equal(postSlug("no-date"), "no-date");
});

test("metaLine skips missing parts", async () => {
  const { metaLine } = await import("../scripts/content-model.js");
  const c = { genre: "Spark", difficulty: "Hard", playtime: 5, patched: new Date("2025-01-02") };
  assert.equal(metaLine(c), "Genre Spark · Difficulty Hard · Playtime 5 min · Patched 2 Jan 2025");
  assert.equal(metaLine({ ...c, genre: null, patched: null }), "Difficulty Hard · Playtime 5 min");
});
