// The private view of the honeypot log. Cloudflare Access handles the login; `ctx.access`
// only exists on requests it authenticated, so without Access this Worker shows nothing.
// Keep static assets out of this Worker: Cloudflare does not pass `ctx.access` on with them.
import { dashboard, message } from "./page.js";
import { readAll } from "./queries.js";

const HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "private, no-store",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

const page = (status, html) => new Response(html, { status, headers: HEADERS });

export default {
  async fetch(request, env, ctx) {
    if (!ctx.access) return page(403, message("Closed", "This page needs Cloudflare Access. Turn it on for this Worker, then sign in."));
    if (new URL(request.url).pathname !== "/") return page(404, message("Not found", "The dashboard is at the root of this address."));
    try {
      return page(200, dashboard(await readAll(env.DB)));
    } catch (error) {
      console.error("dashboard", error);
      return page(500, message("No data", "The log could not be read. Check the database_id and that the migrations are applied; the Worker's logs have the error."));
    }
  },
};
