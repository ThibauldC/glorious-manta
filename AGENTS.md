# AGENTS.md

Context for any coding agent working in this repository. Read this file first, then
`DESIGN.md` before touching anything visual.

## What this is

Thibauld Croonenborghs' personal site: technical posts on data platforms (Microsoft Fabric,
Spark, Azure, Python) and conference talks. Static Eleventy 3 site, Nunjucks templates,
markdown-it, no client-side framework. Deployed as static assets on Cloudflare
(`wrangler.jsonc` serves `_site/`).

The site is being redesigned into an **arcade** concept: monochrome, typographic, with an
arcade cabinet on the homepage. `DESIGN.md` is the source of truth for every visual
decision. The work arrives as one task (issue) at a time; each task says which earlier
task it builds on.

## Commands

```sh
npm install          # once
npm start            # dev server with live reload
npm run build        # writes _site/ (this is the factory's verify step)
npm test             # node --test
```

A change is not done until `npm test` and `npm run build` both pass. The factory runs
them in that order after `npm ci`.

## Layout

| Path | What it holds |
|---|---|
| `eleventy.config.js` | markdown setup, passthrough copy, collections, filters |
| `_data/site.json` | site title, URLs, profile links |
| `_includes/base.njk` | the HTML shell: head, header, footer, theme toggle, Mermaid loader |
| `_includes/post.njk` | post page partial |
| `index.njk`, `posts.njk`, `presentations.njk`, `tags.njk`, `biography.njk`, `404.njk` | pages |
| `content/posts/*.md` | the posts; `posts.11tydata.js` sets layout and permalinks |
| `public/js/` | small browser ES modules (Library `j`/`k` keys) |
| `public/` | copied verbatim to the site root (CSS, images, standalone visuals) |
| `sparkui/` | the Spark UI Detective game, mounted at `/spark-ui/`; has its own README |
| `_includes/visuals/`, `scripts/`, `tests/` | generated visuals: source, generator, tests |

## Conventions

- **No framework, no bundler.** Plain HTML from Nunjucks, one stylesheet, small vanilla
  ES modules only where interaction needs it. Everything must work with JavaScript off.
- **Keep every URL.** Post permalinks (`/posts/<slug>/`), `/presentations/`, `/biography/`,
  `/tags/`, `/spark-ui/` and the visuals paths must not change. Page titles may change.
- **Generated artifacts follow the Cosmos visuals pattern:** the source lives in the repo,
  a script in `scripts/` regenerates the output, the output is committed, `npm run build`
  never needs the generator, and a test in `tests/` guards the output. Read
  `scripts/render-cosmos-ru.mjs` and `tests/cosmos-db-ru.test.js` before adding another.
- **External skill paths** are configurable through an environment variable with a
  default under `~/.agents/skills/` (see `AM_CLI` in the Cosmos script).
- **Pure logic is exported and unit-tested** with `node:test` and `node:assert/strict`.
  Put testable logic in modules, not inside `eleventy.config.js` closures.
- **Dependencies** are pinned to exact versions, as in `package.json` today. Add one only
  when the task says so.
- **Accessibility is part of done:** visible focus, real `<a>`/`<button>` elements,
  keyboard paths for every interaction, `prefers-reduced-motion` respected, decorative
  SVG marked `aria-hidden="true"`.
- **Posts are Thibauld's writing.** Do not edit post prose. Front matter changes are fine
  when the task asks for them.
- Never commit `.env` or anything under `_site/`.

## Working in the factory

Tasks come from pi-factory in two phases.

- **Design (read-only).** Read this file, `DESIGN.md` and the code the task touches before
  answering. When a task needs a decision from Thibauld (a value, a look, a trade-off), put
  it under *Open questions* with a recommendation instead of deciding it silently.
- **Build.** Implement the approved design and its answers. Do not commit, push or switch
  branches; the factory does that after the checks pass.
- **Generated output is part of the change.** If you change a generator's source, run its
  `npm run visuals:*` script and include the regenerated files, as the Cosmos visuals do.
- **The `anatomy` skill** (isometric figures, used for the homepage cabinet) is loaded from
  `${ANATOMY_DIR:-~/.agents/skills/anatomy}`. Only the generator script needs it; the normal
  build and tests must not. If a task needs it and it is not installed, say so and stop.
