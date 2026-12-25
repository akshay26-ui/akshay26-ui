import fs from "node:fs";
import path from "node:path";
import { dims, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, loadIcon, logosDir, save } from "./util.mjs";

const loopS = 8.4;

const aksPath = (name) => {
  const raw = fs.readFileSync(path.join(logosDir, `${name}.svg`), "utf8");
  return raw.match(/d="([^"]+)"/)?.[1] || "";
};

const marks = {
  circle: aksPath("aks-circle"),
  hex: aksPath("aks-hex"),
  ring: aksPath("aks-ring")
};

// Shared cosine-projected 3D turnover: flat front -> 90° swap -> 0.9s back hold -> return -> flat hold
const sharedFlipCss = () =>
  `@keyframes fl{` +
  `0%,2%{transform:scaleX(1) skewY(0deg)}` +
  `3.8%{transform:scaleX(.866) skewY(2.2deg)}` +
  `5.6%{transform:scaleX(.5) skewY(4deg)}` +
  `7.4%{transform:scaleX(.02) skewY(5deg)}` +
  `9.2%{transform:scaleX(.5) skewY(-4deg)}` +
  `11%{transform:scaleX(.866) skewY(-2.2deg)}` +
  `12.8%,23.5%{transform:scaleX(1) skewY(0deg)}` +
  `25.3%{transform:scaleX(.866) skewY(2.2deg)}` +
  `27.1%{transform:scaleX(.5) skewY(4deg)}` +
  `28.9%{transform:scaleX(.02) skewY(5deg)}` +
  `30.7%{transform:scaleX(.5) skewY(-4deg)}` +
  `32.5%{transform:scaleX(.866) skewY(-2.2deg)}` +
  `34.3%,100%{transform:scaleX(1) skewY(0deg)}` +
  `}` +
  `@keyframes ff{0%,7.3%{opacity:1}7.4%,28.8%{opacity:0}28.9%,100%{opacity:1}}` +
  `@keyframes fb{0%,7.3%{opacity:0}7.4%,28.8%{opacity:1}28.9%,100%{opacity:0}}` +
  `.tl{animation:fl ${loopS}s linear infinite}` +
  `.ff{animation:ff ${loopS}s steps(1,end) infinite}` +
  `.fb{opacity:0;animation:fb ${loopS}s steps(1,end) infinite}`;

// Structured adjacency-aware assignment so no neighboring tiles share the same back plate
const assignBacks = (coords) => {
  const counts = [0, 0, 0, 0];
  const weights = [0, 0, 0, 0.9];
  const chosen = [];
  for (let i = 0; i < coords.length; i++) {
    const [r, c] = coords[i];
    const adj = new Set();
    const diag = new Set();
    for (let j = 0; j < i; j++) {
      const [pr, pc] = coords[j];
      const dr = Math.abs(r - pr);
      const dc = Math.abs(c - pc);
      if (dr + dc === 1) adj.add(chosen[j]);
      else if (dr === 1 && dc === 1) diag.add(chosen[j]);
    }
    let best = 0;
    let bestScore = Infinity;
    for (let v = 0; v < 4; v++) {
      const score = (adj.has(v) ? 100 : 0) + (diag.has(v) ? 12 : 0) + counts[v] + weights[v] + ((i * 7 + v * 3) % 5) * 0.05;
      if (score < bestScore) {
        bestScore = score;
        best = v;
      }
    }
    chosen.push(best);
    counts[best]++;
  }
  return chosen;
};

// Spread tiles into 6 balanced, spatially mixed waves across the 8.4s cycle (never all flipping at once)
const assignWaves = (coords, backs) => {
  const order = coords
    .map((rc, i) => ({ i, v: backs[i], key: ((rc[0] * 3 + rc[1] * 5 + backs[i] * 2) % 11) * 100 + rc[0] * 7 + rc[1] }))
    .sort((a, b) => a.key - b.key);
  const delays = new Array(coords.length).fill(0);
  const nWaves = 6;
  const step = loopS / nWaves;
  for (let pos = 0; pos < order.length; pos++) {
    const w = pos % nWaves;
    const micro = Math.floor(pos / nWaves) * 0.14;
    delays[order[pos].i] = +(0.18 + w * step + micro).toFixed(2);
  }
  return delays;
};

const markNames = ["circle", "hex", "ring"];

const tileBack = (pal, tx, ty, tw, th, variant, cls = "abk", markSize = 68) => {
  const cx = tx + tw / 2;
  const cy = ty + th / 2;
  const dots =
    `<rect x="${tx + 10}" y="${ty + 10}" width="4" height="4" rx="1" fill="${pal.greens[1]}"/>` +
    `<rect x="${tx + tw - 14}" y="${ty + th - 14}" width="4" height="4" rx="1" fill="${pal.greens[1]}"/>`;
  if (variant < 3) {
    const d = marks[markNames[variant]];
    const ox = (cx - markSize / 2).toFixed(1);
    const oy = (cy - markSize / 2).toFixed(1);
    return (
      `<rect class="tk" x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${dims.tileRadius}"/>` +
      dots +
      `<svg x="${ox}" y="${oy}" width="${markSize}" height="${markSize}" viewBox="0 0 200 200"><path d="${d}" fill="${pal.greens[3]}" fill-rule="evenodd"/></svg>`
    );
  }
  const barW = Math.round(markSize * 0.68);
  return (
    `<rect class="tk" x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${dims.tileRadius}"/>` +
    dots +
    `<rect x="${cx - barW / 2}" y="${cy - 22}" width="${barW}" height="2" rx="1" fill="${pal.greens[1]}"/>` +
    `<text class="${cls}" x="${cx}" y="${cy + 9}" text-anchor="middle" letter-spacing="4">AKS</text>` +
    `<rect x="${cx - barW / 2}" y="${cy + 20}" width="${barW}" height="2" rx="1" fill="${pal.greens[1]}"/>`
  );
};

export const renderStackMob = async (mode, cfg) => {
  const pal = palette[mode];
  const groups = cfg.stack;
  const total = groups.reduce((s, g) => s + g.tools.length, 0);
  const sub = `ls ~/stack | wc -l ${total}`;

  const pad = 24;
  const inner = dims.half - pad * 2;
  const tGap = 10;
  const th = 98;
  const lblH = 34;
  const rowGap = 20;
  const headH = 68;
  const items = [];
  const coords = [];
  const lines = [];
  let y = headH;
  let vr = 0;

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    if (gi > 0) {
      lines.push(`<line x1="${pad}" y1="${y - 10}" x2="${dims.half - pad}" y2="${y - 10}" stroke="${pal.tileBorder}" stroke-width="1"/>`);
    }
    const tools = g.tools;
    const perRow = tools.length === 6 ? 3 : tools.length === 5 ? 3 : tools.length;
    lines.push(`<text class="ct" x="${pad}" y="${y + 23}">${esc(g.category)}</text>`);
    y += lblH;
    for (let start = 0; start < tools.length; start += perRow) {
      const chunk = tools.slice(start, start + perRow);
      const count = chunk.length;
      const tw = Math.floor((inner - tGap * (count - 1)) / count);
      for (let i = 0; i < count; i++) {
        const tx = pad + i * (tw + tGap);
        coords.push([vr, i]);
        items.push({ t: chunk[i], tx, ty: y, tw, th });
      }
      vr++;
      y += th + (start + perRow < tools.length ? tGap : 0);
    }
    y += rowGap;
  }
  const h = y - rowGap + 24;

  const backs = assignBacks(coords);
  const delays = assignWaves(coords, backs);
  const rows = [...lines];
  const origs = [];

  for (let k = 0; k < items.length; k++) {
    const { t, tx, ty, tw, th: bh } = items[k];
    const cx = tx + tw / 2;
    const cy = ty + bh / 2;
    const d = delays[k];
    origs.push(`.t${k}{transform-origin:${cx}px ${cy}px;animation-delay:${d}s}.d${k}{animation-delay:${d}s}`);
    const ic = loadIcon(t, mode, 36, `m${k}_${mode}`);
    const glyph = ic ? `<g transform="translate(${tx + Math.round((tw - 36) / 2)},${ty + 15})">${ic}</g>` : "";
    const name = t.short || t.name;
    rows.push(
      `<g class="tl t${k}">` +
        `<g class="fb d${k}">${tileBack(pal, tx, ty, tw, bh, backs[k], "abkm", 56)}</g>` +
        `<g class="ff d${k}"><rect class="tb" x="${tx}" y="${ty}" width="${tw}" height="${bh}" rx="${dims.tileRadius}"/>${glyph}<text class="nm" x="${cx}" y="${ty + 80}" text-anchor="middle">${esc(name)}</text></g>` +
      `</g>`
    );
  }

  const txt = `AKSstack${sub}${groups.flatMap((c) => [c.category, ...c.tools.map((t) => t.short || t.name)]).join("")}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `stack-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} ${h}" width="${dims.half}" height="${h}" role="img" aria-label="Tech stack — ${total} tools">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.ct{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tb{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.tk{fill:${pal.empty};stroke:${pal.greens[2]};stroke-width:1.5}
.abkm{font:700 22px JM,monospace;fill:${pal.greens[3]}}
.nm{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
${sharedFlipCss()}
${origs.join("")}
@media(prefers-reduced-motion:reduce){.tl,.ff,.fb{animation:none!important;transform:none!important}.fb{display:none!important}.ff{opacity:1!important}}
</style>
<rect class="card" x="1" y="1" width="638" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "stack", sub, pad, 24, 152)}
${rows.join("")}
</svg>`
  );
};

export const renderStack = async (mode, cfg) => {
  const pal = palette[mode];
  const groups = cfg.stack;
  const total = groups.reduce((s, g) => s + g.tools.length, 0);
  const sub = `ls ~/stack | wc -l ${total}`;

  const pad = 32;
  const x0 = 190;
  const tGap = 10;
  const tw = 168;
  const th = 112;
  const rowPad = 14;
  const rowStep = th + rowPad * 2;
  const headH = 68;

  const items = [];
  const coords = [];
  const lines = [];
  let y = headH;

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    if (gi > 0) {
      lines.push(`<line x1="${pad}" y1="${y}" x2="${dims.full - pad}" y2="${y}" stroke="${pal.tileBorder}" stroke-width="1"/>`);
    }
    const ty = y + rowPad;
    const midY = ty + Math.round(th / 2) + 7;
    lines.push(`<text class="ct" x="${pad}" y="${midY}">${esc(g.category)}</text>`);
    for (let i = 0; i < g.tools.length; i++) {
      const tx = x0 + i * (tw + tGap);
      coords.push([gi, i]);
      items.push({ t: g.tools[i], tx, ty });
    }
    y += rowStep;
  }
  const h = y + 18;

  const backs = assignBacks(coords);
  const delays = assignWaves(coords, backs);
  const rows = [...lines];
  const origs = [];

  for (let k = 0; k < items.length; k++) {
    const { t, tx, ty } = items[k];
    const cx = tx + tw / 2;
    const cy = ty + th / 2;
    const d = delays[k];
    origs.push(`.t${k}{transform-origin:${cx}px ${cy}px;animation-delay:${d}s}.d${k}{animation-delay:${d}s}`);
    const ic = loadIcon(t, mode, 44, `s${k}_${mode}`);
    const glyph = ic ? `<g transform="translate(${tx + Math.round((tw - 44) / 2)},${ty + 18})">${ic}</g>` : "";
    const name = t.short || t.name;
    rows.push(
      `<g class="tl t${k}">` +
        `<g class="fb d${k}">${tileBack(pal, tx, ty, tw, th, backs[k], "abk", 68)}</g>` +
        `<g class="ff d${k}"><rect class="tb" x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${dims.tileRadius}"/>${glyph}<text class="nm" x="${cx}" y="${ty + 90}" text-anchor="middle">${esc(name)}</text></g>` +
      `</g>`
    );
  }

  const txt = `AKSstack${sub}${groups.flatMap((c) => [c.category, ...c.tools.map((t) => t.short || t.name)]).join("")}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `stack-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="Tech stack — ${total} tools">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.ct{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tb{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.tk{fill:${pal.empty};stroke:${pal.greens[2]};stroke-width:1.5}
.abk{font:700 26px JM,monospace;fill:${pal.greens[3]}}
.nm{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
${sharedFlipCss()}
${origs.join("")}
@media(prefers-reduced-motion:reduce){.tl,.ff,.fb{animation:none!important;transform:none!important}.fb{display:none!important}.ff{opacity:1!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "stack", sub, pad, 24, 166)}
${rows.join("")}
</svg>`
  );
};
