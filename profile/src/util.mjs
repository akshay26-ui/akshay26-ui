import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import subsetFont from "subset-font";
import * as si from "simple-icons";
import { dims, palette, reactLight } from "./tokens.mjs";

export const root = path.resolve(import.meta.dirname, "../..");
export const outDir = path.join(root, "profile/cards");
export const logosDir = path.join(root, "profile/assets/logos");
export const avatarPath = path.join(root, "profile/assets/avatar.jpg");
export const dataPath = path.join(root, "profile/data/github.json");

const f400 = fs.readFileSync(path.join(root, "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2"));
const f500 = fs.readFileSync(path.join(root, "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2"));
const f700 = fs.readFileSync(path.join(root, "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2"));

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const sha = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 7);
export const fmtNum = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));
export const textW = (s, size) => String(s).length * size * 0.6;

export const rng = (seed) => {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
};

export const wrap = (str, max) => {
  const words = str.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
};

export const fontCss = async (txt, weights) => {
  const uniq = [...new Set(txt)].join("");
  const out = [];
  for (const w of weights) {
    const src = w === 700 ? f700 : w === 500 ? f500 : f400;
    const sub = await subsetFont(src, uniq, { targetFormat: "woff2" });
    out.push(`@font-face{font-family:JM;font-weight:${w};src:url(data:font/woff2;base64,${sub.toString("base64")}) format("woff2")}`);
  }
  return out.join("");
};

export const save = (name, svg) => {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${name}.svg`), svg);
};

export const iconKey = (slug) => `si${slug[0].toUpperCase()}${slug.slice(1).replace(/[^a-zA-Z0-9]/g, "")}`;

export const namespaceSvg = (raw, pfx) => {
  const ids = [...new Set([...raw.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];
  let out = raw;
  for (const id of ids) {
    const escId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out
      .replace(new RegExp(`\\bid="${escId}"`, "g"), `id="${pfx}_${id}"`)
      .replace(new RegExp(`url\\(#${escId}\\)`, "g"), `url(#${pfx}_${id})`)
      .replace(new RegExp(`(xlink:)?href="#${escId}"`, "g"), `$1href="#${pfx}_${id}"`);
  }
  return out;
};

export const loadIcon = (tool, mode, size, pfx) => {
  const pal = palette[mode];
  if (mode === "light" && (tool.icon === "react" || tool.logo === "react")) {
    const icon = si.siReact;
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${icon.path}" fill="${reactLight}"/></svg>`;
  }
  if (tool.logo && !tool.mono) {
    const fp = path.join(logosDir, `${tool.logo}.svg`);
    if (fs.existsSync(fp)) {
      const raw = fs.readFileSync(fp, "utf8");
      const vb = raw.match(/viewBox="([^"]+)"/)?.[1] || "0 0 128 128";
      const inner = namespaceSvg(raw.replace(/<\?xml[^>]*\?>/g, "").replace(/<\/?svg[^>]*>/g, ""), pfx);
      return `<svg viewBox="${vb}" width="${size}" height="${size}">${inner}</svg>`;
    }
  }
  const key = tool.icon ? iconKey(tool.icon) : "";
  const icon = key ? si[key] : null;
  if (icon) {
    const fill = tool.mono ? pal.text : tool.color || `#${icon.hex}`;
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${icon.path}" fill="${fill}"/></svg>`;
  }
  return null;
};

export const loadRawIconSvg = (slug, fill, preferSimple = false) => {
  if (!preferSimple) {
    const fp = path.join(logosDir, `${slug}.svg`);
    if (fs.existsSync(fp)) return fs.readFileSync(fp, "utf8");
  }
  const icon = si[iconKey(slug)];
  if (icon) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="160" height="160"><path d="${icon.path}" fill="${fill}"/></svg>`;
  const fp = path.join(logosDir, `${slug}.svg`);
  if (fs.existsSync(fp)) return fs.readFileSync(fp, "utf8");
  throw new Error(`Missing logo for ${slug}`);
};

export const loopOp = (name, start, end, outStart = 88, outEnd = 95, fromS = "opacity:0", toS = "opacity:1") =>
  `@keyframes ${name}{0%{${toS}}${start.toFixed(1)}%{${fromS}}${end.toFixed(1)}%,${outStart.toFixed(1)}%{${toS}}${outEnd.toFixed(1)}%{${fromS}}100%{${toS}}}`;

export const chrome = (pal, label, cmd, x = 32, y = 26, labelEnd = 180) =>
  `<rect x="${x}" y="${y}" width="14" height="14" rx="${dims.radius}" fill="${pal.greens[3]}"/><text class="lb" x="${x + 24}" y="${y + 15}">${esc(label)}</text><text class="cm" x="${labelEnd}" y="${y + 15}">${esc(cmd)}</text>`;

export const sampleData = (endDate = "2026-12-24") => {
  const r = rng(1337);
  const end = new Date(`${endDate}T00:00:00Z`);
  const days = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const v = r();
    let n = 0;
    let lv = "NONE";
    if (i >= 120 && i <= 133) {
      n = 3 + Math.floor(r() * 5);
      lv = n > 5 ? "THIRD_QUARTILE" : "SECOND_QUARTILE";
    } else if (i <= 2) {
      n = 2;
      lv = "FIRST_QUARTILE";
    } else if (v > 0.35) {
      n = 1 + Math.floor(r() * 7);
      lv = n >= 6 ? "FOURTH_QUARTILE" : n >= 4 ? "THIRD_QUARTILE" : n >= 2 ? "SECOND_QUARTILE" : "FIRST_QUARTILE";
    }
    days.push({ date: iso, contributionCount: n, contributionLevel: lv });
  }
  return {
    sample: true,
    window: "sample window",
    stats: { commits: 240, prs: 18, issues: 7, stars: 12, repos: 8 },
    languages: [
      { name: "JavaScript", size: 58 },
      { name: "TypeScript", size: 34 },
      { name: "CSS", size: 4 },
      { name: "Python", size: 3 },
      { name: "Other", size: 1 }
    ],
    totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
    days
  };
};

export const validData = (d) =>
  d &&
  typeof d === "object" &&
  d.stats &&
  typeof d.stats.commits === "number" &&
  typeof d.stats.prs === "number" &&
  Array.isArray(d.languages) &&
  Array.isArray(d.days) &&
  d.days.length > 0;

export const loadData = (cfg, strict) => {
  if (!fs.existsSync(dataPath)) {
    if (strict) {
      throw new Error("Strict mode: profile/data/github.json missing. Refusing to render Sample data.");
    }
    return sampleData(cfg.sampleEndDate || "2026-12-24");
  }
  const d = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  if (!validData(d)) {
    throw new Error("Invalid or incomplete profile/data/github.json.");
  }
  return { ...d, sample: false };
};

export const calcStreaks = (days) => {
  let maxLen = 0;
  let maxStart = "";
  let maxEnd = "";
  let run = 0;
  let rStart = "";
  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) rStart = d.date;
      run++;
      if (run >= maxLen) {
        maxLen = run;
        maxStart = rStart;
        maxEnd = d.date;
      }
    } else {
      run = 0;
    }
  }
  let curLen = 0;
  let curEnd = "";
  let curStart = "";
  let i = days.length - 1;
  if (i >= 0 && days[i].contributionCount === 0) i--;
  while (i >= 0 && days[i].contributionCount > 0) {
    if (!curEnd) curEnd = days[i].date;
    curStart = days[i].date;
    curLen++;
    i--;
  }
  return {
    cur: { len: curLen, start: curStart, end: curEnd },
    max: { len: maxLen, start: maxStart, end: maxEnd }
  };
};

export const lvIdx = (lv) => {
  if (lv === "FOURTH_QUARTILE") return 4;
  if (lv === "THIRD_QUARTILE") return 3;
  if (lv === "SECOND_QUARTILE") return 2;
  if (lv === "FIRST_QUARTILE") return 1;
  return 0;
};

export const largestRemainder = (items, total) => {
  const sum = items.reduce((s, x) => s + x.size, 0);
  if (!sum) return [];
  const raw = items.map((x) => {
    const exact = (x.size / sum) * total;
    return { ...x, n: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  const left = total - raw.reduce((s, x) => s + x.n, 0);
  const ord = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < left; i++) ord[i % ord.length].n++;
  return raw;
};
