import fs from "node:fs";
import path from "node:path";
import { dims, motion, palette, type } from "./tokens.mjs";
import { esc, fontCss, rng, root, save } from "./util.mjs";

const glyphs = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"]
};

export const renderHeader = async (mode, cfg) => {
  const pal = palette[mode];
  const fragPath = path.join(root, `profile/assets/portrait-${mode}.svg`);
  if (!fs.existsSync(fragPath)) {
    throw new Error(`Missing ${fragPath}. Run python3 profile/portrait.py first.`);
  }
  const frag = fs.readFileSync(fragPath, "utf8");
  const h = 404;
  const word = cfg.user.headerName.toUpperCase().replace(/[^A-Z]/g, "");
  const gCols = 31;
  const gRows = 9;
  const cell = 26;
  const gap = dims.gap;
  const pitch = cell + gap;
  const gx0 = 382;
  const gy0 = 32;
  const ox = Math.floor((gCols - (word.length * 6 - 1)) / 2);
  const lit = new Set();
  for (let i = 0; i < word.length; i++) {
    const gl = glyphs[word[i]];
    if (!gl) continue;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (gl[r][c] === "1") lit.add(`${ox + i * 6 + c},${1 + r}`);
      }
    }
  }
  const rn = rng(42);
  const rects = [];
  for (let c = 0; c < gCols; c++) {
    for (let r = 0; r < gRows; r++) {
      const rx = gx0 + c * pitch;
      const ry = gy0 + r * pitch;
      if (lit.has(`${c},${r}`)) rects.push(`<rect class="l c${c}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${pal.greens[3]}"/>`);
      else rects.push(`<rect class="n n${Math.floor(rn() * 4)} c${c}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${pal.empty}"/>`);
    }
  }
  const colCss = [];
  for (let c = 0; c < gCols; c++) {
    const f = c / (gCols - 1);
    const s = (2 + f * 12).toFixed(1);
    const e = (Number(s) + 4).toFixed(1);
    const o = (90 + f * 6).toFixed(1);
    colCss.push(`@keyframes l${c}{0%{fill:${pal.greens[3]}}2%,${s}%{fill:${pal.greens[0]}}${e}%,${o}%{fill:${pal.greens[3]}}100%{fill:${pal.greens[3]}}}.l.c${c}{animation:l${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
    colCss.push(`@keyframes d${c}{0%{fill:${pal.empty}}2%,${s}%{fill:${pal.greens[1]}}${e}%,${o}%{fill:${pal.empty}}100%{fill:${pal.empty}}}.n1.c${c}{animation:d${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
    colCss.push(`@keyframes m${c}{0%{fill:${pal.empty}}2%,${s}%{fill:${pal.greens[0]}}${e}%,${o}%{fill:${pal.empty}}100%{fill:${pal.empty}}}.n2.c${c}{animation:m${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
    colCss.push(`@keyframes q${c}{0%{fill:${pal.empty}}2%,${s}%{fill:${pal.greens[2]}}${e}%,${o}%{fill:${pal.empty}}100%{fill:${pal.empty}}}.n3.c${c}{animation:q${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
  }
  const fcss = await fontCss(`${cfg.user.role}${cfg.user.location}`, [400, 700]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="${esc(cfg.user.fullName)} — ${esc(cfg.user.role)}, ${esc(cfg.user.location)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.rl{font:700 ${type.role}px JM,monospace;fill:${pal.text}}
.lc{font:400 ${type.loc}px JM,monospace;fill:${pal.muted}}
.pst{display:none}
${colCss.join("")}
@media(prefers-reduced-motion:reduce){.pin,.plp{display:none!important}.pst{display:inline!important}rect{animation:none!important}}
</style>
<defs><clipPath id="pc"><rect width="300" height="340"/></clipPath></defs>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
<g transform="translate(32,32)" clip-path="url(#pc)">${frag}</g>
<g>${rects.join("")}</g>
<text class="rl" x="${gx0}" y="330">${esc(cfg.user.role)}</text>
<text class="lc" x="${gx0}" y="368">${esc(cfg.user.location)}</text>
</svg>`;
  save(`header-${mode}`, svg);
  return { bytes: Buffer.byteLength(svg) };
};
