import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, save } from "./util.mjs";

export const renderProjectHeading = async (mode, cfg) => {
  const pal = palette[mode];
  const count = cfg.projects.length;
  const sub = `${count} builds`;
  const fcss = await fontCss(`projects${sub}`, [400, 700]);
  save(
    `project-heading-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} 94" width="${dims.full}" height="94" role="img" aria-label="Projects — ${sub}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.heading}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="92" rx="${dims.cardRadius}"/>
${chrome(pal, "projects", sub, 44, 36, 260)}
</svg>`
  );
};

export const renderProject = async (mode, p, i) => {
  const pal = palette[mode];
  const vbW = dims.quarter;
  const cw = (dims.full - dims.gutter * 3) / 4;
  const col = i % 4;
  const cx = (col * dims.gutter) / 4;
  const mid = cx + cw / 2;
  const h = 382;
  const num = String(i + 1).padStart(2, "0");
  const tag = (p.tag || "").slice(0, 8);
  const tools = (p.tools || []).slice(0, 2);
  const fcss = await fontCss(`${num}${tag}${p.symbol}${p.name}${tools.join("")}`, [400, 700]);
  const bd = p.award ? pal.award : pal.border;
  const sw = p.award ? 3 : 2;
  const delay = (i * 0.06).toFixed(2);
  const toolSvg = tools
    .map((t, k) => `<text class="tl" x="${mid}" y="${312 + k * 36}" text-anchor="middle">${esc(t)}</text>`)
    .join("");

  save(
    `project-${p.symbol.toLowerCase()}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${h}" width="${vbW}" height="${h}" role="img" aria-label="${num} ${esc(p.name)} — ${esc(tag)} (${esc(tools.join(", "))})">
<style>${fcss}
.card{fill:${pal.card};stroke:${bd};stroke-width:${sw}}
.no{font:700 ${type.caption}px JM,monospace;fill:${pal.muted}}
.tg{font:700 ${type.caption}px JM,monospace;fill:${pal.muted}}
.sy{font:700 128px JM,monospace;fill:${pal.greens[3]}}
.nm{font:700 ${type.floor}px JM,monospace;fill:${pal.text}}
.tl{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.wr{animation:pt .5s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(10px) scale(.95)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(prefers-reduced-motion:reduce){.wr{animation:none!important}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
<text class="no" x="${cx + 20}" y="46">${num}</text>
<text class="tg" x="${cx + cw - 20}" y="46" text-anchor="end">${esc(tag)}</text>
<text class="sy" x="${mid}" y="182" text-anchor="middle">${esc(p.symbol)}</text>
<text class="nm" x="${mid}" y="252" text-anchor="middle">${esc(p.name)}</text>
<line x1="${cx + 22}" y1="276" x2="${cx + cw - 22}" y2="276" stroke="${pal.tileBorder}" stroke-width="1.5"/>
${toolSvg}
</g>
</svg>`
  );
};
