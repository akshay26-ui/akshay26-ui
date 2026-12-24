import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, loopOp, save, sha, wrap } from "./util.mjs";

export const renderAbout = async (mode, cfg) => {
  const pal = palette[mode];
  const intro = wrap(cfg.about.intro, 56);
  const rows = cfg.about.commits.map((c, i) => ({
    ...c,
    hash: sha(`${c.message}:${c.date}`),
    head: i === 0,
    lines: wrap(c.message, 58)
  }));

  let y = 112 + intro.length * 42 + 34;
  const lineStart = y - 8;
  const nodes = [];
  for (const [i, r] of rows.entries()) {
    nodes.push({ ...r, y, i });
    y += 42 + r.lines.length * 40 + 26;
  }
  const lineEnd = nodes[nodes.length - 1].y - 8;
  const h = y + 16;
  const railLen = Math.max(1, lineEnd - lineStart);

  const txt = [
    "aboutgit log --graph(HEAD -> main)",
    ...intro,
    ...nodes.flatMap((n) => [n.hash, n.date, ...n.lines])
  ].join("");
  const fcss = await fontCss(txt, [400, 700]);

  const introSvg = intro
    .map((l, i) => `<text class="in" x="44" y="${108 + i * 42}">${esc(l)}</text>`)
    .join("");

  const animCss = [
    `@keyframes rl{0%{stroke-dashoffset:0}2%{stroke-dashoffset:${railLen}}22%,88%{stroke-dashoffset:0}95%{stroke-dashoffset:${railLen}}100%{stroke-dashoffset:0}}`,
    ...nodes.map((_, i) =>
      loopOp(`a${i}`, 3 + i * 4, 10 + i * 4, 88, 95, "opacity:0;transform:translateX(-8px)", "opacity:1;transform:translateX(0)") +
      `.a${i}{animation:a${i} 12s ${motion.ease} infinite}`
    )
  ].join("");

  const logSvg = nodes
    .map((n, i) => {
      const node = n.head
        ? `<rect x="46" y="${n.y - 20}" width="22" height="22" rx="4" fill="${pal.card}" stroke="${pal.greens[3]}" stroke-width="3.5"/>`
        : `<rect x="46" y="${n.y - 20}" width="22" height="22" rx="4" fill="${pal.greens[3]}"/>`;
      const ref = n.head ? `<text class="rf" x="262" y="${n.y}">(HEAD -&gt; main)</text>` : "";
      const msg = n.lines
        .map((l, k) => `<text class="tx" x="98" y="${n.y + 42 + k * 40}">${esc(l)}</text>`)
        .join("");
      return `<g class="a${i}">${node}<text class="ha" x="98" y="${n.y}">${n.hash}</text>${ref}<text class="dt" x="1236" y="${n.y}" text-anchor="end">${esc(n.date)}</text>${msg}</g>`;
    })
    .join("");

  save(
    `about-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="About ${esc(cfg.user.fullName)} — git log">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.heading}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
.in{font:400 ${type.floor}px JM,monospace;fill:${pal.text}}
.ha{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
.rf{font:700 ${type.floor}px JM,monospace;fill:${pal.greens[3]}}
.tx{font:400 ${type.floor}px JM,monospace;fill:${pal.text}}
.dt{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
.rl{stroke:${pal.greens[2]};stroke-width:3.5;stroke-dasharray:${railLen};stroke-dashoffset:0;animation:rl 12s ${motion.ease} infinite}
${animCss}
@media(prefers-reduced-motion:reduce){.rl,g{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "about", "git log --graph", 44, 34, 214)}
${introSvg}
<line class="rl" x1="57" y1="${lineStart}" x2="57" y2="${lineEnd}"/>
${logSvg}
</svg>`
  );
};
