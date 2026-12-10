import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { step } from '../public/js/playstation.js';

const file = '_includes/playstation/playstation.svg';
const svg = readFileSync(file, 'utf8');
const json = JSON.parse(readFileSync('_includes/playstation/playstation.json', 'utf8'));
const MAP = /\/\* map:start \*\/[\s\S]*?\/\* map:end \*\//;
const mapping = svg.match(MAP)[0];
const rest = svg.replace(MAP, '');

const T = { screen: 'title', cursor: 0 };
const M = (cursor = 0) => ({ screen: 'menu', cursor });

test('POWER turns the menu on and off; arrows move the cursor', () => {
  assert.deepEqual(step(T, 'power', 3), M(0));
  assert.deepEqual(step(M(2), 'power', 3), T);
  assert.deepEqual(step(M(0), 'up', 3), M(0));
  assert.deepEqual(step(M(1), 'down', 3), M(2));
  assert.deepEqual(step(M(2), 'down', 3), M(2));
  assert.deepEqual(step(M(1), 'escape', 3), T);
});

test('invalid input leaves state unchanged', () => {
  for (const a of ['up', 'down', 'escape', 'bogus']) assert.equal(step(T, a, 3), T);
  const m = M(1);
  assert.equal(step(m, 'bogus', 3), m);
  assert.equal(step(T, 'power', 0), T);
});

test('main menu entries and template hooks', () => {
  assert.deepEqual(JSON.parse(readFileSync('_data/mainMenu.json', 'utf8')), [
    { label: 'Posts', url: '/posts/' },
    { label: 'Talks', url: '/presentations/' },
    { label: 'Credits', url: '/biography/' },
  ]);
  const idx = readFileSync('index.njk', 'utf8');
  assert.match(idx, /playstation\/playstation\.svg/);
  assert.match(idx, /playstation\/screen\.njk/);
  assert.match(idx, /id="power-btn"[^>]*aria-label="[^"]*POWER/);
  assert.match(idx, /<script type="module" src="\/js\/playstation\.js">/);
  assert.doesNotMatch(idx, /mainMenu|player-select/, 'links live on the screen only');
  // Without JavaScript the menu is what the screen shows.
  const screen = readFileSync('_includes/playstation/screen.njk', 'utf8');
  assert.match(screen, /<g id="screen-title"[^>]*hidden/);
  assert.doesNotMatch(screen, /<g id="screen-menu"[^>]*hidden/);
  assert.ok(statSync('public/js/playstation.js').size <= 15 * 1024);
});

test('playstation.svg is within budget and has its hooks', () => {
  assert.ok(statSync(file).size <= 250 * 1024);
  assert.match(svg.match(/<svg[^>]*>/)[0], /aria-hidden="true"/);
  const screen = svg.match(/<g id="tv-screen" transform="([^"]+)"/);
  assert.ok(screen, 'tv-screen');
  assert.equal(screen[1], json.screen.transform);
  assert.match(svg, /<g id="ps-power">/);
  assert.match(svg, /<g id="ps-led">/);
});

test('playstation.svg is self-contained', () => {
  for (const re of [/<script/i, /href=/i, /@import/, /<foreignObject/, /<image/, /iso-plate/, /transition|animation/]) assert.doesNotMatch(svg, re);
  for (const [, u] of svg.matchAll(/url\(([^)]*)\)/g)) assert.match(u, /^#ps-/);
  assert.deepEqual([...svg.matchAll(/<text[^>]*>([^<]*)</g)].map((m) => m[1]), ['POWER'], 'one engraved label');
});

test('every colour goes through the site tokens', () => {
  for (const [, v] of mapping.matchAll(/--anatomy-[\w-]+:([^;}]+)/g)) {
    if (v.startsWith('var(')) assert.match(v, /^var\(--(cab-[1-4]|crt|crt-ink)\)$/);
  }
  assert.doesNotMatch(rest, /(?<!url\()#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i);
  assert.doesNotMatch(rest, /:\s*(?:black|white|red|green|blue|gray|grey)\b/i);
  for (const [, v] of rest.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)) assert.match(v, /^(none|transparent)$/);
});

test('playstation.json is complete and in range', () => {
  assert.equal(json.screen.width, 320);
  assert.equal(json.screen.height, 240);
  const pct = (v) => assert.ok(Number.isFinite(v) && v >= 0 && v <= 100, String(v));
  Object.values(json.power).forEach(pct);
  assert.ok(json.power.x + json.power.w <= 100 && json.power.y + json.power.h <= 100);
  assert.ok(Number.isFinite(json.press.dx) && json.press.dy > 0);
});
