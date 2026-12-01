# DESIGN.md

The visual source of truth for this site. If a template, stylesheet or generated figure
disagrees with this file, this file wins. If this file is silent, choose the quieter option.

## The idea

**A monochrome arcade.** The homepage is an upright arcade cabinet. Its screen runs an
attract mode through the posts; inserting a coin opens PLAYER SELECT. Posts are cartridges
in a library, talks are events, and the Spark UI Detective is the one title you can actually
play.

The arcade lives in **the cabinet and the vocabulary**. The rest of the site is quiet, black
and white and typographic. A reader on a post page should feel like they are reading a
well-set technical article, not playing a game.

References and what we take from each:

- **MOXIE Theatre** (moxietheatre.com): big type, monochrome, a programme structure with
  dated listings and small type labels.
- **Arrova** (arrova.eu): extreme minimalism, isometric line drawings as entry points, a
  compact metadata block per project (Status / Size / Year), an "about" written as a
  manifesto.
- **Haikoo Studio** (haikoo.org): an index grouped under visible headings, and small honest
  live elements that show personality.

## Tokens

Defined once on `:root` in `public/css/style.css`. **No hex, rgb or hsl colour values are
allowed anywhere else** in CSS or templates; use the variables. There is no accent colour.

```css
:root {
  color-scheme: light;
  --paper:   #f3f1ec;  /* page background */
  --surface: #faf9f6;  /* raised areas, code blocks in light mode use --ink */
  --ink:     #141414;  /* text, rules, the only "strong" colour */
  --ink-2:   #3a3a3a;  /* secondary text */
  --muted:   #6e6d69;  /* metadata */
  --line:    #cfccc5;  /* hairlines */
  --crt:     #151515;  /* the cabinet screen glass, same in both themes */
  --crt-ink: #ecebe6;  /* text on the screen */
  --cab-1: #faf9f6; --cab-2: #d9d6cf; --cab-3: #9c9a94; --cab-4: #3a3a3a; /* cabinet shading */
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --paper:   #121212;
  --surface: #1a1a1a;
  --ink:     #ecebe6;
  --ink-2:   #c4c3be;
  --muted:   #8f8e8a;
  --line:    #33322f;
  --cab-1: #3a3a3a; --cab-2: #2a2a2a; --cab-3: #1f1f1f; --cab-4: #0e0e0e;
}
```

Spacing uses a 4 px base: `--s1: .25rem` up to `--s8: 8rem`. Pick from the scale.

## Type

Loaded from Google Fonts with `display=swap`, each with a real fallback stack.

| Role | Family | Use |
|---|---|---|
| Display | **Big Shoulders Display** 700/800 | page titles, cartridge titles, marquee on the cabinet. Tight leading (0.9–1.0), large sizes, uppercase allowed |
| Text | **Source Serif 4** 400/600, italic | post prose, intros, Credits. 18–20 px, line-height 1.6, measure 62–70ch |
| Mono | **IBM Plex Mono** 400/500 | metadata lines, labels, nav, the CRT, code |

Hierarchy comes from size and weight, not colour. Display sizes are fluid
(`clamp()`), from about 2.5 rem on phones to 7–9 rem for the homepage marquee.

## Vocabulary

Use these words in the interface. Keep them short and literal.

| Site thing | Arcade word | Notes |
|---|---|---|
| Post | cartridge / level | in lists: the title, never the word "cartridge" |
| `categories[0]` | Genre | already in front matter |
| `difficulty` | Difficulty | `Tutorial`, `Normal`, `Hard` |
| reading time | Playtime | computed, e.g. `Playtime 6 min` |
| updated date | Patched | only when `patched` is set |
| Posts page | Library | URL stays `/posts/` |
| Talk | Event | with date and venue when known |
| Spark UI Detective | PLAYABLE | the only playable title, featured everywhere talks appear |
| Biography | Credits | URL stays `/biography/` |
| 404 | GAME OVER | "Continue?" with a link home |

The metadata line, everywhere it appears, is mono and reads:
`Genre Microsoft Fabric · Difficulty Normal · Playtime 6 min`.

## Components

**Cartridge label (box art).** An SVG generated per post: a portrait card with a thick ink
border, the post number top-left (`No. 07`), the title set in Big Shoulders Display filling
most of the face, and genre + difficulty in mono at the bottom. Two colours only (`--ink`
on `--paper`). The same art is rendered to a 1200×630 PNG for `og:image`.

**Library grid.** Cartridges in a grid with generous gutters, newest first. Hover and focus
invert the label (ink background, paper text). No lift, no shadow, no scale.

**Index lists.** Grouped under large headings (by genre, or by type for talks), each entry a
single line: title, then the metadata line. Haikoo's index is the model.

**Cabinet.** An isometric upright arcade cabinet built with the `anatomy` skill, shaded only
with `--cab-1` to `--cab-4`, screen glass `--crt`, screen text `--crt-ink`. No framed card,
no title, no hint, no readout around it. The only glow on the whole site is a faint
`text-shadow` on CRT text.

## Motion

Exactly three moving things:

1. the attract-mode screen cycle on the cabinet,
2. the coin drop when the visitor inserts a coin,
3. the hover/focus invert on cartridges (instant or ≤120 ms, no easing flourish).

Under `prefers-reduced-motion: reduce` the cabinet is still, the attract mode shows its
first screen only, and the coin goes straight to PLAYER SELECT.

## Banned

These are the patterns that made the old site read as AI-generated. A test enforces the
mechanical ones (`tests/design.test.js`).

- The fonts **DM Sans, DM Mono, Instrument Serif, Inter, Space Grotesk**.
- Any accent colour, per-tag colours, coloured pills or badges.
- `box-shadow` (except `none`), gradients, `backdrop-filter`, glassmorphism.
- `border-radius` above 2 px (the theme toggle may be square).
- Eyebrow labels above headings, status dots, "live" badges.
- Numbered section labels ("01", "02 / SPEAKING").
- Decorative stat cards or bar charts that only restate counts.
- A hero with a primary and a secondary button side by side.
- Arrow glyphs (→ ↗) appended to links as decoration. A link is underlined; that is enough.
- Fade-up or slide-in on scroll. Scroll-triggered animation of any kind.
- Emoji or icon-font icons.
- Pixel fonts, scanlines, neon or CRT effects **outside** the cabinet screen.
- Taglines like "Field notes" or "Notes from a data geek".

## Accessibility

- Contrast AA at minimum: `--muted` on `--paper` is the lowest pair allowed for text.
- Focus is a 2 px solid `--ink` outline with 3 px offset, never removed.
- Everything the cabinet offers is also a plain list of links on the page.
- With JavaScript off, every page is complete and navigable.
