// Mechanical checks for DESIGN.md's banned patterns. Pure functions, used by tests/design.test.js.
const BANNED_FONTS = /dm[ +]sans|dm[ +]mono|instrument[ +]serif|\binter\b|space[ +]grotesk/i;
const COLOUR = /(?<![&\w-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl)a?\(/gi;

// The two token blocks: `:root {` and `:root[data-theme="dark"] {` up to their closing brace.
const TOKEN_BLOCK = /:root(?:\[data-theme="dark"\])?\s*\{[^}]*\}/g;

export function tokenBlocks(css) {
  const props = {};
  for (const b of css.match(TOKEN_BLOCK) || []) {
    const theme = b.includes('data-theme') ? 'dark' : 'light';
    props[theme] = {};
    for (const [, k, v] of b.replace(/\/\*.*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) props[theme][k] = v.trim();
  }
  return props;
}

let allowed = new Set();
// Exact token colour values allowed inside .njk theme-color metas and the Mermaid config.
export function setTokens(t) {
  allowed = new Set(Object.values(t).flatMap((b) => Object.values(b)).map((v) => v.toLowerCase()));
}
const onlyTokens = (s) => [...s.matchAll(COLOUR)].every((m) => allowed.has(m[0].toLowerCase()));

export function lint(file, text) {
  const errors = [];
  const add = (msg) => errors.push(`${file}: ${msg}`);
  if (BANNED_FONTS.test(text)) add('banned font name');
  if (/gradient\(/i.test(text)) add('gradient');
  if (/backdrop-filter/i.test(text)) add('backdrop-filter');
  if (/color-mix\(/i.test(text)) add('color-mix');
  for (const [, v] of text.matchAll(/box-shadow\s*:\s*([^;}]+)/gi)) if (v.trim() !== 'none') add(`box-shadow: ${v.trim()}`);
  for (const [, v] of text.matchAll(/border-radius\s*:\s*([^;}]+)/gi)) {
    if (!/^(0|0px|1px|2px)(\s+(0|0px|1px|2px))*$/.test(v.trim())) add(`border-radius: ${v.trim()}`);
  }
  let rest = text;
  if (file.endsWith('.njk')) {
    rest = rest.split('\n').filter((l) => !(/name="theme-color"/.test(l) && onlyTokens(l))).join('\n');
    rest = rest.replace(/mermaid\.initialize\([\s\S]*?\}\s*\}\);/, (blk) => (onlyTokens(blk) ? '' : blk));
  } else {
    rest = rest.replace(TOKEN_BLOCK, '');
  }
  for (const m of rest.matchAll(COLOUR)) add(`colour literal ${m[0]}`);
  return errors;
}
