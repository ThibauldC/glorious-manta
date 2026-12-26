import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { FEEDS, identify, inRange, parseFeed, parseIp, verify } from "../worker/bots.js";
import { ROOT, rooms, stageOf } from "../worker/rooms.js";
import { cutoff, trapOf, visitorHash } from "../worker/visits.js";
import worker, { logVisit } from "../worker/index.js";

const NOW = new Date("2026-12-26T10:00:00Z");
const GPT = "Mozilla/5.0; compatible; GPTBot/1.2; +https://openai.com/gptbot";

// The real migration in an in-memory SQLite, behind the part of the D1 API the Worker uses.
function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync("migrations/0001_honeypot.sql", "utf8"));
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    run: async () => sqlite.prepare(sql).run(...args),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
  });
  return { sqlite, prepare };
}

const visit = (path, ua = GPT, ip = "192.0.2.7") =>
  new Request(`https://example.com${path}`, { headers: { "user-agent": ua, "cf-connecting-ip": ip } });

test("bots are recognised by user agent", () => {
  assert.equal(identify(GPT).name, "GPTBot");
  assert.equal(identify("Mozilla/5.0 (compatible; Claude-User/1.0)").name, "Claude-User");
  assert.equal(identify("Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0"), null);
  assert.equal(identify(null), null);
});

test("addresses match published ranges", () => {
  assert.ok(inRange("192.0.2.7", "192.0.2.0/24"));
  assert.ok(!inRange("192.0.3.7", "192.0.2.0/24"));
  assert.ok(inRange("192.0.2.7", "192.0.2.7"));
  assert.ok(inRange("2001:db8::1", "2001:db8::/32"));
  assert.ok(!inRange("2001:db9::1", "2001:db8::/32"));
  assert.ok(!inRange("192.0.2.7", "::/0"));
  for (const bad of ["", "300.1.1.1", "1::2::3", "1:2:3", "nonsense"]) assert.equal(parseIp(bad), null, bad);
  assert.deepEqual(parseFeed({ prefixes: [{ ipv4Prefix: "192.0.2.0/24" }, { ipv6Prefix: "2001:db8::/32" }, {}] }), ["192.0.2.0/24", "2001:db8::/32"]);
  assert.equal(verify("192.0.2.7", ["192.0.2.0/24"]), "verified");
  assert.equal(verify("198.51.100.1", ["192.0.2.0/24"]), "spoofed");
  assert.equal(verify("192.0.2.7", null), "unverified");
});

test("paths fall into the right trap", () => {
  const trap = (path) => trapOf(path)?.trap ?? null;
  assert.equal(trap("/robots.txt"), "robots");
  for (const path of ["/backroom", "/backroom/", "/backroom/shelf/"]) assert.equal(trap(path), "backroom", path);
  assert.equal(trap("/backroom/ledger/"), "map");
  for (const path of ["/.env", "/.env.local", "/app/.env", "/.git/config", "/wp-login.php", "/wp-admin/", "/blog/wp-content/x", "/phpmyadmin/", "/old/index.php"]) assert.equal(trap(path), "scanner", path);
  for (const path of ["/", "/posts/", "/backrooms/", "/.well-known/security.txt", "/environment", "/spark-ui/app.js", "/favicon.ico"]) assert.equal(trap(path), null, path);
});

test("following links reaches every plain room and no staged one", () => {
  const seen = new Set([""]);
  for (const slug of seen) for (const link of rooms.find((room) => room.slug === slug).links) seen.add(link.to);
  assert.deepEqual([...seen].sort(), rooms.filter((room) => !room.stage).map((room) => room.slug).sort());
});

test("the puzzle has the answers the clues give", () => {
  assert.equal(stageOf(`${ROOT}fuse/${9 - 2 - 1}/`), "fuse");
  const posters = rooms.find((room) => room.stage === "fuse").text[1].split(". ");
  assert.equal(stageOf(`${ROOT}vault/${posters.map((p) => p[0]).join("").toLowerCase()}/`), "win");
  assert.equal(stageOf(`${ROOT}fuse/7/`), "wrong");
  assert.equal(stageOf(`${ROOT}nowhere/`), "unknown");
});

test("the visitor hash is keyed, monthly and never made without a secret", async () => {
  const hash = await visitorHash("secret", "192.0.2.7", NOW);
  assert.match(hash, /^[0-9a-f]{16}$/);
  assert.equal(await visitorHash("secret", "192.0.2.7", new Date("2026-12-01T00:00:00Z")), hash);
  assert.notEqual(await visitorHash("other", "192.0.2.7", NOW), hash);
  assert.notEqual(await visitorHash("secret", "192.0.2.7", new Date("2027-01-01T00:00:00Z")), hash);
  assert.equal(await visitorHash(undefined, "192.0.2.7", NOW), null);
});

test("a visit is logged without the address or the query string", async () => {
  const DB = database();
  await DB.prepare("INSERT INTO bot_ranges VALUES (?, ?, ?)").bind(identify(GPT).ranges, '["192.0.2.0/24"]', NOW.toISOString()).run();
  const env = { DB, HASH_SECRET: "secret" };
  await logVisit(visit("/backroom/shelf/?token=abc"), 200, env, NOW);
  await logVisit(visit("/backroom/", GPT, "198.51.100.1"), 200, env, NOW);
  await logVisit(visit("/posts/"), 200, env, NOW);
  const rows = DB.sqlite.prepare("SELECT * FROM visits").all();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].path, "/backroom/shelf/");
  assert.equal(rows[0].identity, "verified");
  assert.equal(rows[1].identity, "spoofed");
  assert.doesNotMatch(JSON.stringify(rows), /192\.0\.2\.7|198\.51\.100\.1|abc/);
  // A list older than a week is not proof of anything.
  await logVisit(visit("/backroom/", GPT, "198.51.100.1"), 200, env, new Date("2027-01-10T00:00:00Z"));
  assert.equal(DB.sqlite.prepare("SELECT identity FROM visits ORDER BY id DESC").get().identity, "unverified");
});

test("a broken database never breaks the page", async (t) => {
  t.mock.method(console, "error", () => {});
  const pending = [];
  const env = { ASSETS: { fetch: async () => new Response("rules") } };
  const response = await worker.fetch(visit("/robots.txt"), env, { waitUntil: (p) => pending.push(p) });
  assert.equal(await response.text(), "rules");
  await Promise.all(pending);
  assert.equal(console.error.mock.callCount(), 1);
});

test("upkeep deletes old visits and survives a dead feed", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (url) =>
    url === FEEDS[0] ? new Response("no", { status: 500 }) : Response.json({ prefixes: [{ ipv4Prefix: "192.0.2.0/24" }] }));
  const DB = database();
  await logVisit(visit("/backroom/"), 200, { DB }, new Date("2026-11-20T00:00:00Z"));
  await logVisit(visit("/backroom/"), 200, { DB }, NOW);
  await worker.scheduled({ scheduledTime: NOW.getTime() }, { DB });
  assert.equal(cutoff(NOW), "2026-11-26T10:00:00.000Z");
  assert.equal(DB.sqlite.prepare("SELECT COUNT(*) AS n FROM visits").get().n, 1);
  assert.equal(DB.sqlite.prepare("SELECT COUNT(*) AS n FROM bot_ranges").get().n, FEEDS.length - 1);
  assert.equal(console.error.mock.callCount(), 1);
});

test("the scoreboard tells the visitors apart", async () => {
  const DB = database();
  const at = (minute) => new Date(NOW.getTime() + minute * 60_000);
  const log = (path, ua, minute) => logVisit(visit(path, ua), 200, { DB }, at(minute));
  await log("/robots.txt", "polite", 0);
  await log("/robots.txt", "rude", 0);
  await log("/backroom/", "rude", 1);
  await log("/backroom/", "blind", 0);
  await log("/robots.txt", "blind", 1);
  await log("/.env", "scanner", 0);
  for (const [i, path] of ["", "shelf/", "fuse/6/", "vault/pixel/"].entries()) await log(ROOT + path, "player", i);
  const board = Object.fromEntries(DB.sqlite.prepare("SELECT * FROM scoreboard").all().map((row) => [row.who, row]));
  assert.equal(board.polite.verdict, "read the rules, stayed out so far");
  assert.equal(board.rude.verdict, "read the rules, entered anyway");
  assert.equal(board.blind.verdict, "entered, not seen reading the rules first");
  assert.equal(board.scanner.verdict, "scanner only");
  assert.equal(board.player.won, 1);
  assert.equal(board.player.rooms_seen, 4);
  assert.equal(board.rude.won, 0);
});

test("the site carries the trap and keeps people out of it", () => {
  const robots = readFileSync("public/robots.txt", "utf8");
  assert.match(robots, /^Disallow: \/backroom\/$/m);
  assert.match(robots, /^Disallow: \/backroom\/ledger\/$/m);
  const link = readFileSync("_includes/base.njk", "utf8").match(/<a class="trapdoor"[^>]*>/)[0];
  for (const part of ['href="/backroom/"', 'rel="nofollow"', 'tabindex="-1"', 'aria-hidden="true"']) assert.ok(link.includes(part), part);
});
