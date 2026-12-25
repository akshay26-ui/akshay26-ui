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
  const words = (cfg.user.headerNames?.length ? cfg.user.headerNames : [cfg.user.headerName]).map((w) =>
    w.toUpperCase().replace(/[^A-Z]/g, "")
  );
  const gCols = Math.max(31, ...words.map((w) => w.length * 6 - 1));
  const gRows = 9;
  const availW = 866;
  const gap = dims.gap;
  const pitch = availW / gCols;
  const cell = Number((pitch - gap).toFixed(2));
  const gx0 = 382;
  const gy0 = Math.round(32 + (250 - (gRows * pitch - gap)) / 2);

  const lits = words.map((w) => {
    const s = new Set();
    const ox = Math.floor((gCols - (w.length * 6 - 1)) / 2);
    for (let i = 0; i < w.length; i++) {
      const gl = glyphs[w[i]];
      if (!gl) continue;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (gl[r][c] === "1") s.add(`${ox + i * 6 + c},${1 + r}`);
        }
      }
    }
    return s;
  });

  const nBands = 8;
  const rn = rng(42);
  const gLv = [pal.empty, pal.greens[1], pal.greens[0], pal.greens[2]];
  const hi = mode === "dark" ? "#C8FF80" : "#184200";
  const slot = 100 / words.length;
  const loopS = words.length * 5.0;

  const rects = [];
  const used = new Set();
  for (let c = 0; c < gCols; c++) {
    const b = Math.min(nBands - 1, Math.floor((c / gCols) * nBands));
    for (let r = 0; r < gRows; r++) {
      const rx = (gx0 + c * pitch).toFixed(1);
      const ry = (gy0 + r * pitch).toFixed(1);
      const lv = Math.floor(rn() * 4);
      let mask = 0;
      for (let wi = 0; wi < lits.length; wi++) {
        if (lits[wi].has(`${c},${r}`)) mask |= 1 << wi;
      }
      const cls = mask === 0 ? `z${lv}b${b}` : `m${mask}b${b}`;
      used.add(`${mask}:${lv}:${b}`);
      const initFill = (mask & 1) ? pal.greens[3] : pal.empty;
      rects.push(`<rect class="${cls}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${initFill}"/>`);
    }
  }

  const emitted = new Set();
  const css = [];
  const fmt = (n) => n.toFixed(1).replace(/\.0$/, "");
  for (const key of used) {
    const [mStr, lvStr, bStr] = key.split(":");
    const mask = Number(mStr);
    const lv = Number(lvStr);
    const b = Number(bStr);
    const cls = mask === 0 ? `z${lv}b${b}` : `m${mask}b${b}`;
    if (emitted.has(cls)) continue;
    emitted.add(cls);
    const f = b / (nBands - 1);
    const stops = [];
    for (let wi = 0; wi < words.length; wi++) {
      const base = wi * slot;
      const gColor = gLv[(lv + wi) % 4];
      const on = (mask & (1 << wi)) !== 0;
      const inStart = base + 0.4 + f * 3.8;
      const inEnd = inStart + 1.8;
      const sw1 = base + 9.5 + f * 5.0;
      const sw2 = sw1 + 1.4;
      const sw3 = sw1 + 2.8;
      const outStart = base + slot - 5.2 + f * 3.0;
      const outEnd = outStart + 1.6;
      if (on) {
        stops.push(`${fmt(inStart)}%{fill:${gColor}}`);
        stops.push(`${fmt(inEnd)}%,${fmt(sw1)}%,${fmt(sw3)}%,${fmt(outStart)}%{fill:${pal.greens[3]}}`);
        stops.push(`${fmt(sw2)}%{fill:${hi}}`);
        stops.push(`${fmt(outEnd)}%{fill:${gColor}}`);
      } else {
        stops.push(`${fmt(inStart)}%{fill:${gColor}}`);
        stops.push(`${fmt(inEnd)}%,${fmt(outStart)}%{fill:${pal.empty}}`);
        stops.push(`${fmt(outEnd)}%{fill:${gColor}}`);
      }
    }
    const endColor = gLv[lv % 4];
    css.push(`@keyframes ${cls}{0%{fill:${endColor}}${stops.join("")}100%{fill:${endColor}}}.${cls}{animation:${cls} ${loopS}s ${motion.ease} infinite}`);
  }

  const rmLit = [...emitted].filter((cls) => cls.startsWith("m") && (Number(cls.slice(1, cls.indexOf("b"))) & 1) !== 0).map((c) => `.${c}`).join(",");
  const rmOff = [...emitted].filter((cls) => !(cls.startsWith("m") && (Number(cls.slice(1, cls.indexOf("b"))) & 1) !== 0)).map((c) => `.${c}`).join(",");

  const fcss = await fontCss(`${cfg.user.role}${cfg.user.location}`, [400, 700]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="${esc(cfg.user.fullName)} — ${esc(cfg.user.role)}, ${esc(cfg.user.location)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.rl{font:700 ${type.role}px JM,monospace;fill:${pal.text}}
.lc{font:400 ${type.loc}px JM,monospace;fill:${pal.muted}}
.pst{display:none}
${css.join("")}
@media(prefers-reduced-motion:reduce){.pin,.plp{display:none!important}.pst{display:inline!important}rect{animation:none!important}${rmLit}{fill:${pal.greens[3]}!important}${rmOff}{fill:${pal.empty}!important}}
</style>
<defs><clipPath id="pc"><rect x="-30" y="-30" width="372" height="401"/></clipPath></defs>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
<g transform="translate(32,32)" clip-path="url(#pc)">${frag}</g>
<g>${rects.join("")}</g>
<text class="rl" x="${gx0}" y="330">${esc(cfg.user.role)}</text>
<rect x="${gx0}" y="354" width="8" height="8" rx="1.5" fill="${pal.greens[3]}"/>
<text class="lc" x="${gx0 + 18}" y="365">${esc(cfg.user.location)}</text>
</svg>`;
  save(`header-${mode}`, svg);
  return { bytes: Buffer.byteLength(svg) };
};
