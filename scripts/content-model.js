// Arcade content model: pure functions, no Eleventy imports. Used by eleventy.config.js and tests.
export const DIFFICULTIES = ["Tutorial", "Normal", "Hard"];
const WORDS_PER_MINUTE = 230;

// File slug without its YYYY-MM-DD- prefix; drives permalinks and OG image names.
export const postSlug = (fileSlug) => fileSlug.replace(/^\d{4}-\d{2}-\d{2}-/, "");

export function playtime(source) {
  const text = String(source)
    .replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/, "")
    .replace(/^ {0,3}(```|~~~)[^\n]*\n[\s\S]*?(^ {0,3}\1[ \t]*$|(?![\s\S]))/gm, "")
    .replace(/<[^>]*>/g, " ");
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export function genre(data) {
  return data?.categories?.[0] ?? null;
}

export function difficulty(data, file) {
  const value = data?.difficulty;
  if (DIFFICULTIES.includes(value)) return value;
  throw new Error(
    `${file}: difficulty must be one of ${DIFFICULTIES.join(", ")} (got ${value == null ? "nothing" : `"${value}"`})`,
  );
}

// Oldest post is 1, so adding newer posts never shifts existing numbers.
export function numberPosts(posts) {
  const sorted = [...posts].sort(
    (a, b) => new Date(a.date) - new Date(b.date) || (a.inputPath < b.inputPath ? -1 : a.inputPath > b.inputPath ? 1 : 0),
  );
  return new Map(sorted.map((post, i) => [post.inputPath, i + 1]));
}

export function formatNumber(n) {
  return `No. ${String(n).padStart(2, "0")}`;
}

export function cartridge({ url, data, inputPath, source }, number) {
  let patched = null;
  if (data.patched != null) {
    patched = new Date(data.patched);
    if (Number.isNaN(patched.getTime())) {
      throw new Error(`${inputPath}: patched must be a valid date (got "${data.patched}")`);
    }
  }
  return {
    url,
    title: data.title,
    genre: genre(data),
    difficulty: difficulty(data, inputPath),
    playtime: playtime(source),
    number,
    date: data.date,
    patched,
    tags: data.tags ?? [],
  };
}

// "Genre X · Difficulty Y · Playtime N min · Patched D"; missing parts are skipped.
export function metaLine(c) {
  const fmt = (d) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d));
  return [
    c.genre && `Genre ${c.genre}`,
    c.difficulty && `Difficulty ${c.difficulty}`,
    c.playtime != null && `Playtime ${c.playtime} min`,
    c.patched && `Patched ${fmt(c.patched)}`,
  ].filter(Boolean).join(" · ");
}

// Sorted unique non-empty values of a key, for the Library filters.
export const facets = (items, key) => [...new Set(items.map((i) => i[key]).filter(Boolean))].sort();
