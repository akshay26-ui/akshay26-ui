import { dims, motion, palette, type } from "./tokens.mjs";
import { calcStreaks, chrome, esc, fontCss, rng, save } from "./util.mjs";

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

const isoTop = (mode, pal, lv) => {
  if (lv === 0) return mode === "dark" ? "#192A1B" : "#D4E5D2";
  return pal.greens[Math.min(3, lv - 1)];
};

const isoSideL = (hex, mode) => shade(hex, mode === "dark" ? 0.62 : 0.78);
const isoSideR = (hex, mode) => shade(hex, mode === "dark" ? 0.44 : 0.62);

const buildBonsai = (mode, pal, cfg, d, cx, baseY, scale = 1, topLimit = 128) => {
  const total = d.totalContributions || 0;
  const commits = d.stats?.commits || 0;
  const seed = [...(cfg.user?.username || "aks")].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) + Math.min(total, 9999);
  const rand = rng(seed);

  const maxDepth = total <= 0 ? 1 : total < 60 ? 3 : total < 400 ? 4 : total < 1600 ? 5 : 6;
  const trunkCol = mode === "dark" ? "#5A6B5C" : "#4E5F50";
  const twigCol = mode === "dark" ? "#3D4F3F" : "#6A7D6B";
  const potTop = mode === "dark" ? "#263B27" : "#BFD4BC";
  const potBody = mode === "dark" ? "#18291A" : "#A2BCA0";
  const soil = mode === "dark" ? "#0E1A0F" : "#6D836E";

  const branches = [];
  const leaves = [];

  const grow = (x, y, ang, len, thick, depth) => {
    const x2 = x + Math.cos(ang) * len;
    const y2 = Math.max(topLimit + 10 * scale, y + Math.sin(ang) * len);
    branches.push(
      `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${depth >= maxDepth - 1 ? trunkCol : twigCol}" stroke-width="${thick.toFixed(1)}" stroke-linecap="round"/>`
    );
    if (depth <= 1) {
      const nLeaf = total <= 0 ? 2 : Math.min(6, 3 + Math.round(rand() * 2) + (commits > 100 ? 1 : 0));
      for (let i = 0; i < nLeaf; i++) {
        const ox = (rand() - 0.5) * 26 * scale;
        const oy = (rand() - 0.5) * 16 * scale;
        const lx = x2 + ox;
        const ly = Math.max(topLimit, y2 + oy);
        const sz = (5 + Math.round(rand() * 2.5)) * scale;
        const lv = Math.min(3, Math.floor(rand() * 4));
        const grp = Math.floor(rand() * 4);
        leaves.push(
          `<rect class="lf l${grp}" x="${(lx - sz / 2).toFixed(1)}" y="${(ly - sz / 2).toFixed(1)}" width="${sz.toFixed(1)}" height="${sz.toFixed(1)}" rx="${(1.5 * scale).toFixed(1)}" fill="${pal.greens[lv]}"/>`
        );
      }
      return;
    }
    const spread = (0.36 + rand() * 0.22) * (depth === maxDepth ? 1.18 : 1);
    const shrink = 0.69 + rand() * 0.06;
    const drift = (rand() - 0.5) * 0.14;
    grow(x2, y2, ang - spread + drift, len * shrink, Math.max(1.2 * scale, thick * 0.69), depth - 1);
    grow(x2, y2, ang + spread + drift, len * shrink, Math.max(1.2 * scale, thick * 0.69), depth - 1);
    if (depth >= 3 && depth <= maxDepth - 1 && rand() > 0.52) {
      grow(x2, y2, ang + (rand() - 0.5) * 0.25, len * (shrink - 0.06), Math.max(1.1 * scale, thick * 0.6), depth - 1);
    }
  };

  const trunkH = (total <= 0 ? 30 : 34 + Math.min(5, maxDepth)) * scale;
  const startY = baseY - 22 * scale;
  const swayPivot = `${cx.toFixed(1)}px ${startY.toFixed(1)}px`;
  grow(cx, startY, -Math.PI / 2 - 0.07, trunkH, 7 * scale, maxDepth);

  const spores = total > 0
    ? [0, 1, 2, 3].map((i) => {
        const sx = cx + (rand() - 0.5) * 160 * scale;
        const sy = Math.max(topLimit + 18, startY - (66 + rand() * 44) * scale);
        return `<rect class="sp p${i}" x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${(4 * scale).toFixed(1)}" height="${(4 * scale).toFixed(1)}" rx="1" fill="${pal.greens[i % 2 === 0 ? 3 : 2]}"/>`;
      })
    : [];

  const pw = 104 * scale;
  const pt = 22 * scale;
  const py = baseY - 24 * scale;
  const pot =
    `<ellipse cx="${cx.toFixed(1)}" cy="${(baseY + 2 * scale).toFixed(1)}" rx="${(pw * 0.56).toFixed(1)}" ry="${(5 * scale).toFixed(1)}" fill="${mode === "dark" ? "#050A06" : "#CBDCC8"}"/>` +
    `<polygon points="${(cx - pw * 0.44).toFixed(1)},${(py + 6 * scale).toFixed(1)} ${(cx + pw * 0.44).toFixed(1)},${(py + 6 * scale).toFixed(1)} ${(cx + pw * 0.36).toFixed(1)},${(py + pt).toFixed(1)} ${(cx - pw * 0.36).toFixed(1)},${(py + pt).toFixed(1)}" fill="${potBody}" stroke="${pal.tileBorder}" stroke-width="1"/>` +
    `<rect x="${(cx - pw * 0.48).toFixed(1)}" y="${py.toFixed(1)}" width="${(pw * 0.96).toFixed(1)}" height="${(7 * scale).toFixed(1)}" rx="${(2 * scale).toFixed(1)}" fill="${potTop}"/>` +
    `<rect x="${(cx - pw * 0.40).toFixed(1)}" y="${(py + 2 * scale).toFixed(1)}" width="${(pw * 0.80).toFixed(1)}" height="${(3 * scale).toFixed(1)}" rx="1" fill="${soil}"/>`;

  return {
    svg:
      `<g class="bns" style="transform-origin:${swayPivot}">${branches.join("")}${leaves.join("")}</g>` +
      pot +
      spores.join(""),
    meta: { maxDepth }
  };
};

const buildSkyline = (mode, pal, days, cx, bottomY, isoX, isoY, maxH) => {
  const nCols = 14;
  const nRows = 7;
  const slice = (days || []).slice(-(nCols * nRows));
  while (slice.length < nCols * nRows) {
    slice.unshift({ date: "", contributionCount: 0, contributionLevel: "NONE" });
  }
  const counts = slice.map((x) => x.contributionCount || 0);
  const maxC = Math.max(0, ...counts);
  let peak = { count: 0, date: "" };
  for (const x of slice) {
    if ((x.contributionCount || 0) >= peak.count && x.date) {
      peak = { count: x.contributionCount || 0, date: x.date };
    }
  }

  // Exact bounds: horizontal center from w=0..13, r=0..6; bottom vertex anchored at bottomY
  const ox = cx - ((nCols - nRows) * isoX) / 2;
  const oy = bottomY - (nCols + nRows - 2) * isoY;

  const lvFromCount = (c) => {
    if (c <= 0 || maxC <= 0) return 0;
    const r = c / maxC;
    if (r >= 0.72) return 4;
    if (r >= 0.45) return 3;
    if (r >= 0.22) return 2;
    return 1;
  };

  const bars = [];
  for (let w = 0; w < nCols; w++) {
    for (let r = 0; r < nRows; r++) {
      const idx = w * nRows + r;
      const c = counts[idx];
      const sx = ox + (w - r) * isoX;
      const sy = oy + (w + r) * isoY;
      const bh = c <= 0 || maxC <= 0 ? 4 : Math.max(7, Math.round(Math.pow(c / maxC, 0.72) * maxH));
      const lv = lvFromCount(c);
      const top = isoTop(mode, pal, lv);
      const left = isoSideL(top, mode);
      const right = isoSideR(top, mode);
      const ty = sy - bh;
      const dx = isoX * 0.88;
      const dy = isoY * 0.88;
      const poly =
        `<polygon points="${(sx - dx).toFixed(1)},${ty.toFixed(1)} ${sx.toFixed(1)},${(ty + dy).toFixed(1)} ${sx.toFixed(1)},${(sy + dy).toFixed(1)} ${(sx - dx).toFixed(1)},${sy.toFixed(1)}" fill="${left}"/>` +
        `<polygon points="${(sx + dx).toFixed(1)},${ty.toFixed(1)} ${sx.toFixed(1)},${(ty + dy).toFixed(1)} ${sx.toFixed(1)},${(sy + dy).toFixed(1)} ${(sx + dx).toFixed(1)},${sy.toFixed(1)}" fill="${right}"/>` +
        `<polygon points="${sx.toFixed(1)},${(ty - dy).toFixed(1)} ${(sx + dx).toFixed(1)},${ty.toFixed(1)} ${sx.toFixed(1)},${(ty + dy).toFixed(1)} ${(sx - dx).toFixed(1)},${ty.toFixed(1)}" fill="${top}"/>`;
      if (lv >= 3) {
        const wgrp = (w + r) % 6;
        bars.push(`<g class="sk s${wgrp}">${poly}</g>`);
      } else {
        bars.push(poly);
      }
    }
  }

  return {
    svg: maxC <= 0
      ? `${bars.join("")}<text class="sb" x="${cx}" y="${(oy + (nCols + nRows) * isoY * 0.4).toFixed(1)}" text-anchor="middle">No activity yet</text>`
      : bars.join(""),
    peak,
    maxC
  };
};

const gardenCss = (pal, isMob = false) => `
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.pn{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.pt{font:700 ${isMob ? 20 : 18}px JM,monospace;fill:${pal.text}}
.sb{font:400 ${isMob ? 17 : 15}px JM,monospace;fill:${pal.muted}}
.ft{font:400 ${isMob ? 17 : 15}px JM,monospace;fill:${pal.muted}}
.bns{animation:sway 7s ease-in-out infinite}
@keyframes sway{0%,100%{transform:rotate(0deg)}50%{transform:rotate(1.4deg)}}
.lf{transform-box:fill-box;transform-origin:center}
.l0{animation:tw 5.2s ease-in-out infinite}
.l1{animation:tw 5.2s ease-in-out 1.3s infinite}
.l2{animation:tw 5.2s ease-in-out 2.6s infinite}
.l3{animation:tw 5.2s ease-in-out 3.9s infinite}
@keyframes tw{0%,100%{opacity:1}50%{opacity:.62}}
.sp{animation:flp 6.4s ease-in-out infinite}
.p1{animation-delay:1.6s}.p2{animation-delay:3.2s}.p3{animation-delay:4.8s}
@keyframes flp{0%,100%{opacity:0;transform:translateY(0)}25%,65%{opacity:.85}85%{opacity:0;transform:translateY(-16px)}}
.sk{animation:pl 6.8s ${motion.ease} infinite}
.s1{animation-delay:.5s}.s2{animation-delay:1s}.s3{animation-delay:1.5s}.s4{animation-delay:2s}.s5{animation-delay:2.5s}
@keyframes pl{0%,60%,100%{transform:translateY(0)}22%{transform:translateY(-4px)}}
@media(prefers-reduced-motion:reduce){.bns,.lf,.sp,.sk{animation:none!important;transform:none!important}.sp{opacity:0!important}}
`;

const fmtDate = (iso) => (iso ? iso.slice(5) : "");

export const renderGarden = async (mode, d, cfg) => {
  const pal = palette[mode];
  const st = calcStreaks(d.days || []);
  const tag = d.sample ? "Sample data" : "last 14 wk · live";
  const commits = d.stats?.commits || 0;
  const total = d.totalContributions || 0;
  const langN = (d.languages || []).length;
  const h = 356;

  // Panel inner y: 64..328; subtitle ends ~116; footer baseline 312
  const tree = buildBonsai(mode, pal, cfg, d, 326, 286, 1.0, 138);
  const sky = buildSkyline(mode, pal, d.days || [], 952, 286, 19.5, 5.4, 58);

  const bFoot = `${total} contribs · ${commits} commits · ${langN} langs`;
  const sFoot = sky.maxC > 0 ? `peak ${sky.peak.count} (${fmtDate(sky.peak.date)}) · longest ${st.max.len}d` : "last 14 weeks";
  const sub = "procedural bonsai & skyline";

  const txt = `git garden${sub}${tag}L-system bonsaiIsometric commit skylinebranches = depth · leaves = activityheight = daily contributionsNo activity yet${bFoot}${sFoot}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `garden-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="Git garden (${esc(tag)}): L-system bonsai (${esc(bFoot)}) and isometric commit skyline (${esc(sFoot)})">
<style>${fcss}${gardenCss(pal, false)}</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "git garden", sub, 32, 24, 210)}
<text class="cm" x="1248" y="39" text-anchor="end">${esc(tag)}</text>
<rect class="pn" x="28" y="64" width="598" height="264" rx="${dims.tileRadius}"/>
<text class="pt" x="50" y="94">L-system bonsai</text>
<text class="sb" x="50" y="116">branches = depth · leaves = activity</text>
${tree.svg}
<text class="ft" x="50" y="312">${esc(bFoot)}</text>
<rect class="pn" x="654" y="64" width="598" height="264" rx="${dims.tileRadius}"/>
<text class="pt" x="676" y="94">Isometric commit skyline</text>
<text class="sb" x="676" y="116">height = daily contributions</text>
${sky.svg}
<text class="ft" x="676" y="312">${esc(sFoot)}</text>
</svg>`
  );
};

export const renderGardenMob = async (mode, d, cfg) => {
  const pal = palette[mode];
  const st = calcStreaks(d.days || []);
  const tag = d.sample ? "Sample data" : "last 14 wk";
  const total = d.totalContributions || 0;
  const commits = d.stats?.commits || 0;
  const h = 592;

  const tree = buildBonsai(mode, pal, cfg, d, 320, 268, 0.94, 114);
  const sky = buildSkyline(mode, pal, d.days || [], 320, 520, 18.5, 5.1, 56);

  const bFoot = `${total} contribs · ${commits} commits`;
  const sFoot = sky.maxC > 0 ? `peak ${sky.peak.count} (${fmtDate(sky.peak.date)}) · longest ${st.max.len}d` : "last 14 weeks";

  const txt = `git garden${tag}L-system bonsaiIsometric commit skylineNo activity yet${bFoot}${sFoot}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `garden-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} ${h}" width="${dims.half}" height="${h}" role="img" aria-label="Git garden (${esc(tag)}): ${esc(bFoot)}, ${esc(sFoot)}">
<style>${fcss}${gardenCss(pal, true)}</style>
<rect class="card" x="1" y="1" width="638" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "git garden", tag, 24, 24, 198)}
<rect class="pn" x="24" y="64" width="592" height="242" rx="${dims.tileRadius}"/>
<text class="pt" x="44" y="94">L-system bonsai</text>
${tree.svg}
<text class="ft" x="44" y="290">${esc(bFoot)}</text>
<rect class="pn" x="24" y="322" width="592" height="242" rx="${dims.tileRadius}"/>
<text class="pt" x="44" y="352">Isometric commit skyline</text>
${sky.svg}
<text class="ft" x="44" y="548">${esc(sFoot)}</text>
</svg>`
  );
};