// The doorman. Every response is the static site's own; this Worker only watches the trap
// paths and writes a line in D1. If logging fails, the visitor never notices.
import { FEEDS, identify, parseFeed, verify } from "./bots.js";
import { cutoff, trapOf, visitorHash } from "./visits.js";

const RANGES_MAX_AGE = 7 * 86_400_000;

async function publishedRanges(db, bot, now) {
  if (!bot?.ranges) return null;
  const row = await db.prepare("SELECT cidrs, updated_at FROM bot_ranges WHERE feed = ?").bind(bot.ranges).first();
  // An old list would call a real bot spoofed, so past a week it counts as no list.
  if (!row || now - new Date(row.updated_at) > RANGES_MAX_AGE) return null;
  return JSON.parse(row.cidrs);
}

export async function logVisit(request, status, env, now = new Date()) {
  const { pathname } = new URL(request.url);
  const found = trapOf(pathname);
  if (!found) return;
  const userAgent = request.headers.get("user-agent") || "";
  const ip = request.headers.get("cf-connecting-ip") || "";
  const bot = identify(userAgent);
  const identity = bot ? verify(ip, await publishedRanges(env.DB, bot, now)) : null;
  await env.DB.prepare(
    `INSERT INTO visits (at, trap, stage, method, path, status, user_agent, bot, identity, asn, network, country, visitor)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    now.toISOString(), found.trap, found.stage, request.method, pathname.slice(0, 200), status,
    userAgent.slice(0, 300), bot?.name ?? null, identity,
    request.cf?.asn ?? null, request.cf?.asOrganization ?? null, request.cf?.country ?? null,
    await visitorHash(env.HASH_SECRET, ip, now),
  ).run();
}

async function refreshRanges(db, feed, now) {
  const response = await fetch(feed, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${feed}: HTTP ${response.status}`);
  const cidrs = parseFeed(await response.json());
  if (!cidrs.length) throw new Error(`${feed}: no ranges`);
  await db.prepare("INSERT OR REPLACE INTO bot_ranges (feed, cidrs, updated_at) VALUES (?, ?, ?)")
    .bind(feed, JSON.stringify(cidrs), now.toISOString()).run();
}

export default {
  async fetch(request, env, ctx) {
    const response = await env.ASSETS.fetch(request);
    ctx.waitUntil(logVisit(request, response.status, env).catch((error) => console.error("honeypot log", error)));
    return response;
  },

  // Drops old visits and refreshes the published bot ranges. One dead feed stops nothing else.
  async scheduled(event, env) {
    const now = new Date(event.scheduledTime);
    const results = await Promise.allSettled([
      env.DB.prepare("DELETE FROM visits WHERE at < ?").bind(cutoff(now)).run(),
      ...FEEDS.map((feed) => refreshRanges(env.DB, feed, now)),
    ]);
    for (const result of results) if (result.status === "rejected") console.error("honeypot upkeep", result.reason);
  },
};
