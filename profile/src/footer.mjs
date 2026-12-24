import { dims, motion, palette, type } from "./tokens.mjs";
import { fontCss, loopOp, save } from "./util.mjs";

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
  const size = 9;
  const pitch = size + dims.gap;
  const hx = 568;
  const hy = 30;
  const sqs = [];
  const anims = [];
  let k = 0;
  for (let r = 0; r < heart.length; r++) {
    for (let c = 0; c < heart[r].length; c++) {
      if (heart[r][c] !== "1") continue;
      const lv = r < 2 ? 3 : r < 5 ? 2 : 1;
      const s = 4 + k * 0.5;
      anims.push(loopOp(`h${k}`, s, s + 4, 88, 95, "opacity:0;transform:scale(0.5)", "opacity:1;transform:scale(1)") + `.h${k}{animation:h${k} 12s ${motion.ease} infinite;transform-box:fill-box;transform-origin:center}`);
      sqs.push(`<rect class="h${k}" x="${hx + c * pitch}" y="${hy + r * pitch}" width="${size}" height="${size}" rx="2" fill="${pal.greens[lv]}"/>`);
      k++;
    }
  }

  save(
    `footer-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} 146" width="${dims.full}" height="146" role="img" aria-label="Dil Se Developer">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.tx{font:700 ${type.heading + 6}px JM,monospace;fill:${pal.text}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){rect{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="144" rx="${dims.cardRadius}"/>
<text class="tx" x="542" y="86" text-anchor="end">Dil Se</text>
${sqs.join("")}
<text class="tx" x="694" y="86">Developer</text>
</svg>`
  );
};
