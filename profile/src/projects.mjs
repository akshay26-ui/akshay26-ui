import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, save } from "./util.mjs";

export const renderProjectHeading = async (mode, cfg) => {
  const pal = palette[mode];
  const count = cfg.projects.length;
  const sub = `${count} builds`;
  const fcss = await fontCss(`projects${sub}`, [400, 700]);
  save(
    `project-heading-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} 68" width="${dims.full}" height="68" role="img" aria-label="Projects — ${sub}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="66" rx="${dims.cardRadius}"/>
${chrome(pal, "projects", sub, 32, 24, 214)}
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
  const h = 286;
  const num = String(i + 1).padStart(2, "0");
  const tag = (p.tag || "").slice(0, 8);
  const tools = (p.tools || []).slice(0, 2).join(" · ");
  const mark = p.type === "team" ? "team" : p.type === "contribution" ? "contribution" : "";
  const fcss = await fontCss(`${num}${tag}${p.symbol}${p.name}${tools}${mark}`, [400, 700]);
  const bd = p.award ? pal.award : pal.border;
  const sw = p.award ? 3 : 2;
  const delay = (i * 0.06).toFixed(2);
  const markEl = mark ? `<text class="mk" x="${mid}" y="171" text-anchor="middle">${esc(mark)}</text>` : "";

  save(
    `project-${p.symbol.toLowerCase()}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${h}" width="${vbW}" height="${h}" role="img" aria-label="${num} ${esc(p.name)} — ${esc(tag)}${mark ? `, ${mark}` : ""} (${esc(tools)})">
<style>${fcss}
.card{fill:${pal.card};stroke:${bd};stroke-width:${sw}}
.no{font:700 ${type.meta}px JM,monospace;fill:${pal.muted}}
.tg{font:700 ${type.meta}px JM,monospace;fill:${pal.muted}}
.sy{font:700 ${type.symbol}px JM,monospace;fill:${pal.greens[3]}}
.mk{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.nm{font:700 ${type.projectName}px JM,monospace;fill:${pal.text}}
.tl{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.wr{animation:pt .5s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(8px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(prefers-reduced-motion:reduce){.wr{animation:none!important}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
<text class="no" x="${cx + 18}" y="36">${num}</text>
<text class="tg" x="${cx + cw - 18}" y="36" text-anchor="end">${esc(tag)}</text>
<text class="sy" x="${mid}" y="124" text-anchor="middle">${esc(p.symbol)}</text>
${markEl ? `<text class="mk" x="${mid}" y="176" text-anchor="middle">${esc(mark)}</text>` : ""}
<text class="nm" x="${mid}" y="212" text-anchor="middle">${esc(p.name)}</text>
<line x1="${cx + 18}" y1="228" x2="${cx + cw - 18}" y2="228" stroke="${pal.tileBorder}" stroke-width="1.5"/>
<text class="tl" x="${mid}" y="258" text-anchor="middle">${esc(tools)}</text>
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
  const h = 286;
  const num = String(i + 1).padStart(2, "0");
  const fcss = await fontCss(`${num}${p.symbol}${p.name}`, [700]);
  const bd = p.award ? pal.award : pal.border;
  const sw = p.award ? 3 : 2;
  const delay = (i * 0.06).toFixed(2);

  save(
    `project-${p.symbol.toLowerCase()}-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${h}" width="${vbW}" height="${h}" role="img" aria-label="${num} ${esc(p.name)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${bd};stroke-width:${sw}}
.no{font:700 34px JM,monospace;fill:${pal.muted}}
.sy{font:700 118px JM,monospace;fill:${pal.greens[3]}}
.nm{font:700 36px JM,monospace;fill:${pal.text}}
.wr{animation:pt .5s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(8px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(prefers-reduced-motion:reduce){.wr{animation:none!important}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1.5}" y="1.5" width="${cw - 3}" height="${h - 3}" rx="${dims.cardRadius}"/>
<text class="no" x="${cx + 18}" y="46">${num}</text>
<text class="sy" x="${mid}" y="168" text-anchor="middle">${esc(p.symbol)}</text>
<text class="nm" x="${mid}" y="242" text-anchor="middle">${esc(p.name)}</text>
</g>
</svg>`
  );
};
