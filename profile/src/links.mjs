import { dims, motion, palette, type } from "./tokens.mjs";
import { esc, fontCss, loadIcon, loopOp, save } from "./util.mjs";

export const renderLink = async (mode, l, i) => {
  const pal = palette[mode];
  const cw = (dims.full - dims.gutter * 3) / 4;
  const cx = (i * dims.gutter) / 4;
  const h = 104;
  const fcss = await fontCss(l.label, [700]);
  const ic = loadIcon(l, mode, 42, `lk_${l.slug}_${mode}`);
  const s = 2 + i * 3;
  const anim = loopOp("lp", s, s + 6, 88, 95, "opacity:0;transform:scale(0.94)", "opacity:1;transform:scale(1)");

  save(
    `links-${l.slug}-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.quarter} ${h}" width="${dims.quarter}" height="${h}" role="img" aria-label="${esc(l.label)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.in{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.lb{font:700 ${type.floor}px JM,monospace;fill:${pal.text}}
.wr{animation:lp 12s ${motion.ease} infinite;transform-origin:${cx + cw / 2}px ${h / 2}px}
${anim}
@media(prefers-reduced-motion:reduce){.wr{animation:none!important}}
</style>
<g class="wr">
<rect class="card" x="${cx + 1}" y="1" width="${cw - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
<rect class="in" x="${cx + 8}" y="8" width="${cw - 16}" height="${h - 16}" rx="${dims.tileRadius}"/>
<g transform="translate(${cx + 26},31)">${ic || ""}</g>
<text class="lb" x="${cx + 86}" y="63">${esc(l.label)}</text>
</g>
</svg>`
  );
};
