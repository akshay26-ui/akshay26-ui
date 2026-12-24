import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, save, wrap } from "./util.mjs";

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
  const vbW = dims.third;
  const cw = (dims.full - dims.gutter * 2) / 3;
  const col = i % 3;
  const cx = (col * dims.gutter) / 3;
  const mid = cx + cw / 2;
  const h = 420;
  const num = String(i + 1).padStart(2, "0");
  const tag = (p.tag || "").slice(0, 8);
  const tools = (p.tools || []).slice(0, 2).join(" · ");
  const nameLines = wrap(p.name, 14).slice(0, 2);
  const fcss = await fontCss(`${num}${tag}${p.symbol}${p.name}${tools}`, [400, 700]);
  const bd = p.award ? pal.award : pal.border;
  const sw = p.award ? 3 : 2;
  const delay = (i * 0.07).toFixed(2);
  const nameY = nameLines.length === 1 ? 302 : 284;
  const nameSvg = nameLines
    .map((l, k) => `<text class="nm" x="${mid.toFixed(2)}" y="${nameY + k * 44}" text-anchor="middle">${esc(l)}</text>`)
    .join("");
  const toolsY = nameLines.length === 1 ? 366 : 386;

  save(
    `project-${p.symbol.toLowerCase()}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW.toFixed(4)} ${h}" width="${vbW.toFixed(2)}" height="${h}" role="img" aria-label="${num} ${esc(p.name)} — ${esc(tag)} (${esc(tools)})">
<style>${fcss}
.card{fill:${pal.card};stroke:${bd};stroke-width:${sw}}
.no{font:700 34px JM,monospace;fill:${pal.muted}}
.tg{font:700 34px JM,monospace;fill:${pal.muted}}
.sy{font:700 150px JM,monospace;fill:${pal.greens[3]}}
.nm{font:700 40px JM,monospace;fill:${pal.text}}
.tl{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.wr{animation:pt .5s ${motion.ease} both;animation-delay:${delay}s;transform-origin:${mid.toFixed(2)}px ${h / 2}px}
@keyframes pt{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
@media(prefers-reduced-motion:reduce){.wr{animation:none!important}}
</style>
<g class="wr">
<rect class="card" x="${(cx + 1.5).toFixed(2)}" y="1.5" width="${(cw - 3).toFixed(2)}" height="${h - 3}" rx="${dims.cardRadius}"/>
<text class="no" x="${(cx + 24).toFixed(2)}" y="52">${num}</text>
<text class="tg" x="${(cx + cw - 24).toFixed(2)}" y="52" text-anchor="end">${esc(tag)}</text>
<text class="sy" x="${mid.toFixed(2)}" y="218" text-anchor="middle">${esc(p.symbol)}</text>
${nameSvg}
<line x1="${(cx + 24).toFixed(2)}" y1="${toolsY - 36}" x2="${(cx + cw - 24).toFixed(2)}" y2="${toolsY - 36}" stroke="${pal.tileBorder}" stroke-width="1.5"/>
<text class="tl" x="${mid.toFixed(2)}" y="${toolsY}" text-anchor="middle">${esc(tools)}</text>
</g>
</svg>`
  );
};
