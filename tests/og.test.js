import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { postSlug } from "../scripts/content-model.js";

const dir = new URL("../public/og/", import.meta.url);
const posts = readdirSync(new URL("../content/posts/", import.meta.url)).filter((f) => f.endsWith(".md"));
const names = [...posts.map((f) => postSlug(f.replace(/\.md$/, ""))), "default"];

test("every post and the default have a 1200x630 PNG under 300 KB", () => {
  for (const name of names) {
    const file = new URL(`${name}.png`, dir);
    const b = readFileSync(file);
    assert.equal(b.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `${name}.png is not a PNG; run npm run visuals:og`);
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1200, 630], `${name}.png size`);
    assert.ok(b.length < 300 * 1024, `${name}.png is over 300 KB`);
  }
});

test("public/og has no orphan files", () => {
  assert.deepEqual(readdirSync(dir).sort(), names.map((n) => `${n}.png`).sort());
});

test("base.njk points og:image at the post image or the default", () => {
  const html = readFileSync(new URL("../_includes/base.njk", import.meta.url), "utf8");
  for (const s of ["og:image\" content=\"{{ site.url }}{{ ogImage or '/og/default.png' }}", 'og:image:width" content="1200"', 'og:image:height" content="630"', 'twitter:card" content="summary_large_image"'])
    assert.ok(html.includes(s), s);
});
