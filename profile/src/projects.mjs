import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, save } from "./util.mjs";

const pxCluster = (pal, x, y, seed = 0) => {
  const on = seed % 2 === 0
    ? [[0, 0], [1, 0], [2, 0], [1, 1], [2, 1], [2, 2]]
    : [[1, 0], [2, 0], [0, 1], [2, 1], [1, 2], [2, 2]];
  return `<g opacity="0.16">${on.map(([c, r]) =>
    `<rect x="${x + c * 9}" y="${y + r * 9}" width="7" height="7" rx="1.5" fill="${pal.greens[3]}"/>`
  ).join("")}</g>`;
};

export const renderProjectHeading = async (mode, cfg) => {
  const pal = palette[mode];
  const count = cfg.projects.length;
  const sub = `ls ~/projects | head -n ${count}`;
  const fcss = await fontCss(`projects${sub}`, [400, 700]);
  save(
    `project-heading-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} 60" width="${dims.full}" height="60" role="img" aria-label="Projects — ${sub}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="58" rx="${dims.cardRadius}"/>
${chrome(pal, "projects", sub, 30, 21, 198)}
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
  const h = 224;
  const num = String(i + 1).padStart(2, "0");
  const topRight = (p.tag || "").slice(0, 8);
  const tools = (p.tools || []).slice(0, 2).join(" · ");
  const fcss = await fontCss(`${num}${topRight}${p.symbol}${p.name}${tools}`, [400, 500, 700]);
  const delay = (i * 0.055).toFixed(2);
  const trEl = `<text class="tg" x="${cx + cw - 20}" y="34" text-anchor="end">${esc(topRight)}</text>`;
  const beamEl = p.award
    ? `<rect class="bm" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}" pathLength="100"/>`
    : "";

  save(
    `project-${p.symbol.toLowerCase()}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${h}" width="${vbW}" height="${h}" role="img" aria-label="${num} ${esc(p.name)} — ${esc(topRight)} (${esc(tools)})">
<style>${fcss}
.card{fill:${pal.card};stroke:${p.award ? pal.award : pal.border};stroke-width:${p.award ? 1.5 : 1.75};stroke-opacity:${p.award ? ".5" : "1"}}
.bm{fill:none;stroke:${pal.award};stroke-width:2.5;stroke-linecap:round;stroke-dasharray:16 84;animation:bm 5.5s linear infinite}
.no{font:500 16px JM,monospace;fill:${pal.muted}}
.tg{font:500 16px JM,monospace;fill:${pal.muted}}
.sy{font:500 54px JM,monospace;fill:${pal.greens[3]}}
.nm{font:700 22px JM,monospace;fill:${pal.text}}
.tl{font:400 15.5px JM,monospace;fill:${pal.muted}}
.wr{animation:pt .48s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes bm{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){.wr,.bm{animation:none!important}.bm{stroke-dashoffset:12}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
${beamEl}
${pxCluster(pal, cx + cw - 42, h - 40, i)}
<text class="no" x="${cx + 22}" y="34">${num}</text>
${trEl}
<text class="sy" x="${mid}" y="114" text-anchor="middle">${esc(p.symbol)}</text>
<text class="nm" x="${mid}" y="158" text-anchor="middle">${esc(p.name)}</text>
<text class="tl" x="${mid}" y="190" text-anchor="middle">${esc(tools)}</text>
</g>
</svg>`
  );
};

export const renderProjectMob = async (mode, p, i) => {
  const pal = palette[mode];
  const vbW = dims.quarter;
  const cw = (dims.full - dims.gutter * 3) / 4;
  const col = i % 4;
  const cx = (col * dims.gutter) / 4;
  const mid = cx + cw / 2;
  const h = 224;
  const num = String(i + 1).padStart(2, "0");
  const fcss = await fontCss(`${num}${p.symbol}${p.name}`, [500, 700]);
  const delay = (i * 0.055).toFixed(2);
  const beamEl = p.award
    ? `<rect class="bm" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}" pathLength="100"/>`
    : "";

  save(
    `project-${p.symbol.toLowerCase()}-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${h}" width="${vbW}" height="${h}" role="img" aria-label="${num} ${esc(p.name)}${p.award ? " — 3rd place · IIT Roorkee" : ""}">
<style>${fcss}
.card{fill:${pal.card};stroke:${p.award ? pal.award : pal.border};stroke-width:${p.award ? 1.5 : 1.75};stroke-opacity:${p.award ? ".5" : "1"}}
.bm{fill:none;stroke:${pal.award};stroke-width:3;stroke-linecap:round;stroke-dasharray:16 84;animation:bm 5.5s linear infinite}
.no{font:700 28px JM,monospace;fill:${pal.muted}}
.sy{font:500 66px JM,monospace;fill:${pal.greens[3]}}
.nm{font:700 30px JM,monospace;fill:${pal.text}}
.wr{animation:pt .48s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes bm{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){.wr,.bm{animation:none!important}.bm{stroke-dashoffset:12}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
${beamEl}
<text class="no" x="${cx + 18}" y="44">${num}</text>
<text class="sy" x="${mid}" y="128" text-anchor="middle">${esc(p.symbol)}</text>
<text class="nm" x="${mid}" y="186" text-anchor="middle">${esc(p.name)}</text>
</g>
</svg>`
  );
};
