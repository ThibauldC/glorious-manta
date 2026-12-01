import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lint, tokenBlocks, setTokens } from '../scripts/design-lint.js';

const css = readFileSync('public/css/style.css', 'utf8');
const design = readFileSync('DESIGN.md', 'utf8');
const spec = tokenBlocks(design.match(/```css\n([\s\S]*?)```/)[1]);
setTokens(spec);

function njkFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    if (['node_modules', 'sparkui', '_site', '.git'].includes(f)) return [];
    const p = join(dir, f);
    return statSync(p).isDirectory() ? njkFiles(p) : p.endsWith('.njk') ? [p] : [];
  });
}

test('style.css tokens match DESIGN.md', () => {
  const got = tokenBlocks(css);
  for (const theme of ['light', 'dark']) {
    for (const [k, v] of Object.entries(spec[theme])) assert.equal(got[theme][k], v, `${theme} ${k}`);
  }
  for (let i = 1; i <= 8; i++) assert.ok(got.light[`--s${i}`], `--s${i}`);
});

test('no banned patterns in CSS and templates', () => {
  const files = ['public/css/style.css', ...njkFiles('.')];
  const errors = files.flatMap((f) => lint(f, readFileSync(f, 'utf8')));
  assert.deepEqual(errors, []);
});

test('no banned markup in templates', () => {
  for (const f of njkFiles('.')) {
    const src = readFileSync(f, 'utf8');
    for (const w of ['eyebrow', 'status-dot', 'signal-card', 'section-number', '→', '↗']) assert.ok(!src.includes(w), `${f}: ${w}`);
  }
});

test('lint catches banned items', () => {
  const bad = [
    '--accent: #a4452d;', '.t { box-shadow: 0 1px 2px var(--ink); }', '.t { border-radius: .45rem; }',
    '.t { background: linear-gradient(red, blue); }', '.t { backdrop-filter: blur(4px); }',
    '.t { font-family: "DM Sans"; }', '.t { color: rgb(0 0 0 / 5%); }', '.t { background: color-mix(in srgb, red, blue); }',
  ];
  for (const b of bad) assert.ok(lint('x.css', b).length, b);
  assert.ok(lint('x.njk', 'family=DM+Mono:wght@400').length);
  assert.ok(lint('x.njk', '<p style="color:#fff">').length);
  assert.deepEqual(lint('x.css', '.t { box-shadow: none; border-radius: 2px; }'), []);
});
