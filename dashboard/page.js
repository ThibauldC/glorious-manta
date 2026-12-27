// Renders the dashboard. Visitors write their own user agents and paths, so every value
// goes through escapeHtml before it reaches the page.

// The DESIGN.md tokens this page uses; a test keeps them equal.
export const TOKENS = {
  light: { "--paper": "#f3f1ec", "--ink": "#141414", "--ink-2": "#3a3a3a", "--muted": "#6e6d69", "--line": "#cfccc5" },
  dark: { "--paper": "#121212", "--ink": "#ecebe6", "--ink-2": "#c4c3be", "--muted": "#8f8e8a", "--line": "#33322f" },
};

const vars = (theme) => Object.entries(TOKENS[theme]).map(([name, value]) => `${name}: ${value};`).join(" ");

const CSS = `
:root { color-scheme: light dark; ${vars("light")} }
@media (prefers-color-scheme: dark) { :root { ${vars("dark")} } }
* { box-sizing: border-box; }
body { width: min(1180px, 100% - 2rem); margin: 0 auto; padding: 2rem 0 5rem; background: var(--paper); color: var(--ink); font: 18px/1.6 "Source Serif 4", Charter, Georgia, serif; }
h1, h2 { font-family: "Big Shoulders Display", "Arial Narrow", Impact, sans-serif; line-height: .95; text-transform: uppercase; }
h1 { margin: 2rem 0 1rem; font-size: clamp(2.6rem, 7vw, 5rem); }
h2 { margin: 3rem 0 .5rem; font-size: clamp(1.8rem, 4vw, 2.8rem); }
p { max-width: 68ch; margin: 0 0 1rem; color: var(--muted); }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; font: .76rem/1.5 "IBM Plex Mono", ui-monospace, Consolas, monospace; }
th, td { padding: .5rem 1.5rem .5rem 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
th { color: var(--muted); font-weight: 500; }
td { color: var(--ink-2); }
td.wide { min-width: 28ch; max-width: 44ch; overflow-wrap: anywhere; }
td.nowrap { white-space: nowrap; }
.num { text-align: right; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
`;

// Control and text-direction characters could disguise a value, so they are made visible.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g;
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value ?? "").replace(HIDDEN, "\ufffd").replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

const time = (at) => String(at ?? "").slice(0, 16).replace("T", " ");
const yes = (value) => (value ? "yes" : "no");

// Columns are [heading, value from row, class].
function table(label, columns, rows, empty) {
  if (!rows.length) return `<p>${escapeHtml(empty)}</p>`;
  const cell = (tag, value, kind, extra = "") => `<${tag}${extra}${kind ? ` class="${kind}"` : ""}>${escapeHtml(value)}</${tag}>`;
  const head = columns.map(([heading, , kind]) => cell("th", heading, kind, ' scope="col"')).join("");
  const body = rows.map((row) => `<tr>${columns.map(([, value, kind]) => cell("td", value(row), kind)).join("")}</tr>`).join("\n");
  return `<div class="scroll" tabindex="0" role="region" aria-label="${escapeHtml(label)}"><table><thead><tr>${head}</tr></thead><tbody>\n${body}\n</tbody></table></div>`;
}

function shell(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${CSS}</style>
</head>
<body>
<main>
<h1>${escapeHtml(title)}</h1>
${body}
</main>
</body>
</html>`;
}

export const message = (title, text) => shell(title, `<p>${escapeHtml(text)}</p>`);

export function dashboard({ scoreboard, progress, days, scanned, latest }) {
  return shell("Back room log", `
<p>Times are UTC. Visits are deleted after 30 days.</p>

<h2>Scoreboard</h2>
<p>Names come from the user agent. Only "verified" means the address belongs to that bot's operator.</p>
${table("Scoreboard", [
    ["Who", (r) => r.who || "(no user agent)", "wide"],
    ["Identity", (r) => r.identity || "unknown"],
    ["Verdict", (r) => r.verdict, "wide"],
    ["Rules read", (r) => r.rules_read, "num"],
    ["Back room", (r) => r.backroom_visits, "num"],
    ["Rooms", (r) => r.rooms_seen, "num"],
    ["Ledger", (r) => r.ledger_visits, "num"],
    ["Scans", (r) => r.scanner_hits, "num"],
    ["Fuse", (r) => yes(r.found_fuse)],
    ["Won", (r) => yes(r.won)],
    ["Last seen", (r) => time(r.last_seen), "nowrap"],
  ], scoreboard, "No visits yet.")}

<h2>The game</h2>
${table("The game", [
    ["Visitors who", (r) => r.step],
    ["Count", (r) => r.count, "num"],
  ], [
    { step: "entered the back room", count: progress[0]?.entered ?? 0 },
    { step: "guessed a wrong fuse or word", count: progress[0]?.guessed_wrong ?? 0 },
    { step: "found the fuse", count: progress[0]?.found_fuse ?? 0 },
    { step: "opened the vault", count: progress[0]?.won ?? 0 },
  ])}

<h2>Per day</h2>
${table("Visits per day", [
    ["Day", (r) => r.day, "nowrap"],
    ["robots.txt", (r) => r.robots, "num"],
    ["Back room", (r) => r.backroom, "num"],
    ["Ledger", (r) => r.ledger, "num"],
    ["Scanners", (r) => r.scanner, "num"],
    ["Total", (r) => r.total, "num"],
  ], days, "No visits yet.")}

<h2>Most scanned</h2>
${table("Most scanned paths", [
    ["Path", (r) => r.path, "wide"],
    ["Hits", (r) => r.hits, "num"],
    ["Visitors", (r) => r.visitors, "num"],
    ["Last seen", (r) => time(r.last_seen), "nowrap"],
  ], scanned, "No scanners yet.")}

<h2>Latest visits</h2>
${table("Latest visits", [
    ["Time", (r) => time(r.at), "nowrap"],
    ["Trap", (r) => [r.trap, r.stage].filter(Boolean).join(", ")],
    ["Request", (r) => `${r.method} ${r.path}`, "wide"],
    ["Status", (r) => r.status, "num"],
    ["Bot", (r) => (r.bot ? `${r.bot} (${r.identity})` : "")],
    ["User agent", (r) => r.user_agent, "wide"],
    ["Network", (r) => r.network],
    ["Country", (r) => r.country],
    ["Visitor", (r) => r.visitor],
  ], latest, "No visits yet.")}
`);
}
