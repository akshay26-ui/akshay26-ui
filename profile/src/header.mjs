import fs from "node:fs";
import sharp from "sharp";
import { dims, motion, palette, type } from "./tokens.mjs";
import { avatarPath, esc, fontCss, loadRawIconSvg, rng, save } from "./util.mjs";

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

const gaussKernel = (r) => {
  const sigma = r / 2;
  const k = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    k.push(v);
    sum += v;
  }
  return k.map((v) => v / sum);
};

const blur = (src, n, r) => {
  const k = gaussKernel(r);
  const tmp = new Float32Array(n * n);
  const dst = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        const xx = Math.max(0, Math.min(n - 1, x + i));
        s += src[y * n + xx] * k[i + r];
      }
      tmp[y * n + x] = s;
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) {
        const yy = Math.max(0, Math.min(n - 1, y + i));
        s += tmp[yy * n + x] * k[i + r];
      }
      dst[y * n + x] = s;
    }
  }
  return dst;
};

const sampleFace = async (cfg) => {
  if (!fs.existsSync(avatarPath)) {
    throw new Error("Missing profile/assets/avatar.jpg.");
  }
  const n = 40;
  const meta = await sharp(avatarPath).rotate().metadata();
  const base = Math.min(meta.width, meta.height);
  const side = Math.max(1, Math.round(base / cfg.avatar.zoom));
  const left = Math.round((meta.width - side) / 2);
  const rawTop = Math.round(cfg.avatar.offsetY * meta.height);
  const top = Math.max(0, Math.min(meta.height - side, rawTop));

  const { data } = await sharp(avatarPath)
    .rotate()
    .extract({ left, top, width: side, height: side })
    .resize(n, n, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const idx = (x, y) => (y * n + x) * 3;
  const gExc = (x, y) => {
    const o = idx(x, y);
    return data[o + 1] - Math.max(data[o], data[o + 2]);
  };
  const border = [];
  for (let i = 0; i < n; i++) {
    border.push([data[idx(i, 0)], data[idx(i, 0) + 1], data[idx(i, 0) + 2]]);
    if (i < n * 0.7) {
      border.push([data[idx(0, i)], data[idx(0, i) + 1], data[idx(0, i) + 2]]);
      border.push([data[idx(n - 1, i)], data[idx(n - 1, i) + 1], data[idx(n - 1, i) + 2]]);
    }
  }
  const avg = [0, 1, 2].map((c) => border.reduce((s, p) => s + p[c], 0) / border.length);
  const greenBg = avg[1] - Math.max(avg[0], avg[2]) > 20;
  const isBg = (x, y) => {
    if (greenBg) return gExc(x, y) > cfg.avatar.chromaMin;
    const o = idx(x, y);
    return Math.hypot(data[o] - avg[0], data[o + 1] - avg[1], data[o + 2] - avg[2]) <= cfg.avatar.bgThreshold;
  };

  const bg = new Uint8Array(n * n);
  const q = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    const p = y * n + x;
    if (bg[p] || !isBg(x, y)) return;
    bg[p] = 1;
    q.push(x, y);
  };
  for (let x = 0; x < n; x++) push(x, 0);
  for (let y = 0; y < n; y++) {
    push(0, y);
    push(n - 1, y);
  }
  for (let h = 0; h < q.length; h += 2) {
    const x = q[h];
    const y = q[h + 1];
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = y * n + x;
      if (bg[p]) continue;
      if (greenBg && gExc(x, y) > 40) {
        bg[p] = 1;
        continue;
      }
      const nb = (y > 0 ? bg[p - n] : 1) + (y < n - 1 ? bg[p + n] : 1) + (x > 0 ? bg[p - 1] : 1) + (x < n - 1 ? bg[p + 1] : 1);
      if (greenBg && nb >= 2 && gExc(x, y) > 6) bg[p] = 1;
    }
  }

  const rawLum = new Float32Array(n * n);
  const fgLums = [];
  for (let p = 0; p < n * n; p++) {
    const o = p * 3;
    const l = (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
    rawLum[p] = l;
    if (!bg[p]) fgLums.push(l);
  }
  fgLums.sort((a, b) => a - b);
  const lo = fgLums[Math.floor(fgLums.length * 0.01)] ?? 0;
  const hi = fgLums[Math.floor(fgLums.length * 0.99)] ?? 1;
  const span = Math.max(0.001, hi - lo);

  const ac = new Float32Array(n * n);
  for (let p = 0; p < n * n; p++) {
    ac[p] = Math.max(0, Math.min(1, (rawLum[p] - lo) / span));
  }
  const bl = blur(ac, n, 3);
  const cells = [];
  const bgCells = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = y * n + x;
      if (bg[p]) {
        bgCells.push([x, y]);
        continue;
      }
      let t = ac[p] + 1.4 * (ac[p] - bl[p]);
      t = (t - 0.5) * 1.3 + 0.5;
      t = Math.max(0, Math.min(1, t));
      cells.push({ x, y, v: t });
    }
  }
  return { cells, bgCells };
};

const sampleLogo = async (slug) => {
  const n = 40;
  const pad = 4;
  const raw = loadRawIconSvg(slug, "#FFFFFF", true);
  const vb = raw.match(/viewBox="([^"]+)"/)?.[1] || "0 0 24 24";
  const inner = raw.replace(/<\?xml[^>]*\?>/g, "").replace(/<\/?svg[^>]*>/g, "");
  const whiteSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${n - pad * 2}" height="${n - pad * 2}">${inner}</svg>`;
  const { data } = await sharp(Buffer.from(whiteSvg))
    .resize(n - pad * 2, n - pad * 2, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const innerN = n - pad * 2;
  const mask = new Uint8Array(n * n);
  let count = 0;
  for (let y = 0; y < innerN; y++) {
    for (let x = 0; x < innerN; x++) {
      const a = data[(y * innerN + x) * 4 + 3];
      if (a > 64) {
        mask[(y + pad) * n + (x + pad)] = 1;
        count++;
      }
    }
  }
  const dil = new Uint8Array(mask);
  if (count < 230) {
    for (let y = 1; y < n - 1; y++) {
      for (let x = 1; x < n - 1; x++) {
        const p = y * n + x;
        if (mask[p] || mask[p - 1] || mask[p + 1] || mask[p - n] || mask[p + n]) dil[p] = 1;
      }
    }
  }
  const pts = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (dil[y * n + x]) pts.push({ x, y });
    }
  }
  return pts;
};

const matchSwarm = (srcPts, dstPts, seed) => {
  const r = rng(seed);
  const cx = srcPts.reduce((s, p) => s + p.x, 0) / srcPts.length;
  const cy = srcPts.reduce((s, p) => s + p.y, 0) / srcPts.length;
  const order = dstPts.map((p, i) => ({ p, i, d: Math.hypot(p.x - cx, p.y - cy) + r() * 0.2 })).sort((a, b) => a.d - b.d);
  const used = new Uint8Array(srcPts.length);
  const map = new Array(srcPts.length).fill(null);

  for (const item of order) {
    let best = -1;
    let bestD = Infinity;
    for (let j = 0; j < srcPts.length; j++) {
      if (used[j]) continue;
      const d = (srcPts[j].x - item.p.x) ** 2 + (srcPts[j].y - item.p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    if (best >= 0) {
      used[best] = 1;
      map[best] = item.p;
    }
  }
  return map;
};

const buildLogoShapes = async (slugs) => {
  const list = [];
  for (const slug of slugs) {
    list.push({ slug, pts: await sampleLogo(slug) });
  }
  return list;
};

const renderStill = (mode, name, cells, n, pitch, size, x0, y0, pal, role, loc, word, fcss, rects) => {
  const sq = cells
    .map((c) => {
      const lv = c.lv;
      return `<rect x="${x0 + c.x * pitch}" y="${y0 + c.y * pitch}" width="${size}" height="${size}" rx="1.5" fill="${pal.portrait[lv]}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} 438" width="${dims.full}" height="438" role="img" aria-label="${esc(name)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.rl{font:700 ${type.role}px JM,monospace;fill:${pal.text}}
.lc{font:400 ${type.loc}px JM,monospace;fill:${pal.muted}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="436" rx="${dims.cardRadius}"/>
${sq}
${rects}
<text class="rl" x="436" y="336">${esc(role)}</text>
<text class="lc" x="436" y="388">${esc(loc)}</text>
</svg>`;
};

export const renderHeader = async (mode, cfg, opts = {}) => {
  const pal = palette[mode];
  const n = 40;
  const size = 7;
  const gap = dims.gap;
  const pitch = size + gap;
  const x0 = 40;
  const y0 = 40;
  const h = 438;
  const { cells, bgCells } = await sampleFace(cfg);
  const logos = await buildLogoShapes(cfg.portrait?.logos || ["react", "nodedotjs", "figma"]);
  const word = cfg.user.headerName.toUpperCase().replace(/[^A-Z]/g, "");
  const gCols = 31;
  const gRows = 9;
  const cell = 24;
  const gPitch = cell + gap;
  const gx0 = 436;
  const gy0 = 40;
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
  const rName = rng(42);
  const nameRects = [];
  for (let c = 0; c < gCols; c++) {
    for (let r = 0; r < gRows; r++) {
      const rx = gx0 + c * gPitch;
      const ry = gy0 + r * gPitch;
      if (lit.has(`${c},${r}`)) nameRects.push(`<rect class="l c${c}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${pal.greens[3]}"/>`);
      else nameRects.push(`<rect class="n n${Math.floor(rName() * 4)} c${c}" x="${rx}" y="${ry}" width="${cell}" height="${cell}" rx="2" fill="${pal.empty}"/>`);
    }
  }

  const fcss = await fontCss(`${cfg.user.role}${cfg.user.location}`, [400, 700]);
  if (opts.stillsDir) {
    fs.mkdirSync(opts.stillsDir, { recursive: true });
    const faceCells = cells.map((c) => ({
      x: c.x,
      y: c.y,
      lv: mode === "dark" ? Math.max(1, Math.min(6, 1 + Math.round(c.v * 5))) : Math.max(1, Math.min(6, 1 + Math.round((1 - c.v) * 5)))
    }));
    const faceEmpty = bgCells.map(([x, y]) => ({ x, y, lv: 0 }));
    fs.writeFileSync(`${opts.stillsDir}/face-${mode}.svg`, renderStill(mode, "face", [...faceEmpty, ...faceCells], n, pitch, size, x0, y0, pal, cfg.user.role, cfg.user.location, word, fcss, nameRects.join("")));
    for (const lg of logos) {
      const active = new Set(lg.pts.map((p) => `${p.x},${p.y}`));
      const grid = [];
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          grid.push({ x, y, lv: active.has(`${x},${y}`) ? 6 : 0 });
        }
      }
      fs.writeFileSync(`${opts.stillsDir}/${lg.slug}-${mode}.svg`, renderStill(mode, lg.slug, grid, n, pitch, size, x0, y0, pal, cfg.user.role, cfg.user.location, word, fcss, nameRects.join("")));
    }
  }

  const active = cells.map((c) => ({
    ...c,
    lv: mode === "dark" ? Math.max(1, Math.min(6, 1 + Math.round(c.v * 5))) : Math.max(1, Math.min(6, 1 + Math.round((1 - c.v) * 5)))
  }));

  const m1 = matchSwarm(active, logos[0].pts, 101);
  const src2 = active.map((c, i) => m1[i] || c);
  const m2 = matchSwarm(src2, logos[1].pts, 202);
  const src3 = src2.map((c, i) => m2[i] || c);
  const m3 = matchSwarm(src3, logos[2].pts, 303);

  const st = motion.stops;
  const rj = rng(77);
  const grp = rng(88);
  const fgRects = [];
  const kf = [];
  const bgGroup = bgCells.map(([x, y]) => `<rect x="${x0 + x * pitch}" y="${y0 + y * pitch}" width="${size}" height="${size}" rx="1.5"/>`).join("");

  const emptyLogoBg = [];
  for (let i = 0; i < active.length; i++) {
    const c = active[i];
    const p1 = m1[i];
    const p2 = m2[i];
    const p3 = m3[i];
    const bx = x0 + c.x * pitch;
    const by = y0 + c.y * pitch;
    const sh = Math.round(10 + (c.x / (n - 1)) * 12);
    const introG = Math.floor(grp() * 12);
    const ox1 = p1 ? (p1.x - c.x) * pitch : Math.round((rj() - 0.5) * 40);
    const oy1 = p1 ? (p1.y - c.y) * pitch : Math.round((rj() - 0.5) * 40);
    const ox2 = p2 ? (p2.x - c.x) * pitch : ox1;
    const oy2 = p2 ? (p2.y - c.y) * pitch : oy1;
    const ox3 = p3 ? (p3.x - c.x) * pitch : ox2;
    const oy3 = p3 ? (p3.y - c.y) * pitch : oy2;
    const fCol = pal.portrait[c.lv];
    const lCol = pal.portrait[6];
    const hasLogo = p1 || p2 || p3;

    if (!hasLogo) {
      fgRects.push(`<rect class="sp g${introG}" x="${bx}" y="${by}" width="${size}" height="${size}" rx="1.5" fill="${fCol}"/>`);
      emptyLogoBg.push(1);
      continue;
    }

    const op1 = p1 ? 1 : 0;
    const op2 = p2 ? 1 : 0;
    const op3 = p3 ? 1 : 0;
    const t = (dx, dy) => (dx === 0 && dy === 0 ? "0,0" : `${dx}px,${dy}px`);
    kf.push(
      `@keyframes k${i}{0%,${st.faceEnd}%{transform:translate(0,0);opacity:1;fill:${fCol}}${sh}%{fill:${pal.sheen}}${st.t1End}%,${st.l1End}%{transform:translate(${t(ox1, oy1)});opacity:${op1};fill:${lCol}}${st.t2End}%,${st.l2End}%{transform:translate(${t(ox2, oy2)});opacity:${op2};fill:${lCol}}${st.t3End}%,${st.l3End}%{transform:translate(${t(ox3, oy3)});opacity:${op3};fill:${lCol}}100%{transform:translate(0,0);opacity:1;fill:${fCol}}}`
    );
    fgRects.push(`<rect class="m g${introG}" style="animation-name:i${introG},k${i}" x="${bx}" y="${by}" width="${size}" height="${size}" rx="1.5" fill="${fCol}"/>`);
  }

  const introCss = Array.from({ length: 12 }, (_, g) => {
    const d0 = ((g / 12) * 55).toFixed(0);
    const d1 = Math.min(100, Number(d0) + 35);
    return `@keyframes i${g}{0%,${d0}%{opacity:0}${d1}%,100%{opacity:1}}`;
  }).join("");

  const spCss = `@keyframes sp{0%,${st.faceEnd}%{opacity:1}34%,92%{opacity:0}100%{opacity:1}}.sp{animation:sp ${motion.headerLoop}s ${motion.ease} ${motion.headerIntro}s infinite}`;

  const colCss = [];
  for (let c = 0; c < gCols; c++) {
    const frac = c / (gCols - 1);
    const s = (2 + frac * 14).toFixed(1);
    const e = (Number(s) + 4).toFixed(1);
    const o = (90 + frac * 6).toFixed(1);
    colCss.push(`@keyframes l${c}{0%{fill:${pal.greens[3]}}2%,${s}%{fill:${pal.greens[0]}}${e}%,${o}%{fill:${pal.greens[3]}}100%{fill:${pal.greens[3]}}}.l.c${c}{animation:l${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
    colCss.push(`@keyframes d${c}{0%{fill:${pal.empty}}2%,${s}%{fill:${pal.greens[1]}}${e}%,${o}%{fill:${pal.empty}}100%{fill:${pal.empty}}}.n1.c${c}{animation:d${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
    colCss.push(`@keyframes m${c}{0%{fill:${pal.empty}}2%,${s}%{fill:${pal.greens[0]}}${e}%,${o}%{fill:${pal.empty}}100%{fill:${pal.empty}}}.n2.c${c}{animation:m${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
    colCss.push(`@keyframes q${c}{0%{fill:${pal.empty}}2%,${s}%{fill:${pal.greens[2]}}${e}%,${o}%{fill:${pal.empty}}100%{fill:${pal.empty}}}.n3.c${c}{animation:q${c} ${motion.headerLoop}s ${motion.ease} infinite}`);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="${esc(cfg.user.fullName)} — ${esc(cfg.user.role)}, ${esc(cfg.user.location)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.rl{font:700 ${type.role}px JM,monospace;fill:${pal.text}}
.lc{font:400 ${type.loc}px JM,monospace;fill:${pal.muted}}
.m{animation-duration:${motion.headerIntro}s,${motion.headerLoop}s;animation-timing-function:ease-out,${motion.ease};animation-delay:0s,${motion.headerIntro}s;animation-iteration-count:1,infinite;animation-fill-mode:none,none}
${introCss}${spCss}${colCss.join("")}${kf.join("")}
@media(prefers-reduced-motion:reduce){rect{animation:none!important;transform:none!important;opacity:1!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
<g fill="${pal.empty}">${bgGroup}</g>
<g>${fgRects.join("")}</g>
<g>${nameRects.join("")}</g>
<text class="rl" x="${gx0}" y="336">${esc(cfg.user.role)}</text>
<text class="lc" x="${gx0}" y="388">${esc(cfg.user.location)}</text>
</svg>`;
  save(`header-${mode}`, svg);
  return { bytes: Buffer.byteLength(svg), fg: active.length, spare: emptyLogoBg.length, logos: logos.map((l) => [l.slug, l.pts.length]) };
};
