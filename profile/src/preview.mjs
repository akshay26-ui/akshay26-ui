import fs from "node:fs";
import path from "node:path";
import { root } from "./util.mjs";

export const writePreview = (cfg) => {
  const img = (n, w) => `<img class="d" src="./cards/${n}-dark.svg" style="width:${w}" alt="${n}"/><img class="l" src="./cards/${n}-light.svg" style="width:${w}" alt="${n}"/>`;
  const imgMob = (n, w) =>
    `<img class="d desk" src="./cards/${n}-dark.svg" style="width:${w}" alt="${n}"/><img class="l desk" src="./cards/${n}-light.svg" style="width:${w}" alt="${n}"/><img class="d mobi" src="./cards/${n}-mob-dark.svg" style="width:${w}" alt="${n}"/><img class="l mobi" src="./cards/${n}-mob-light.svg" style="width:${w}" alt="${n}"/>`;

  const pRows = [];
  for (let i = 0; i < cfg.projects.length; i += 4) {
    pRows.push(`<div class="flush">${cfg.projects.slice(i, i + 4).map((p) => imgMob(`project-${p.symbol.toLowerCase()}`, "25%")).join("")}</div>`);
  }
  const lRow = `<div class="flush">${cfg.links.map((l) => img(`links-${l.slug}`, "25%")).join("")}</div>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile Preview</title>
<style>
body{margin:0;padding:24px;font-family:monospace;background:#010409;color:#f0f6fc}
body.light{background:#f6f8fa;color:#1f2328}
.bar{display:flex;gap:8px;margin:0 auto 16px;max-width:900px}
button{padding:8px 14px;border:1px solid #30363d;border-radius:6px;background:#161b22;color:#f0f6fc;cursor:pointer}
body.light button{background:#fff;color:#1f2328;border-color:#d0d7de}
main{margin:0 auto;width:900px;display:flex;flex-direction:column;gap:14px}
main.mob{width:390px;gap:6px}
.flush{display:flex;width:100%;font-size:0;line-height:0}
.flush img{display:block;flex:0 0 auto;vertical-align:top}
img{height:auto;display:block}
body.dark .l{display:none}
body.light .d{display:none}
main:not(.mob) .mobi{display:none}
main.mob .desk{display:none}
@media(max-width:600px){body{padding:0}main{width:100%;gap:6px}main .desk{display:none}main .mobi{display:block}body.dark .l.mobi{display:none}body.light .d.mobi{display:none}}
</style></head><body class="dark">
<div class="bar"><button onclick="document.body.className='dark'">Dark</button><button onclick="document.body.className='light'">Light</button><button onclick="document.querySelector('main').className=''">900px</button><button onclick="document.querySelector('main').className='mob'">390px</button></div>
<main>
${img("header", "100%")}
${imgMob("about", "100%")}
${imgMob("stack", "100%")}
${img("project-heading", "100%")}
${pRows.join("\n")}
<div class="flush">${img("stats", "50%")}${img("languages", "50%")}</div>
${img("streak", "100%")}
${imgMob("garden", "100%")}
${lRow}
${img("footer", "100%")}
</main></body></html>`;
  fs.writeFileSync(path.join(root, "profile/preview.html"), html);
};
