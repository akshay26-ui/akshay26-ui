import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, loopOp, save, sha, wrap } from "./util.mjs";

export const renderAboutMob = async (mode, cfg) => {
  const pal = palette[mode];
  const intro = wrap(cfg.about.intro, 40);
  const rows = cfg.about.commits.map((c, i) => ({
    ...c,
    hash: sha(`${c.message}:${c.date}`),
    head: i === 0,
    lines: wrap(c.message, 38)
  }));

  let y = 74 + intro.length * 32 + 24;
  const lineStart = y - 8;
  const nodes = [];
  for (const [i, r] of rows.entries()) {
    nodes.push({ ...r, y, i });
    y += 30 + r.lines.length * 32 + 20;
  }
  const lineEnd = nodes[nodes.length - 1].y - 8;
  const h = y + 8;
  const railLen = Math.max(1, lineEnd - lineStart);

  const txt = [
    "aboutgit log --graph(HEAD -> main)",
    ...intro,
    ...nodes.flatMap((n) => [n.hash, n.date, ...n.lines])
  ].join("");
  const fcss = await fontCss(txt, [400, 700]);

  const introSvg = intro
    .map((l, i) => `<text class="in" x="24" y="${76 + i * 32}">${esc(l)}</text>`)
    .join("");

  const animCss = [
    `@keyframes rl{0%{stroke-dashoffset:0}2%{stroke-dashoffset:${railLen}}22%,88%{stroke-dashoffset:0}95%{stroke-dashoffset:${railLen}}100%{stroke-dashoffset:0}}`,
    ...nodes.map((_, i) =>
      loopOp(`a${i}`, 3 + i * 4, 10 + i * 4, 88, 95, "opacity:0;transform:translateX(-6px)", "opacity:1;transform:translateX(0)") +
      `.a${i}{animation:a${i} 12s ${motion.ease} infinite}`
    )
  ].join("");

  const logSvg = nodes
    .map((n, i) => {
      const node = n.head
        ? `<rect x="26" y="${n.y - 16}" width="16" height="16" rx="3" fill="${pal.card}" stroke="${pal.greens[3]}" stroke-width="3"/>`
        : `<rect x="26" y="${n.y - 16}" width="16" height="16" rx="3" fill="${pal.greens[3]}"/>`;
      const ref = n.head ? `<text class="rf" x="164" y="${n.y}">(HEAD -&gt; main)</text>` : "";
      const msg = n.lines
        .map((l, k) => `<text class="tx" x="58" y="${n.y + 32 + k * 32}">${esc(l)}</text>`)
        .join("");
      return `<g class="a${i}">${node}<text class="ha" x="58" y="${n.y}">${n.hash}</text>${ref}<text class="dt" x="616" y="${n.y}" text-anchor="end">${esc(n.date)}</text>${msg}</g>`;
    })
    .join("");

  save(
    `about-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} ${h}" width="${dims.half}" height="${h}" role="img" aria-label="About ${esc(cfg.user.fullName)} — git log">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.in{font:400 ${type.body}px JM,monospace;fill:${pal.text}}
.ha{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.rf{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tx{font:400 ${type.body}px JM,monospace;fill:${pal.text}}
.dt{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.rl{stroke:${pal.greens[2]};stroke-width:3;stroke-dasharray:${railLen};stroke-dashoffset:0;animation:rl 12s ${motion.ease} infinite}
${animCss}
@media(prefers-reduced-motion:reduce){.rl,g{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="638" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "about", "git log --graph", 24, 24, 152)}
${introSvg}
<line class="rl" x1="34" y1="${lineStart}" x2="34" y2="${lineEnd}"/>
${logSvg}
</svg>`
  );
};

export const renderAbout = async (mode, cfg) => {
  const pal = palette[mode];
  const intro = wrap(cfg.about.intro, 78);
  const rows = cfg.about.commits.map((c, i) => ({
    ...c,
    hash: sha(`${c.message}:${c.date}`),
    head: i === 0,
    lines: wrap(c.message, 74)
  }));

  let y = 78 + intro.length * 32 + 28;
  const lineStart = y - 8;
  const nodes = [];
  for (const [i, r] of rows.entries()) {
    nodes.push({ ...r, y, i });
    y += 30 + r.lines.length * 30 + 18;
  }
  const lineEnd = nodes[nodes.length - 1].y - 8;
  const h = y + 10;
  const railLen = Math.max(1, lineEnd - lineStart);

  const txt = [
    "aboutgit log --graph(HEAD -> main)",
    ...intro,
    ...nodes.flatMap((n) => [n.hash, n.date, ...n.lines])
  ].join("");
  const fcss = await fontCss(txt, [400, 700]);

  const introSvg = intro
    .map((l, i) => `<text class="in" x="32" y="${80 + i * 32}">${esc(l)}</text>`)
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
        ? `<rect x="34" y="${n.y - 16}" width="16" height="16" rx="3" fill="${pal.card}" stroke="${pal.greens[3]}" stroke-width="3"/>`
        : `<rect x="34" y="${n.y - 16}" width="16" height="16" rx="3" fill="${pal.greens[3]}"/>`;
      const ref = n.head ? `<text class="rf" x="180" y="${n.y}">(HEAD -&gt; main)</text>` : "";
      const msg = n.lines
        .map((l, k) => `<text class="tx" x="72" y="${n.y + 30 + k * 30}">${esc(l)}</text>`)
        .join("");
      return `<g class="a${i}">${node}<text class="ha" x="72" y="${n.y}">${n.hash}</text>${ref}<text class="dt" x="1248" y="${n.y}" text-anchor="end">${esc(n.date)}</text>${msg}</g>`;
    })
    .join("");

  save(
    `about-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="About ${esc(cfg.user.fullName)} — git log">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.in{font:400 ${type.body}px JM,monospace;fill:${pal.text}}
.ha{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.rf{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tx{font:400 ${type.body}px JM,monospace;fill:${pal.text}}
.dt{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.rl{stroke:${pal.greens[2]};stroke-width:3;stroke-dasharray:${railLen};stroke-dashoffset:0;animation:rl 12s ${motion.ease} infinite}
${animCss}
@media(prefers-reduced-motion:reduce){.rl,g{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "about", "git log --graph", 32, 24, 166)}
${introSvg}
<line class="rl" x1="42" y1="${lineStart}" x2="42" y2="${lineEnd}"/>
${logSvg}
</svg>`
  );
};
