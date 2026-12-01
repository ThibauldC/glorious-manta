// Regenerates _includes/cabinet/cabinet.svg and cabinet.json from scripts/cabinet/figure.mjs.
//   npm run visuals:cabinet               write the figure
//   npm run visuals:cabinet -- --audit    also run the skill's geometry audit
//   npm run visuals:cabinet -- --verify   also run the skill's line check and write docs/cabinet/*.png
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
const [k, G, A] = await Promise.all([load("iso-kit.mjs"), load("lathe.mjs"), load("audit.mjs")]);
const { buildFigure, W } = await import("./cabinet/figure.mjs");

const { body, json, R, P, items } = buildFigure({ k, G, A });

// One marked block maps the kit's variables onto the site tokens; nothing else names a colour.
const STYLE = `
/* map:start */
.cabinet{--anatomy-paper:var(--cab-1);--anatomy-face:var(--cab-1);--anatomy-top:var(--cab-1);--anatomy-lit-top:var(--cab-1);--anatomy-lit-shade:var(--cab-2);--anatomy-shade-0:var(--cab-3);--anatomy-shade-1:var(--cab-3);--anatomy-shade-2:var(--cab-2);--anatomy-shade-3:var(--cab-2);--anatomy-hi:var(--cab-4);--anatomy-mid:var(--cab-4);--anatomy-lo:var(--cab-3);--anatomy-faint:var(--cab-3);--anatomy-lit:var(--cab-4);--anatomy-dot:var(--cab-4);--anatomy-glass:var(--crt);--anatomy-glare:var(--crt-ink);--anatomy-weight:.6px}
/* map:end */
.cabinet path,.cabinet circle{vector-effect:non-scaling-stroke}
.cabinet .iso-fill{fill:var(--anatomy-paper);stroke:none}
.cabinet .iso-solid[data-lit]>.iso-fill{fill:var(--anatomy-face)}
.cabinet .iso-shade,.cabinet .iso-top{stroke:none}
.cabinet .iso-shade[data-shade="0"]{fill:var(--anatomy-shade-0)}
.cabinet .iso-shade[data-shade="1"]{fill:var(--anatomy-shade-1)}
.cabinet .iso-shade[data-shade="2"]{fill:var(--anatomy-shade-2)}
.cabinet .iso-shade[data-shade="3"]{fill:var(--anatomy-shade-3)}
.cabinet .iso-top{fill:var(--anatomy-top)}
.cabinet .iso-solid[data-lit]>.iso-top{fill:var(--anatomy-lit-top)}
.cabinet .iso-solid[data-lit]>.iso-shade{fill:var(--anatomy-lit-shade)}
.cabinet .iso-solid[data-seamless]>.iso-shade,.cabinet .iso-solid[data-seamless]>.iso-top{stroke-width:.4;stroke-linejoin:round}
.cabinet .iso-solid[data-seamless]>.iso-shade[data-shade="0"]{stroke:var(--anatomy-shade-0)}
.cabinet .iso-solid[data-seamless]>.iso-shade[data-shade="1"]{stroke:var(--anatomy-shade-1)}
.cabinet .iso-solid[data-seamless]>.iso-shade[data-shade="2"]{stroke:var(--anatomy-shade-2)}
.cabinet .iso-solid[data-seamless]>.iso-shade[data-shade="3"]{stroke:var(--anatomy-shade-3)}
.cabinet .iso-solid[data-seamless]>.iso-top{stroke:var(--anatomy-top)}
.cabinet .iso-line{fill:none;stroke:var(--anatomy-lo);stroke-width:var(--anatomy-weight);stroke-linecap:round;stroke-linejoin:round}
.cabinet .iso-line[data-tone="hi"]{stroke:var(--anatomy-hi)}
.cabinet .iso-line[data-tone="mid"]{stroke:var(--anatomy-mid)}
.cabinet .iso-line[data-tone="lo"]{stroke:var(--anatomy-lo)}
.cabinet .iso-line[data-tone="faint"]{stroke:var(--anatomy-faint)}
.cabinet .iso-dots circle{fill:var(--anatomy-dot);stroke:none;opacity:.32}
.cabinet .iso-dots[data-tone="hi"] circle{opacity:.85}
.cabinet .iso-dots[data-tone="mid"] circle{opacity:.45}
.cabinet .iso-dots[data-tone="lo"] circle{opacity:.22}
.cabinet .cab-glass{fill:var(--anatomy-glass);stroke:none}
.cabinet .cab-bezel{fill:var(--anatomy-shade-1);fill-rule:evenodd;stroke:none}
.cabinet .cab-glare{fill:var(--anatomy-glare);opacity:.045;stroke:none}
.cabinet .cab-slot{fill:var(--anatomy-shade-0);stroke:var(--anatomy-lo);stroke-width:.5px}
`.trim();

const H = Number(json.viewBox.split(" ")[3]);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="cabinet" viewBox="${json.viewBox}" aria-hidden="true" focusable="false"><style>${STYLE}</style>${body}</svg>\n`;

const out = join(root, "_includes/cabinet");
await mkdir(out, { recursive: true });
await writeFile(join(out, "cabinet.svg"), svg);
await writeFile(join(out, "cabinet.json"), JSON.stringify(json, null, 2) + "\n");
console.log(`wrote _includes/cabinet/cabinet.svg (${(svg.length / 1024).toFixed(0)} KB, ${items} parts, ${W}x${H}) and cabinet.json`);

if (process.argv.includes("--audit")) A.auditOrExit(R, P, {});

if (process.argv.includes("--verify")) {
  // Page tokens copied from DESIGN.md, so the captures show the figure as the site will.
  const design = await readFile(join(root, "DESIGN.md"), "utf8");
  const tokens = design.match(/```css\n([\s\S]*?)```/)[1];
  const dir = await mkdtemp(join(tmpdir(), "cabinet-verify-"));
  const docs = join(root, "docs/cabinet");
  await mkdir(docs, { recursive: true });
  try {
    const run = (script, args) => {
      const r = spawnSync(process.execPath, [join(skill, "scripts", script), ...args], { stdio: "inherit" });
      if (r.status !== 0) throw new Error(`${script} failed`);
    };
    for (const theme of ["light", "dark"]) {
      for (const width of [280, 900]) {
        const page = join(dir, `${theme}-${width}.html`);
        await writeFile(page, `<!doctype html><html data-theme="${theme}"><meta charset="utf-8"><style>${tokens}
body{margin:0;background:var(--paper);padding:24px;width:${width}px}svg{display:block;width:${width}px;height:auto}</style>
<body><div id="fig">${svg}</div>`);
        run("capture.mjs", [page, "--select", "#fig", "--width", String(width + 80), "--height", "1400", "--scale", "2", "--wait", "300", "--out", join(docs, `cabinet-${theme}-${width}.png`)]);
      }
    }
    run("lines.mjs", [join(dir, "light-900.html"), "--select", "#fig", "--out", join(docs, "lines-light-900.png")]);
    run("lines.mjs", [join(dir, "dark-900.html"), "--select", "#fig", "--out", join(docs, "lines-dark-900.png")]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
