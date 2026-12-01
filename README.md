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
