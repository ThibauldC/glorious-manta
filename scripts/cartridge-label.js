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

export function fitTitle(title, box = TITLE_BOX) {
  const words = String(title).toUpperCase().split(/\s+/).filter(Boolean);
  let size = MAX_SIZE;
  for (;; size -= 2) {
    const lines = wrap(words, Math.max(1, Math.floor(box.w / (size * DISPLAY_ADVANCE))));
    if (size <= MIN_SIZE || lines.length * size * LEADING <= box.h) return { size, lines };
  }
}

const monoSize = (text, width, max = 12) => {
  let size = max;
  while (size > 6 && text.length * size * MONO_ADVANCE > width) size -= 1;
  return size;
};

export function cartridgeLabel(c) {
  const { w, h } = VIEW;
  const num = formatNumber(c.number);
  const { size, lines } = fitTitle(c.title);
  const tspans = lines
    .map((l, i) => `<tspan x="${TITLE_BOX.x}" y="${+(TITLE_BOX.y + size * 0.85 + i * size * LEADING).toFixed(1)}">${escapeXml(l)}</tspan>`)
    .join("");
  const bottom = [c.genre, c.difficulty]
    .filter(Boolean)
    .map((t, i, all) => {
      const s = monoSize(t, TITLE_BOX.w);
      const y = h - 14 - (all.length - 1 - i) * 16;
      return `<text x="${TITLE_BOX.x}" y="${y}" font-size="${s}" fill="currentColor" style="font-family:var(--mono)">${escapeXml(t)}</text>`;
    })
    .join("");
  const label = escapeXml(`Cartridge ${num}: ${c.title}`);
  return `<svg class="cartridge-label" role="img" aria-label="${label}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" stroke="currentColor" stroke-width="8" style="fill:var(--paper)"/>` +
    `<text x="${TITLE_BOX.x}" y="32" font-size="14" fill="currentColor" style="font-family:var(--mono)">${escapeXml(num)}</text>` +
    `<text font-size="${size}" font-weight="800" fill="currentColor" style="font-family:var(--display)">${tspans}</text>` +
    `${bottom}</svg>`;
}
