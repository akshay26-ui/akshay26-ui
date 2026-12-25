import { dims, motion, palette, type } from "./tokens.mjs";
import { esc, fontCss, loadIcon, save, textW } from "./util.mjs";

export const renderLink = async (mode, l, i) => {
  const pal = palette[mode];
  const cw = (dims.full - dims.gutter * 3) / 4;
  const cx = (i * dims.gutter) / 4;
  const h = 76;
  const iconSize = 30;
  const gap = 12;
  const totalW = iconSize + gap + textW(l.label, type.body);
  const startX = Math.round(cx + (cw - totalW) / 2);
  const iconY = Math.round((h - iconSize) / 2);
  const labelX = startX + iconSize + gap;
  const fcss = await fontCss(l.label, [700]);
  const ic = loadIcon(l, mode, iconSize, `lk_${l.slug}_${mode}`);
  const d = (i * 0.1).toFixed(2);
  const ps = (20 + i * 10).toFixed(0);
  const pm = (Number(ps) + 6).toFixed(0);
  const pe = (Number(ps) + 14).toFixed(0);

  save(
    `links-${l.slug}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.quarter} ${h}" width="${dims.quarter}" height="${h}" role="img" aria-label="${esc(l.label)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.in{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5;animation:bd 8s ${motion.ease} infinite}
.lb{font:700 ${type.body}px JM,monospace;fill:${pal.text}}
.wr{animation:lp .5s ${motion.ease} ${d}s both;transform-origin:${cx + cw / 2}px ${h / 2}px}
@keyframes lp{from{opacity:0;transform:translateY(6px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes bd{0%,${ps}%,${pe}%,100%{stroke:${pal.tileBorder}}${pm}%{stroke:${pal.greens[2]}}}
@media(prefers-reduced-motion:reduce){.wr,.in{animation:none!important}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1}" y="1" width="${cw - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
<rect class="in" x="${cx + 6}" y="6" width="${cw - 12}" height="${h - 12}" rx="${dims.tileRadius}"/>
<g transform="translate(${startX},${iconY})">${ic || ""}</g>
<text class="lb" x="${labelX}" y="45">${esc(l.label)}</text>
</g>
</svg>`
  );
};
