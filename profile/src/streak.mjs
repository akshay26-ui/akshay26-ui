import { dims, motion, palette, type } from "./tokens.mjs";
import { calcStreaks, chrome, esc, fontCss, loopOp, lvIdx, save } from "./util.mjs";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const renderStreak = async (mode, d) => {
  const pal = palette[mode];
  const st = calcStreaks(d.days || []);
  const tag = d.sample ? "Sample data" : "past 12 mo";
  const weeks = [];
  for (let i = 0; i < (d.days || []).length; i += 7) weeks.push(d.days.slice(i, i + 7));
  const wCount = Math.max(1, weeks.length);
  const cell = Math.floor((1192 - (wCount - 1) * dims.gap) / wCount);
  const pitch = cell + dims.gap;
  const gx0 = Math.round((dims.full - (wCount * pitch - dims.gap)) / 2);
  const mY = 112;
  const gy0 = 128;
  const quiet = mode === "dark" ? [pal.empty, "#14260A", "#254B0B", "#468908", pal.greens[3]] : [pal.empty, "#E2F2D3", "#B9DE97", "#4FA81C", pal.greens[3]];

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
  const anims = [];
  let maxIdx = 0;
  for (let w = 0; w < weeks.length; w++) {
    for (let r = 0; r < weeks[w].length; r++) {
      const day = weeks[w][r];
      const inMax = st.max.len > 0 && day.date >= st.max.start && day.date <= st.max.end;
      const lv = lvIdx(day.contributionLevel);
      const x = gx0 + w * pitch;
      const y = gy0 + r * pitch;
      if (inMax) {
        const s = 6 + maxIdx * 0.9;
        const cls = `k${maxIdx++}`;
        anims.push(loopOp(cls, s, s + 4, 88, 95, `opacity:.3;fill:${quiet[1]}`, `opacity:1;fill:${quiet[4]}`) + `.${cls}{animation:${cls} 12s ${motion.ease} infinite}`);
        rects.push(`<rect class="${cls}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${dims.radius}" fill="${quiet[4]}" stroke="${pal.text}" stroke-width="1.5"/>`);
      } else {
        rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${dims.radius}" fill="${quiet[lv]}"/>`);
      }
    }
  }

  const statY = gy0 + 7 * pitch + 58;
  const h = statY + 122;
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
.lb{font:700 ${type.heading}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
.mo{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.vl{font:700 44px JM,monospace;fill:${pal.text}}
.ac{font:700 44px JM,monospace;fill:${pal.greens[3]}}
.kl{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
.dt{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){rect{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "streak", tag, 44, 34, 214)}
${mLabels.join("")}
${rects.join("")}
<text class="kl" x="215" y="${statY}" text-anchor="middle">Total</text>
<text class="vl" x="215" y="${statY + 52}" text-anchor="middle">${total}</text>
<text class="dt" x="215" y="${statY + 90}" text-anchor="middle">past 12 mo</text>
<line x1="426" y1="${statY - 22}" x2="426" y2="${statY + 96}" stroke="${pal.tileBorder}" stroke-width="2"/>
<text class="kl" x="640" y="${statY}" text-anchor="middle">Current</text>
<text class="ac" x="640" y="${statY + 52}" text-anchor="middle">${st.cur.len} days</text>
<text class="dt" x="640" y="${statY + 90}" text-anchor="middle">${esc(curRng)}</text>
<line x1="854" y1="${statY - 22}" x2="854" y2="${statY + 96}" stroke="${pal.tileBorder}" stroke-width="2"/>
<text class="kl" x="1065" y="${statY}" text-anchor="middle">Longest</text>
<text class="vl" x="1065" y="${statY + 52}" text-anchor="middle">${st.max.len} days</text>
<text class="dt" x="1065" y="${statY + 90}" text-anchor="middle">${esc(maxRng)}</text>
</svg>`
  );
};
