import { dims, motion, palette, type } from "./tokens.mjs";
import { esc, fmtNum, fontCss, loopOp, save } from "./util.mjs";

export const renderStats = async (mode, d, cfg) => {
  const pal = palette[mode];
  const cols = [
    { k: "Public commits", w: "past 12 mo", v: d.stats.commits || 0, cx: 122, fill: pal.greens[3] },
    { k: "Pull requests", w: "past 12 mo", v: d.stats.prs || 0, cx: 324, fill: pal.greens[2] },
    { k: "Projects", w: "all-time", v: cfg.projects.length, cx: 514, fill: pal.greens[1] }
  ];
  const maxLog = Math.max(1, ...cols.map((c) => Math.log10(c.v + 1)));
  const maxBlocks = 7;
  const bw = 56;
  const bh = 18;
  const baseY = 250;
  const tag = d.sample ? "Sample data" : "";
  const allTxt = `stats${tag}${cols.map((c) => `${c.k}${c.w}${fmtNum(c.v)}`).join("")}`;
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
        anims.push(loopOp(cls, s, s + 5, 88, 95, "opacity:0;transform:translateY(-14px)", "opacity:1;transform:translateY(0)") + `.${cls}{animation:${cls} 12s ${motion.ease} infinite}`);
        sqs.push(`<rect class="${cls}" x="${bx}" y="${y}" width="${bw}" height="${bh}" rx="${dims.radius}" fill="${c.fill}"/>`);
      }
      const numY = baseY - n * (bh + dims.gap) - 12;
      return `${sqs.join("")}<text class="vl" x="${c.cx}" y="${numY}" text-anchor="middle">${fmtNum(c.v)}</text><text class="kt" x="${c.cx}" y="282" text-anchor="middle">${c.k}</text><text class="wd" x="${c.cx}" y="308" text-anchor="middle">${c.w}</text>`;
    })
    .join("");

  const tagEl = tag ? `<text class="cm" x="606" y="39" text-anchor="end">${esc(tag)}</text>` : "";

  save(
    `stats-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} 332" width="${dims.half}" height="332" role="img" aria-label="GitHub stats: ${cols.map((c) => `${c.k} ${c.v} (${c.w})`).join(", ")}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.vl{font:700 ${type.meta}px JM,monospace;fill:${pal.text}}
.kt{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
.wd{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){rect{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="628" height="330" rx="${dims.cardRadius}"/>
<rect x="24" y="24" width="14" height="14" rx="${dims.radius}" fill="${pal.greens[3]}"/>
<text class="lb" x="48" y="39">stats</text>
${tagEl}
<line x1="24" y1="${baseY}" x2="606" y2="${baseY}" stroke="${pal.tileBorder}" stroke-width="2"/>
${bars}
</svg>`
  );
};
