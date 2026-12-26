# Glorious Manta

A lightweight static blog built from Markdown with [Eleventy](https://www.11ty.dev/). No client-side framework.

## Write

Add posts to `content/posts`:

````md
---
title: A useful title
date: 2026-02-20 19:00:00
categories: [Microsoft Fabric, Spark]
tags: [fabric, spark]
difficulty: Normal
patched: 2026-03-01
---

Markdown, <mark>inline HTML</mark>, and Mermaid all work.

```mermaid
graph LR
  Notes --> Build --> Static_site
```
````

- `difficulty` is required: `Tutorial`, `Normal` or `Hard`. The build fails without it.
- `patched` is optional: a date like `date`, shown when a post was updated.
- The genre is the first category (`categories[0]`).
- Post numbers count from the oldest post by `date`. Never backdate a post, or newer numbers shift.

## Run locally

```sh
npm install
npm start
```

`npm run build` writes the static site to `_site`.

## The back room (bot honeypot)

A small Worker (`worker/`) watches a few paths that people have no reason to visit and writes
each hit to a Cloudflare D1 database. Every response is still the static site's own.

| Trap | Path | What a hit suggests |
|---|---|---|
| `robots` | `/robots.txt` | the visitor fetched the rules |
| `backroom` | `/backroom/*` | it followed the hidden link, or was told about it, despite the rules |
| `map` | `/backroom/ledger/` | it used `robots.txt` as a map; nothing links there |
| `scanner` | `/.env`, `/wp-login.php`, ... | a vulnerability scanner |

`/backroom/` is also a game. Following links only reaches the plain rooms; the `fuse` and `win`
stages need the clues to be read and an address to be worked out. Rooms are in `worker/rooms.js`.

Known bots are checked against the IP ranges their operators publish: `verified`, `spoofed`,
or `unverified` when there is no recent list. IP addresses are never stored, only a keyed hash
that changes monthly. Rows are deleted after 30 days.

Set up once, before the first deploy:

```sh
npx wrangler@4.177.0 d1 create glorious-manta-honeypot   # put the database_id in wrangler.jsonc
npx wrangler@4.177.0 d1 migrations apply glorious-manta-honeypot --remote
openssl rand -hex 32 | npx wrangler@4.177.0 secret put HASH_SECRET
```

Read the results with `npm run honeypot:report`.
