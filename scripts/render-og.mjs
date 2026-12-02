// Regenerates public/og/<slug>.png (one per post) and public/og/default.png: 1200x630 social previews.
//   npm run visuals:og
// Text is converted to paths from the fonts in scripts/fonts/ and rasterised with system fonts off,
// so output is identical on every machine. Builds and tests never run this.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import opentype from "opentype.js";
import { Resvg } from "@resvg/resvg-js";
import { cartridge, numberPosts, postSlug } from "./content-model.js";
import { fitTitle, labelLayout, VIEW } from "./cartridge-label.js";
import { tokenBlocks } from "./design-lint.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const W = 1200, H = 630, MARGIN = 28;
const SCALE = (H - 2 * MARGIN) / VIEW.h;
const LABEL_W = VIEW.w * SCALE;

const font = async (f) => {
  const b = await readFile(join(root, "scripts/fonts", f));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const fonts = {
  display: await font("BigShouldersDisplay-ExtraBold.ttf"),
  mono: await font("IBMPlexMono-Regular.ttf"),
  medium: await font("IBMPlexMono-Medium.ttf"),
};
// Glyph by glyph (no kerning or ligatures wanted). opentype.js's toPathData() emits NaN for some H/V
// lines, so the path commands are serialised here.
const n = (v) => +v.toFixed(3);
const pathData = (cmds) =>
  cmds.map((c) => c.type + ({ M: [c.x, c.y], L: [c.x, c.y], Q: [c.x1, c.y1, c.x, c.y], C: [c.x1, c.y1, c.x2, c.y2, c.x, c.y], Z: [] })[c.type].map(n).join(" ")).join("") + "Z";
const path = (role, text, x, y, size) => {
  const f = fonts[role];
  let out = "";
  for (const ch of text) {
    const g = f.charToGlyph(ch);
    const d = pathData(g.getPath(0, 0, size).commands);
    if (d) out += `<path transform="translate(${+x.toFixed(2)} ${y})" d="${d}"/>`;
    x += (g.advanceWidth * size) / f.unitsPerEm;
  }
  return out;
};

const tokens = tokenBlocks((await readFile(join(root, "DESIGN.md"), "utf8")).match(/```css\n([\s\S]*?)```/)[1]).light;
const paper = tokens["--paper"], ink = tokens["--ink"];

function wrap(text, maxChars) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > maxChars) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  return line ? [...lines, line] : lines;
}

function image(c, sub) {
  const { border: b, runs } = labelLayout(c, true);
  const label = runs.map((r) => path(r.font, r.text, r.x, r.y, r.size)).join("");
  const X = MARGIN + LABEL_W + 56;
  const { size, lines } = fitTitle(c.title, { w: W - MARGIN - X, h: 380 }, 150, true);
  const title = lines.map((l, i) => path("display", l, X, 70 + size * 0.85 + i * size * 0.95, size)).join("");
  const subY = 70 + lines.length * size * 0.95 + 44;
  const subText = sub.map((t, i) => path(i === 0 ? "medium" : "mono", t, X, subY + i * 36, 26)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="${paper}"/>` +
    `<g transform="translate(${MARGIN} ${MARGIN}) scale(${SCALE})" fill="${ink}">` +
    `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${paper}" stroke="${ink}" stroke-width="${b.stroke}"/>${label}</g>` +
    `<g fill="${ink}">${title}${subText}</g></svg>`;
}

const png = (svg) =>
  new Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: "width", value: W } }).render().asPng();

const dir = join(root, "content/posts");
const posts = [];
for (const f of (await readdir(dir)).filter((f) => f.endsWith(".md"))) {
  const source = await readFile(join(dir, f), "utf8");
  posts.push({ file: f, source, data: matter(source).data, inputPath: `./content/posts/${f}` });
}
const numbers = numberPosts(posts);
const site = JSON.parse(await readFile(join(root, "_data/site.json"), "utf8"));

const out = join(root, "public/og");
await mkdir(out, { recursive: true });
const write = async (name, svg) => { await writeFile(join(out, `${name}.png`), png(svg)); console.log(`wrote public/og/${name}.png`); };

for (const p of posts) {
  const c = cartridge({ url: "", data: p.data, inputPath: p.inputPath, source: p.source }, numbers.get(p.inputPath));
  await write(postSlug(basename(p.file, ".md")), image(c, [site.title]));
}
await write("default", image(
  { title: site.title, number: null, genre: "Data platforms", difficulty: null },
  wrap(site.description, 34),
));
