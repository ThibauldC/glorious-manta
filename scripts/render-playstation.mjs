// Regenerates _includes/playstation/playstation.svg and playstation.json from scripts/playstation/figure.mjs.
//   npm run visuals:playstation               write the figure
//   npm run visuals:playstation -- --audit    also run the skill's geometry audit
//   npm run visuals:playstation -- --verify   also run the skill's line check and write docs/playstation/*.png
// Needs the `anatomy` skill: ${ANATOMY_DIR:-~/.agents/skills/anatomy}. Builds and tests do not.
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const skill = process.env.ANATOMY_DIR || join(homedir(), ".agents/skills/anatomy");
if (!existsSync(join(skill, "kit/iso-kit.mjs"))) {
  console.error(`The anatomy skill is not installed at ${skill}.\nInstall it, or set ANATOMY_DIR (the repo vendors one: ANATOMY_DIR=.agents/skills/anatomy).`);
  process.exit(1);
}
const load = (f) => import(pathToFileURL(join(skill, "kit", f)).href);
const [k, G, A, T] = await Promise.all([load("iso-kit.mjs"), load("lathe.mjs"), load("audit.mjs"), load("tube.mjs")]);
const { buildFigure, W } = await import("./playstation/figure.mjs");

const { body, json, R, P, H, items } = buildFigure({ k, G, A, T });

// One marked block maps the kit's variables onto the site tokens; nothing else names a colour.
const STYLE = `
/* map:start */
.playstation{--anatomy-paper:var(--cab-1);--anatomy-face:var(--cab-1);--anatomy-top:var(--cab-1);--anatomy-lit-top:var(--cab-1);--anatomy-lit-shade:var(--cab-2);--anatomy-shade-0:var(--cab-3);--anatomy-shade-1:var(--cab-3);--anatomy-shade-2:var(--cab-2);--anatomy-shade-3:var(--cab-2);--anatomy-hi:var(--cab-4);--anatomy-mid:var(--cab-4);--anatomy-lo:var(--cab-3);--anatomy-faint:var(--cab-3);--anatomy-lit:var(--cab-4);--anatomy-dot:var(--cab-4);--anatomy-glass:var(--crt);--anatomy-glare:var(--crt-ink);--anatomy-weight:.6px}
/* map:end */
.playstation path,.playstation circle,.playstation ellipse{vector-effect:non-scaling-stroke}
.playstation .iso-fill{fill:var(--anatomy-paper);stroke:none}
.playstation .iso-solid[data-lit]>.iso-fill{fill:var(--anatomy-face)}
.playstation .iso-shade,.playstation .iso-top{stroke:none}
.playstation .iso-shade[data-shade="0"]{fill:var(--anatomy-shade-0)}
.playstation .iso-shade[data-shade="1"]{fill:var(--anatomy-shade-1)}
.playstation .iso-shade[data-shade="2"]{fill:var(--anatomy-shade-2)}
.playstation .iso-shade[data-shade="3"]{fill:var(--anatomy-shade-3)}
.playstation .iso-top{fill:var(--anatomy-top)}
.playstation .iso-solid[data-lit]>.iso-top{fill:var(--anatomy-lit-top)}
.playstation .iso-solid[data-lit]>.iso-shade{fill:var(--anatomy-lit-shade)}
.playstation .iso-solid[data-lit]>.iso-edge{stroke:var(--anatomy-lit)}
.playstation .iso-line{fill:none;stroke:var(--anatomy-lo);stroke-width:var(--anatomy-weight);stroke-linecap:round;stroke-linejoin:round}
.playstation .iso-line[data-tone="hi"]{stroke:var(--anatomy-hi)}
.playstation .iso-line[data-tone="mid"]{stroke:var(--anatomy-mid)}
.playstation .iso-line[data-tone="lo"]{stroke:var(--anatomy-lo)}
.playstation .iso-line[data-tone="faint"]{stroke:var(--anatomy-faint)}
.playstation .iso-dots circle{fill:var(--anatomy-dot);stroke:none;opacity:.32}
.playstation .iso-dots[data-tone="hi"] circle{opacity:.85}
.playstation .iso-dots[data-tone="mid"] circle{opacity:.45}
.playstation .iso-dots[data-tone="lo"] circle{opacity:.22}
.playstation .iso-face-text{fill:var(--anatomy-lo);font-family:var(--mono,monospace);letter-spacing:.08em}
.playstation .tb-body{fill:var(--anatomy-shade-2);stroke:none}
.playstation .tb-shine{fill:var(--anatomy-top);stroke:none}
.playstation .tb-shade{fill:var(--anatomy-shade-0);stroke:none}
.playstation .ps-bezel{fill:var(--anatomy-shade-1);stroke:none}
.playstation .ps-glass{fill:var(--anatomy-glass);stroke:none}
.playstation .ps-glare{fill:var(--anatomy-glare);opacity:.06;stroke:none}
.playstation .ps-led{fill:var(--anatomy-paper);stroke:var(--anatomy-lo);stroke-width:.5px}
`.trim();

const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="playstation" viewBox="${json.viewBox}" aria-hidden="true" focusable="false"><style>${STYLE}</style>${body}</svg>\n`;

const out = join(root, "_includes/playstation");
await mkdir(out, { recursive: true });
await writeFile(join(out, "playstation.svg"), svg);
await writeFile(join(out, "playstation.json"), JSON.stringify(json, null, 2) + "\n");
console.log(`wrote _includes/playstation/playstation.svg (${(svg.length / 1024).toFixed(0)} KB, ${items} parts, ${W}x${H}) and playstation.json`);

if (process.argv.includes("--audit")) A.auditOrExit(R, P, {});

if (process.argv.includes("--verify")) {
  // Page tokens copied from DESIGN.md, so the captures show the figure as the site will.
  const design = await readFile(join(root, "DESIGN.md"), "utf8");
  const tokens = design.match(/```css\n([\s\S]*?)```/)[1];
  const dir = await mkdtemp(join(tmpdir(), "playstation-verify-"));
  const docs = join(root, "docs/playstation");
  await mkdir(docs, { recursive: true });
  try {
    const run = (script, args) => {
      const r = spawnSync(process.execPath, [join(skill, "scripts", script), ...args], { stdio: "inherit" });
      if (r.status !== 0) throw new Error(`${script} failed`);
    };
    for (const theme of ["light", "dark"]) {
      for (const width of [340, 900]) {
        const page = join(dir, `${theme}-${width}.html`);
        await writeFile(page, `<!doctype html><html data-theme="${theme}"><meta charset="utf-8"><style>${tokens}
body{margin:0;background:var(--paper);padding:24px;width:${width}px}svg{display:block;width:${width}px;height:auto}</style>
<body><div id="fig">${svg}</div>`);
        run("capture.mjs", [page, "--select", "#fig", "--width", String(width + 80), "--height", "1200", "--scale", "2", "--wait", "300", "--out", join(docs, `playstation-${theme}-${width}.png`)]);
      }
    }
    run("lines.mjs", [join(dir, "light-900.html"), "--select", "#fig", "--out", join(docs, "lines-light-900.png")]);
    run("lines.mjs", [join(dir, "dark-900.html"), "--select", "#fig", "--out", join(docs, "lines-dark-900.png")]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
