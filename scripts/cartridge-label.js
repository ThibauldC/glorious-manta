// Cartridge label: pure functions, no Eleventy imports. Colours come only from currentColor and var(--paper).
import { formatNumber } from "./content-model.js";

export const VIEW = { w: 220, h: 300 };
export const TITLE_BOX = { x: 20, y: 46, w: 180, h: 200 };
const DISPLAY_ADVANCE = 0.5; // em per character; generous for Big Shoulders Display
const MONO_ADVANCE = 0.62;
const LEADING = 0.95;
const MAX_SIZE = 64;
const MIN_SIZE = 10;

export const escapeXml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function wrap(words, maxChars) {
  const lines = [];
  let line = "";
  for (let word of words) {
    while (word.length > maxChars) { // hard-split a word that can never fit
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (line && line.length + 1 + word.length > maxChars) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

// noSplit: shrink instead of breaking a word mid-way (the OG image; site labels keep the old behaviour).
export function fitTitle(title, box = TITLE_BOX, max = MAX_SIZE, noSplit = false) {
  const words = String(title).toUpperCase().split(/\s+/).filter(Boolean);
  let size = max;
  for (;; size -= 2) {
    const maxChars = Math.max(1, Math.floor(box.w / (size * DISPLAY_ADVANCE)));
    const lines = wrap(words, maxChars);
    const fits = lines.length * size * LEADING <= box.h && !(noSplit && words.some((w) => w.length > maxChars));
    if (size <= MIN_SIZE || fits) return { size, lines };
  }
}

const monoSize = (text, width, max = 12) => {
  let size = max;
  while (size > 6 && text.length * size * MONO_ADVANCE > width) size -= 1;
  return size;
};

// Geometry shared by the site SVG and the OG image. Runs: {x, y, size, font: "mono"|"display", text}.
export function labelLayout(c, noSplit = false) {
  const { w, h } = VIEW;
  const { size, lines } = fitTitle(c.title, TITLE_BOX, MAX_SIZE, noSplit);
  const runs = [];
  const top = c.number != null ? formatNumber(c.number) : c.badge;
  if (top) runs.push({ x: TITLE_BOX.x, y: 32, size: 14, font: "mono", text: top });
  lines.forEach((text, i) =>
    runs.push({ x: TITLE_BOX.x, y: +(TITLE_BOX.y + size * 0.85 + i * size * LEADING).toFixed(1), size, font: "display", text }));
  const bottom = [c.genre, c.difficulty].filter(Boolean);
  bottom.forEach((text, i) =>
    runs.push({ x: TITLE_BOX.x, y: h - 14 - (bottom.length - 1 - i) * 16, size: monoSize(text, TITLE_BOX.w), font: "mono", text }));
  return { border: { x: 4, y: 4, w: w - 8, h: h - 8, stroke: 8 }, runs };
}

export function cartridgeLabel(c) {
  const { w, h } = VIEW;
  const num = c.number != null ? formatNumber(c.number) : c.badge;
  const { runs } = labelLayout(c);
  const top = c.number != null || c.badge;
  const mono = (r) => `<text x="${r.x}" y="${r.y}" font-size="${r.size}" fill="currentColor" style="font-family:var(--mono)">${escapeXml(r.text)}</text>`;
  const display = runs.filter((r) => r.font === "display");
  const tspans = display.map((r) => `<tspan x="${r.x}" y="${r.y}">${escapeXml(r.text)}</tspan>`).join("");
  const label = escapeXml(num ? `Cartridge ${num}: ${c.title}` : `Cartridge: ${c.title}`);
  return `<svg class="cartridge-label" role="img" aria-label="${label}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" stroke="currentColor" stroke-width="8" style="fill:var(--label-bg, var(--paper))"/>` +
    `${top ? mono(runs[0]) : ""}` +
    `<text font-size="${display[0].size}" font-weight="800" fill="currentColor" style="font-family:var(--display)">${tspans}</text>` +
    `${runs.filter((r) => r.font === "mono").slice(top ? 1 : 0).map(mono).join("")}</svg>`;
}
