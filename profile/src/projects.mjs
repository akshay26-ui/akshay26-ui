import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, save } from "./util.mjs";

const starPts = (cx, cy, r = 6.2, ri = 2.8) =>
  Array.from({ length: 10 }, (_, k) => {
    const a = (-Math.PI / 2) + (k * Math.PI) / 5;
    const rad = k % 2 === 0 ? r : ri;
    return `${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`;
  }).join(" ");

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
  const h = 234;
  const num = String(i + 1).padStart(2, "0");
  const topRight = (p.tag || "").slice(0, 8);
  const tools = (p.tools || []).slice(0, 2).join(" · ");
  const awLeft = p.award ? "3rd" : "";
  const awRight = p.award ? "IIT Roorkee" : "";
  const fcss = await fontCss(`${num}${topRight}${p.symbol}${p.name}${tools}${awLeft}${awRight}`, [400, 500, 700]);
  const delay = (i * 0.055).toFixed(2);
  const trEl = `<text class="tg" x="${cx + cw - 20}" y="34" text-anchor="end">${esc(topRight)}</text>`;
  const beamEl = p.award
    ? `<rect class="bm" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}" pathLength="100"/>`
    : "";
  const awardRow = p.award
    ? `<line x1="${cx + 20}" y1="191" x2="${cx + cw - 20}" y2="191" stroke="${pal.award}" stroke-width="1" stroke-opacity="0.26"/>` +
      `<polygon points="${starPts(cx + 26, 209, 5.4, 2.4)}" fill="${pal.award}"/>` +
      `<text class="aw" x="${cx + 37}" y="214">${awLeft}</text>` +
      `<text class="aw" x="${cx + cw - 20}" y="214" text-anchor="end">${awRight}</text>`
    : pxCluster(pal, cx + cw - 42, h - 40, i);

  save(
    `project-${p.symbol.toLowerCase()}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${h}" width="${vbW}" height="${h}" role="img" aria-label="${num} ${esc(p.name)} — ${esc(topRight)}${p.award ? " · 3rd IIT Roorkee" : ""} (${esc(tools)})">
<style>${fcss}
.card{fill:${pal.card};stroke:${p.award ? pal.award : pal.border};stroke-width:${p.award ? 1.5 : 1.75};stroke-opacity:${p.award ? ".5" : "1"}}
.bm{fill:none;stroke:${pal.award};stroke-width:2.5;stroke-linecap:round;stroke-dasharray:16 84;animation:bm 5.5s linear infinite}
.no{font:500 16px JM,monospace;fill:${pal.muted}}
.tg{font:500 16px JM,monospace;fill:${pal.muted}}
.sy{font:500 54px JM,monospace;fill:${pal.greens[3]}}
.nm{font:700 22px JM,monospace;fill:${pal.text}}
.tl{font:400 15.5px JM,monospace;fill:${pal.muted}}
.aw{font:700 13.5px JM,monospace;fill:${pal.award}}
.wr{animation:pt .48s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes bm{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){.wr,.bm{animation:none!important}.bm{stroke-dashoffset:12}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
${beamEl}
<text class="no" x="${cx + 22}" y="34">${num}</text>
${trEl}
<text class="sy" x="${mid}" y="106" text-anchor="middle">${esc(p.symbol)}</text>
<text class="nm" x="${mid}" y="148" text-anchor="middle">${esc(p.name)}</text>
<text class="tl" x="${mid}" y="177" text-anchor="middle">${esc(tools)}</text>
${awardRow}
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
  const h = 234;
  const num = String(i + 1).padStart(2, "0");
  const fcss = await fontCss(`${num}${p.symbol}${p.name}${p.award ? "3rdIITR" : ""}`, [500, 700]);
  const delay = (i * 0.055).toFixed(2);
  const beamEl = p.award
    ? `<rect class="bm" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}" pathLength="100"/>`
    : "";
  const mobAward = p.award
    ? `<line x1="${cx + 18}" y1="184" x2="${cx + cw - 18}" y2="184" stroke="${pal.award}" stroke-width="1" stroke-opacity="0.28"/>` +
      `<text class="aw" x="${cx + 18}" y="213">3rd</text>` +
      `<text class="aw" x="${cx + cw - 18}" y="213" text-anchor="end">IITR</text>`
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
.aw{font:700 22px JM,monospace;fill:${pal.award}}
.wr{animation:pt .48s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes bm{from{stroke-dashoffset:0}to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){.wr,.bm{animation:none!important}.bm{stroke-dashoffset:12}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
${beamEl}
<text class="no" x="${cx + 18}" y="44">${num}</text>
<text class="sy" x="${mid}" y="118" text-anchor="middle">${esc(p.symbol)}</text>
<text class="nm" x="${mid}" y="168" text-anchor="middle">${esc(p.name)}</text>
${mobAward}
</g>
</svg>`
  );
};
