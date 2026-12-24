import { dims, motion, palette, type } from "./tokens.mjs";
import { esc, fmtNum, fontCss, loopOp, save } from "./util.mjs";

export const renderStats = async (mode, d) => {
  const pal = palette[mode];
  const cols = [
    { k: "Commits", v: d.stats.commits || 0, cx: 88, fill: pal.greens[3] },
    { k: "PRs", v: d.stats.prs || 0, cx: 210, fill: pal.greens[2] },
    { k: "Issues", v: d.stats.issues || 0, cx: 316, fill: pal.greens[1] },
    { k: "Stars", v: d.stats.stars || 0, cx: 432, fill: pal.greens[2] },
    { k: "Repos", v: d.stats.repos || 0, cx: 544, fill: pal.greens[0] }
  ];
  const maxLog = Math.max(1, ...cols.map((c) => Math.log10(c.v + 1)));
  const maxBlocks = 7;
  const bw = 54;
  const bh = 26;
  const baseY = 352;
  const tag = d.sample ? "Sample data" : "past 12 mo";
  const allTxt = `stats${tag}${cols.map((c) => `${c.k}${fmtNum(c.v)}`).join("")}`;
  const fcss = await fontCss(allTxt, [400, 700]);

  const anims = [];
  const bars = cols
    .map((c, ci) => {
      const n = c.v <= 0 ? 0 : Math.max(1, Math.round((Math.log10(c.v + 1) / maxLog) * maxBlocks));
      const bx = c.cx - bw / 2;
      const sqs = [];
      for (let i = 0; i < n; i++) {
        const y = baseY - (i + 1) * (bh + dims.gap);
        const s = 2 + ci * 2.5 + i * 1.1;
        const cls = `b${ci}_${i}`;
        anims.push(loopOp(cls, s, s + 5, 88, 95, "opacity:0;transform:translateY(-20px)", "opacity:1;transform:translateY(0)") + `.${cls}{animation:${cls} 12s ${motion.ease} infinite}`);
        sqs.push(`<rect class="${cls}" x="${bx}" y="${y}" width="${bw}" height="${bh}" rx="${dims.radius}" fill="${c.fill}"/>`);
      }
      const numY = baseY - n * (bh + dims.gap) - 16;
      return `${sqs.join("")}<text class="vl" x="${c.cx}" y="${numY}" text-anchor="middle">${fmtNum(c.v)}</text><text class="kt" x="${c.cx}" y="394" text-anchor="middle">${c.k}</text>`;
    })
    .join("");

  save(
    `stats-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} 436" width="${dims.half}" height="436" role="img" aria-label="GitHub stats (${esc(tag)}): ${cols.map((c) => `${c.k} ${c.v}`).join(", ")}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.heading}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.vl{font:700 ${type.floor}px JM,monospace;fill:${pal.text}}
.kt{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){rect{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="628" height="434" rx="${dims.cardRadius}"/>
<rect x="28" y="34" width="18" height="18" rx="${dims.radius}" fill="${pal.greens[3]}"/>
<text class="lb" x="58" y="52">stats</text>
<text class="cm" x="602" y="52" text-anchor="end">${esc(tag)}</text>
<line x1="28" y1="${baseY}" x2="602" y2="${baseY}" stroke="${pal.tileBorder}" stroke-width="2"/>
${bars}
</svg>`
  );
};
