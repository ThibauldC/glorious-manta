import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const file = '_includes/cabinet/cabinet.svg';
const svg = readFileSync(file, 'utf8');
const json = JSON.parse(readFileSync('_includes/cabinet/cabinet.json', 'utf8'));
const MAP = /\/\* map:start \*\/[\s\S]*?\/\* map:end \*\//;
const mapping = svg.match(MAP)[0];
const rest = svg.replace(MAP, '');

test('cabinet.svg is within budget and has its hooks', () => {
  assert.ok(statSync(file).size <= 250 * 1024);
  assert.match(svg.match(/<svg[^>]*>/)[0], /aria-hidden="true"/);
  const screen = svg.match(/<g id="crt-screen" transform="([^"]+)"/);
  assert.ok(screen, 'crt-screen');
  assert.equal(screen[1], json.screen.transform);
  assert.match(svg, /<g id="coin"[^>]*visibility="hidden"/);
});

test('cabinet.svg is self-contained and has no frame', () => {
  for (const re of [/<script/i, /href=/i, /@import/, /<text/, /<foreignObject/, /<image/, /iso-plate/, /transition|animation/]) assert.doesNotMatch(svg, re);
  for (const [, u] of svg.matchAll(/url\(([^)]*)\)/g)) assert.match(u, /^#cab-/);
  assert.doesNotMatch(svg, /<rect[^>]*class="[^"]*(bg|plate)/);
});

test('every colour goes through the site tokens', () => {
  for (const [, v] of mapping.matchAll(/--anatomy-[\w-]+:([^;}]+)/g)) {
    if (v.startsWith('var(')) assert.match(v, /^var\(--(cab-[1-4]|crt|crt-ink)\)$/);
  }
  assert.doesNotMatch(rest, /(?<!url\()#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i);
  assert.doesNotMatch(rest, /:\s*(?:black|white|red|green|blue|gray|grey)\b/i);
  for (const [, v] of rest.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)) assert.match(v, /^(none|transparent)$/);
});

test('cabinet.json is complete and in range', () => {
  assert.equal(json.screen.width, 320);
  assert.equal(json.screen.height, 240);
  const pct = (v) => assert.ok(Number.isFinite(v) && v >= 0 && v <= 100, String(v));
  Object.values(json.coinSlot).forEach(pct);
  for (const p of [json.coinDrop.start, json.coinDrop.end]) [p.x, p.y].forEach(pct);
  assert.ok(json.coinSlot.x + json.coinSlot.w <= 100 && json.coinSlot.y + json.coinSlot.h <= 100);
  assert.ok(json.coinDrop.durationMs >= 1 && json.coinDrop.durationMs <= 1200);
});
