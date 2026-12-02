import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { step } from '../public/js/cabinet.js';

const T = { screen: 'title', cursor: 0 };
const S = (cursor = 0) => ({ screen: 'select', cursor });

test('title -> select -> back', () => {
  assert.deepEqual(step(T, 'coin', 4), S(0));
  assert.deepEqual(step(S(0), 'up', 4), S(0));
  assert.deepEqual(step(S(3), 'down', 4), S(3));
  assert.deepEqual(step(S(1), 'down', 4), S(2));
  assert.deepEqual(step(S(2), 'enter', 4), { screen: 'select', cursor: 2, follow: 2 });
  assert.deepEqual(step(S(2), 'escape', 4), T);
});

test('invalid input leaves state unchanged', () => {
  for (const a of ['up', 'down', 'enter', 'bogus']) assert.equal(step(T, a, 4), T);
  const s = S(1);
  assert.equal(step(s, 'coin', 4), s);
  assert.equal(step(s, 'bogus', 4), s);
  assert.equal(step(T, 'coin', 0), T);
});

test('script budget and template hooks', () => {
  assert.ok(statSync('public/js/cabinet.js').size <= 15 * 1024);
  const idx = readFileSync('index.njk', 'utf8');
  assert.match(idx, /aria-label="Insert coin"/);
  assert.match(idx, /cabinet\/cabinet\.svg/);
  assert.match(idx, /cabinet\/screen\.njk/);
  assert.match(idx, /<script type="module" src="\/js\/cabinet\.js">/);
});

test('player select entries', () => {
  assert.deepEqual(JSON.parse(readFileSync('_data/playerSelect.json', 'utf8')), [
    { label: 'Library', url: '/posts/' },
    { label: 'Play: The Spark detective', url: '/spark-ui/' },
    { label: 'Events', url: '/presentations/' },
    { label: 'Credits', url: '/biography/' },
  ]);
});
