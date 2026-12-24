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
  const rects = [];
  for (let c = 0; c < gCols; c++) {
    for (let r = 0; r < gRows; r++) {
      const rx = gx0 + c * pitch;
      const ry = gy0 + r * pitch;
      if (lit.has(`${c},${r}`)) rects.push(`<rect class="l c${c}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${pal.greens[3]}"/>`);
      else rects.push(`<rect x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${pal.empty}"/>`);
    }
  }
  const hi = mode === "dark" ? "#C8FF80" : "#184200";
  const colCss = [];
  for (let c = 0; c < gCols; c++) {
    const f = c / (gCols - 1);
    const d0 = (f * 0.7).toFixed(2);
    const p1 = (6 + f * 18).toFixed(1);
    const p2 = (Number(p1) + 4).toFixed(1);
    const p3 = (Number(p1) + 9).toFixed(1);
    colCss.push(`@keyframes b${c}{0%{fill:${pal.greens[2]}}100%{fill:${pal.greens[3]}}}`);
    colCss.push(`@keyframes s${c}{0%,${p1}%,${p3}%,100%{fill:${pal.greens[3]}}${p2}%{fill:${hi}}}`);
    colCss.push(`.l.c${c}{animation:b${c} .35s ${motion.ease} ${d0}s forwards,s${c} ${motion.headerLoop}s ease-in-out 1.4s infinite}`);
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
<text class="rl" x="${gx0}" y="328">${esc(cfg.user.role)}</text>
<rect x="${gx0}" y="352" width="8" height="8" rx="1.5" fill="${pal.greens[3]}"/>
<text class="lc" x="${gx0 + 18}" y="363">${esc(cfg.user.location)}</text>
</svg>`;
  save(`header-${mode}`, svg);
  return { bytes: Buffer.byteLength(svg) };
};
