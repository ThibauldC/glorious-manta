import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import dashboardWorker from "../dashboard/index.js";
import { TOKENS, escapeHtml } from "../dashboard/page.js";
import { logVisit } from "../worker/index.js";
import { tokenBlocks } from "../scripts/design-lint.js";
import { database } from "./helpers/d1.js";

const SIGNED_IN = { access: { aud: "test" } };
const open = (env, ctx = SIGNED_IN, path = "/") => dashboardWorker.fetch(new Request(`https://example.com${path}`), env, ctx);
const log = (DB, path, ua) =>
  logVisit(new Request(`https://example.com${path}`, { headers: { "user-agent": ua, "cf-connecting-ip": "192.0.2.7" } }), 200, { DB, HASH_SECRET: "s" });

test("without Cloudflare Access nothing is read or shown", async () => {
  const DB = { batch: () => assert.fail("read the log"), prepare: () => assert.fail("read the log") };
  for (const path of ["/", "/anything"]) assert.equal((await open({ DB }, {}, path)).status, 403);
  // A header is not a login: anyone can send one.
  const forged = new Request("https://example.com/", { headers: { "cf-access-jwt-assertion": "x", "cf-access-authenticated-user-email": "me@example.com" } });
  assert.equal((await dashboardWorker.fetch(forged, { DB }, {})).status, 403);
});

test("the dashboard shows the log", async () => {
  const DB = database();
  await log(DB, "/robots.txt", "GPTBot/1.2");
  for (const path of ["/backroom/", "/backroom/fuse/7/", "/backroom/fuse/6/", "/backroom/vault/pixel/"]) await log(DB, path, "GPTBot/1.2");
  await log(DB, "/wp-login.php", "sqlmap");
  const response = await open({ DB });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.match(response.headers.get("content-security-policy"), /default-src 'none'/);
  assert.match(html, /read the rules, entered anyway|entered, not seen/);
  for (const step of ["entered the back room", "guessed a wrong fuse or word", "found the fuse", "opened the vault"]) {
    assert.ok(html.includes(`<td>${step}</td><td class="num">1</td>`), step);
  }
  assert.ok(html.includes('<td class="wide">/wp-login.php</td>'));
  assert.ok(!html.includes("192.0.2.7"));
});

test("an empty log still renders", async () => {
  const response = await open({ DB: database() });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /No visits yet\./);
});

test("visitors cannot put markup on the page", async () => {
  const DB = database();
  await log(DB, "/<script>x</script>/.env", `"><img src=x onerror=alert(1)>`);
  const html = await (await open({ DB })).text();
  assert.doesNotMatch(html, /<img|<script/i);
  assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.equal(escapeHtml("a\u202eb'&"), "a\ufffdb&#39;&amp;");
  assert.equal(escapeHtml(null), "");
});

test("a failing database gives a plain error, other paths a 404", async (t) => {
  t.mock.method(console, "error", () => {});
  const broken = await open({ DB: { prepare() { throw new Error("secret detail"); } } });
  assert.equal(broken.status, 500);
  assert.doesNotMatch(await broken.text(), /secret detail/);
  assert.equal((await open({}, SIGNED_IN, "/other")).status, 404);
});

test("the dashboard uses the DESIGN.md tokens", () => {
  const spec = tokenBlocks(readFileSync("DESIGN.md", "utf8").match(/```css\n([\s\S]*?)```/)[1]);
  for (const theme of ["light", "dark"]) for (const [name, value] of Object.entries(TOKENS[theme])) assert.equal(value, spec[theme][name], `${theme} ${name}`);
});
