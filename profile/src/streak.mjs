import { dims, palette, type } from "./tokens.mjs";
import { calcStreaks, chrome, esc, fontCss, lvIdx, save } from "./util.mjs";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const buildSnakePath = (grid, wCount) => {
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const key = (x, y) => `${x},${y}`;
  const remain = new Set();
  for (let x = 0; x < wCount; x++) {
    for (let y = 0; y < 7; y++) {
      if (grid[x]?.[y]?.lv > 0) remain.add(key(x, y));
    }
  }
  const path = [{ x: 0, y: 0 }];
  let cx = 0;
  let cy = 0;
  remain.delete(key(cx, cy));

  const bfs = (sx, sy) => {
    const q = [{ x: sx, y: sy }];
    const prev = new Map([[key(sx, sy), null]]);
    let qi = 0;
    while (qi < q.length) {
      const cur = q[qi++];
      if (remain.has(key(cur.x, cur.y))) {
        const seg = [];
        let p = cur;
        while (p && !(p.x === sx && p.y === sy)) {
          seg.push(p);
          p = prev.get(key(p.x, p.y));
        }
        return seg.reverse();
      }
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || nx >= wCount || ny < 0 || ny >= 7) continue;
        const nk = key(nx, ny);
        if (prev.has(nk)) continue;
        prev.set(nk, cur);
        q.push({ x: nx, y: ny });
      }
    }
    return null;
  };

  while (remain.size > 0 && path.length < 480) {
    const seg = bfs(cx, cy);
    if (!seg || !seg.length) break;
    for (const pt of seg) {
      path.push(pt);
      remain.delete(key(pt.x, pt.y));
    }
    cx = seg[seg.length - 1].x;
    cy = seg[seg.length - 1].y;
  }
  return path;
};

export const renderStreak = async (mode, d) => {
  const pal = palette[mode];
  const st = calcStreaks(d.days || []);
  const tag = d.sample ? "Sample data" : "past 12 mo";
  const weeks = [];
  for (let i = 0; i < (d.days || []).length; i += 7) weeks.push(d.days.slice(i, i + 7));
  const wCount = Math.max(1, weeks.length);
  const cell = Math.floor((1216 - (wCount - 1) * dims.gap) / wCount);
  const pitch = cell + dims.gap;
  const gx0 = Math.round((dims.full - (wCount * pitch - dims.gap)) / 2);
  const gridW = wCount * pitch - dims.gap;
  const mY = 82;
  const gy0 = 96;
  const quiet =
    mode === "dark"
      ? [pal.empty, "#14290C", "#265211", "#468908", pal.greens[3]]
      : [pal.empty, "#D8ECC7", "#ACD68A", "#4FA81C", pal.greens[3]];

  const grid = weeks.map((w) =>
    w.map((day) => ({
      day,
      lv: lvIdx(day.contributionLevel),
      inMax: st.max.len > 0 && day.date >= st.max.start && day.date <= st.max.end
    }))
  );

  const path = buildSnakePath(grid, wCount);
  const eatAt = new Map();
  const nSteps = Math.max(1, path.length - 1);
  const eatSpan = 0.82;
  const dur = 18;
  for (let i = 0; i < path.length; i++) {
    const k = `${path[i].x},${path[i].y}`;
    if (!eatAt.has(k)) eatAt.set(k, (i / nSteps) * eatSpan);
  }

  const mLabels = [];
  let prevM = -1;
  let lastX = -100;
  for (let w = 0; w < weeks.length; w++) {
    const dt = weeks[w][0]?.date;
    if (!dt) continue;
    const m = Number(dt.slice(5, 7)) - 1;
    const x = gx0 + w * pitch;
    if (m !== prevM && x - lastX >= 68) {
      mLabels.push(`<text class="mo" x="${x}" y="${mY}">${months[m]}</text>`);
      prevM = m;
      lastX = x;
    }
  }

  const rects = [];
  const staticRects = [];
  for (let w = 0; w < weeks.length; w++) {
    for (let r = 0; r < weeks[w].length; r++) {
      const { lv, inMax } = grid[w][r];
      const x = gx0 + w * pitch;
      const y = gy0 + r * pitch;
      const stroke = inMax ? ` stroke="${pal.text}" stroke-width="1.5"` : "";
      const base = `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${dims.radius}" fill="${quiet[lv]}"${stroke}/>`;
      staticRects.push(base);
      const et = eatAt.get(`${w},${r}`);
      if (lv > 0 && et !== undefined) {
        const t1 = Math.max(0.001, Math.min(0.89, et)).toFixed(4);
        rects.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${dims.radius}" fill="${quiet[lv]}"${stroke}>` +
            `<animate attributeName="fill" calcMode="discrete" values="${quiet[lv]};${quiet[0]};${quiet[lv]}" keyTimes="0;${t1};0.92" dur="${dur}s" repeatCount="indefinite"/>` +
          `</rect>`
        );
      } else {
        rects.push(base);
      }
    }
  }

  const snkSegs = [];
  const segCount = Math.min(5, path.length);
  const ktSnake = path.map((_, i) => ((i / nSteps) * eatSpan).toFixed(3)).concat("1");
  for (let s = 0; s < segCount; s++) {
    const vals = path
      .map((_, i) => {
        const pt = path[Math.max(0, i - s)];
        return `${gx0 + pt.x * pitch} ${gy0 + pt.y * pitch}`;
      })
      .concat(`${gx0 + path[Math.max(0, path.length - 1 - s)].x * pitch} ${gy0 + path[Math.max(0, path.length - 1 - s)].y * pitch}`);
    const sz = s === 0 ? cell : Math.max(8, cell - s * 1.4);
    const off = ((cell - sz) / 2).toFixed(1);
    const opVals = `0;1;1;0;0`;
    const opKt = `0;0.01;${eatSpan.toFixed(3)};${(eatSpan + 0.025).toFixed(3)};1`;
    const eyes =
      s === 0
        ? `<rect x="${(off * 1 + sz * 0.22).toFixed(1)}" y="${(off * 1 + sz * 0.25).toFixed(1)}" width="3" height="3" rx="1" fill="${pal.card}"/><rect x="${(off * 1 + sz * 0.62).toFixed(1)}" y="${(off * 1 + sz * 0.25).toFixed(1)}" width="3" height="3" rx="1" fill="${pal.card}"/>`
        : "";
    snkSegs.push(
      `<g opacity="0"><animate attributeName="opacity" values="${opVals}" keyTimes="${opKt}" dur="${dur}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="${vals.join(";")}" keyTimes="${ktSnake.join(";")}" dur="${dur}s" repeatCount="indefinite"/><rect x="${off}" y="${off}" width="${sz.toFixed(1)}" height="${sz.toFixed(1)}" rx="${s === 0 ? 5 : 4}" fill="${pal.snake[s]}"/>${eyes}</g>`
    );
  }
  const snakeGroup = `<g class="snk">${snkSegs.reverse().join("")}</g>`;

  const barY = gy0 + 7 * pitch + 14;
  const barSvg = `<rect class="snk" x="${gx0}" y="${barY}" width="${gridW}" height="6" rx="3" fill="${pal.empty}"/><rect class="snk" x="${gx0}" y="${barY}" width="0" height="6" rx="3" fill="${pal.greens[3]}"><animate attributeName="width" values="0;${gridW};${gridW};0" keyTimes="0;${eatSpan.toFixed(3)};0.90;1" dur="${dur}s" repeatCount="indefinite"/></rect>`;

  const statY = barY + 40;
  const h = statY + 86;
  const curRng = st.cur.len ? `${st.cur.start.slice(5)} → ${st.cur.end.slice(5)}` : "none";
  const maxRng = st.max.len ? `${st.max.start.slice(5)} → ${st.max.end.slice(5)}` : "none";
  const total = d.totalContributions || 0;
  const txt = `streak${tag}${months.join("")}Total${total}past 12 moCurrent${st.cur.len} days${curRng}Longest${st.max.len} days${maxRng}none`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `streak-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="Contribution streak (${esc(tag)}): ${total} total, ${st.cur.len} current, ${st.max.len} longest">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.mo{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.vl{font:700 32px JM,monospace;fill:${pal.text}}
.ac{font:700 32px JM,monospace;fill:${pal.greens[3]}}
.kl{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.dt{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.sg{display:none}
@media(prefers-reduced-motion:reduce){.sa,.snk{display:none!important}.sg{display:inline!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "streak", tag, 32, 24, 174)}
${mLabels.join("")}
<g class="sg">${staticRects.join("")}</g>
<g class="sa">${rects.join("")}${snakeGroup}${barSvg}</g>
<text class="kl" x="215" y="${statY}" text-anchor="middle">Total</text>
<text class="vl" x="215" y="${statY + 38}" text-anchor="middle">${total}</text>
<text class="dt" x="215" y="${statY + 66}" text-anchor="middle">past 12 mo</text>
<line x1="426" y1="${statY - 14}" x2="426" y2="${statY + 68}" stroke="${pal.tileBorder}" stroke-width="2"/>
<text class="kl" x="640" y="${statY}" text-anchor="middle">Current</text>
<text class="ac" x="640" y="${statY + 38}" text-anchor="middle">${st.cur.len} days</text>
<text class="dt" x="640" y="${statY + 66}" text-anchor="middle">${esc(curRng)}</text>
<line x1="854" y1="${statY - 14}" x2="854" y2="${statY + 68}" stroke="${pal.tileBorder}" stroke-width="2"/>
<text class="kl" x="1065" y="${statY}" text-anchor="middle">Longest</text>
<text class="vl" x="1065" y="${statY + 38}" text-anchor="middle">${st.max.len} days</text>
<text class="dt" x="1065" y="${statY + 66}" text-anchor="middle">${esc(maxRng)}</text>
</svg>`
  );
};
