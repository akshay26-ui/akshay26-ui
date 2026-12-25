import { dims, motion, palette, type } from "./tokens.mjs";
import { fontCss, save } from "./util.mjs";

const heart = [
  "011000110",
  "111101111",
  "111111111",
  "111111111",
  "011111110",
  "001111100",
  "000111000",
  "000010000"
];

export const renderFooter = async (mode) => {
  const pal = palette[mode];
  const fcss = await fontCss("Dil Se Developer", [700]);
  const size = 7;
  const pitch = size + dims.gap;
  const hw = heart[0].length * pitch - dims.gap;
  const hh = heart.length * pitch - dims.gap;
  const hx = Math.round((dims.full - hw) / 2);
  const hy = Math.round((110 - hh) / 2);
  const sqs = [];
  for (let r = 0; r < heart.length; r++) {
    for (let c = 0; c < heart[r].length; c++) {
      if (heart[r][c] !== "1") continue;
      const lv = r < 2 ? 2 : r < 5 ? 1 : 0;
      sqs.push(`<rect x="${hx + c * pitch}" y="${hy + r * pitch}" width="${size}" height="${size}" rx="1.5" fill="${pal.heart[lv]}"/>`);
    }
  }

  save(
    `footer-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} 110" width="${dims.full}" height="110" role="img" aria-label="Dil Se Developer">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.tx{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.ht{animation:hb 2.2s ${motion.ease} infinite;transform-origin:${dims.full / 2}px 55px}
@keyframes hb{0%,56%,100%{transform:scale(1)}64%{transform:scale(1.08)}72%{transform:scale(.99)}80%{transform:scale(1.05)}88%{transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.ht{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="108" rx="${dims.cardRadius}"/>
<text class="tx" x="${hx - 24}" y="63" text-anchor="end">Dil Se</text>
<g class="ht">${sqs.join("")}</g>
<text class="tx" x="${hx + hw + 24}" y="63">Developer</text>
</svg>`
  );
};
