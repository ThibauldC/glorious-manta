import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { escapeXml, fitTitle, cartridgeLabel, TITLE_BOX, VIEW } from "../scripts/cartridge-label.js";
import { lint } from "../scripts/design-lint.js";

const base = { number: 7, title: "T", genre: "Spark", difficulty: "Normal" };
const dir = "content/posts/";
const titles = readdirSync(dir).filter((f) => f.endsWith(".md"))
  .map((f) => readFileSync(dir + f, "utf8").match(/^title:\s*(.+)$/m)[1].replace(/^["']|["']$/g, ""));
const longest = titles.reduce((a, b) => (b.length > a.length ? b : a));
const huge = `${"Very long title ".repeat(18)}${"X".repeat(60)}`;

test("escapes <, &, quotes", () => {
  const svg = cartridgeLabel({ ...base, title: `<b>&"'`, genre: `A<&"` });
  assert.ok(!svg.includes("<b>"));
  for (const e of ["&lt;b&gt;&amp;&quot;&#39;", "A&lt;&amp;&quot;"]) assert.ok(svg.includes(e), e);
});

test("aria-label and role", () => {
  const svg = cartridgeLabel({ ...base, title: "Hi" });
  assert.match(svg, /role="img" aria-label="Cartridge No\. 07: Hi"/);
});

for (const [name, title] of [["longest real title", longest], ["very long title", huge]]) {
  test(`${name} stays inside the viewBox`, () => {
    const { size, lines } = fitTitle(title);
    assert.ok(lines.length * size * 0.95 <= TITLE_BOX.h || size <= 10);
    assert.ok(Math.max(...lines.map((l) => l.length)) * size * 0.5 <= TITLE_BOX.w);
    assert.ok(TITLE_BOX.x + TITLE_BOX.w <= VIEW.w && TITLE_BOX.y + TITLE_BOX.h <= VIEW.h);
    const svg = cartridgeLabel({ ...base, title });
    for (const [, x] of svg.matchAll(/\bx="([\d.]+)"/g)) assert.ok(+x >= 0 && +x <= VIEW.w);
    for (const [, y] of svg.matchAll(/\by="([\d.]+)"/g)) assert.ok(+y >= 0 && +y <= VIEW.h);
  });
}

test("no colour literals", () => {
  assert.deepEqual(lint("x.svg", cartridgeLabel({ ...base, title: longest })), []);
  assert.ok(!/#[0-9a-f]{3,8}\b|rgb|hsl/i.test(cartridgeLabel(base)));
});

test("labelLayout runs match the rendered label", async () => {
  const { labelLayout, VIEW } = await import("../scripts/cartridge-label.js");
  const { runs } = labelLayout({ title: "Hello world", number: 3, genre: "G", difficulty: "Normal" });
  assert.equal(runs[0].text, "No. 03");
  assert.deepEqual(runs.filter((r) => r.font === "display").map((r) => r.text), ["HELLO", "WORLD"]);
  assert.ok(runs.every((r) => r.y <= VIEW.h));
});

test("badge label shows PLAYABLE without a number", () => {
  const svg = cartridgeLabel({ title: "Hi", genre: "Spark", badge: "PLAYABLE" });
  assert.ok(svg.includes(">PLAYABLE<"));
  assert.match(svg, /aria-label="Cartridge PLAYABLE: Hi"/);
});
