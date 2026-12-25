import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, save, sha, textW, wrap } from "./util.mjs";

const altSum = (cfg) => `About ${cfg.user.fullName} — git log: ${cfg.about.commits.map((c) => `${c.message} (${c.date})`).join("; ")}`;

const loopS = 14;

export const renderAboutMob = async (mode, cfg) => {
  const pal = palette[mode];
  const mSize = 22;
  const bSize = 24;
  const rows = cfg.about.commits.map((c, i) => ({
    ...c,
    hash: sha(`${c.message}:${c.date}`),
    head: i === 0,
    lines: wrap(c.message, 38)
  }));

  let y = 84;
  const lineStart = y - 8;
  const nodes = [];
  for (const [i, r] of rows.entries()) {
    nodes.push({ ...r, y, i });
    y += 30 + r.lines.length * 32 + 20;
  }
  const lineEnd = nodes[nodes.length - 1].y - 8;
  const h = y + 8;
  const railLen = Math.max(1, lineEnd - lineStart);
  const curX = Math.round(134 + textW("git log --graph", mSize) + 8);

  const txt = [
    "aboutgit log --graph(HEAD -> main)",
    ...nodes.flatMap((n) => [n.hash, n.date, ...n.lines])
  ].join("");
  const fcss = await fontCss(txt, [400, 500, 700]);

  const animCss = [
    `@keyframes rl{0%{stroke-dashoffset:${railLen}}26%,88%{stroke-dashoffset:0}95%,100%{stroke-dashoffset:${railLen}}}`,
    `@keyframes cur{0%,49%{opacity:1}50%,100%{opacity:0}}`,
    ...nodes.map((_, i) => {
      const s = 2 + i * 3.8;
      const e = s + 4.2;
      const dt = (s + 3.6).toFixed(1);
      return (
        `@keyframes n${i}{0%,${s.toFixed(1)}%{opacity:0;transform:scale(.7)} ${(s + 2).toFixed(1)}%,88%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.8)}}` +
        `@keyframes w${i}{0%,${s.toFixed(1)}%{clip-path:inset(0 100% 0 0);opacity:0} ${(s + 0.4).toFixed(1)}%{opacity:1}${e.toFixed(1)}%,88%{clip-path:inset(0 0 0 0);opacity:1}94%,100%{clip-path:inset(0 0 0 0);opacity:0}}` +
        `@keyframes t${i}{0%,${dt}%{opacity:0;transform:translateX(8px)}${(Number(dt) + 2.4).toFixed(1)}%,88%{opacity:1;transform:translateX(0)}94%,100%{opacity:0;transform:translateX(4px)}}` +
        `.nd${i}{animation:n${i} ${loopS}s ${motion.ease} infinite;transform-origin:33px ${nodes[i].y - 8}px}` +
        `.wp${i}{animation:w${i} ${loopS}s linear infinite}` +
        `.dt${i}{animation:t${i} ${loopS}s ${motion.ease} infinite}`
      );
    })
  ].join("");

  const logSvg = nodes
    .map((n, i) => {
      const node = n.head
        ? `<rect class="nd${i}" x="26" y="${n.y - 15}" width="14" height="14" rx="3" fill="${pal.card}" stroke="${pal.greens[3]}" stroke-width="2.5"/>`
        : `<rect class="nd${i}" x="26" y="${n.y - 15}" width="14" height="14" rx="3" fill="${pal.greens[3]}"/>`;
      const hashX = 56;
      const refX = Math.round(hashX + textW(n.hash, mSize) + 12);
      const ref = n.head ? `<text class="rf" x="${refX}" y="${n.y}">(HEAD -&gt; main)</text>` : "";
      const msg = n.lines
        .map((l, k) => `<text class="tx" x="${hashX}" y="${n.y + 32 + k * 32}">${esc(l)}</text>`)
        .join("");
      return `<g>${node}<g class="wp${i}"><text class="ha" x="${hashX}" y="${n.y}">${n.hash}</text>${ref}${msg}</g><text class="dt dt${i}" x="616" y="${n.y}" text-anchor="end">${esc(n.date)}</text></g>`;
    })
    .join("");

  save(
    `about-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} ${h}" width="${dims.half}" height="${h}" role="img" aria-label="${esc(altSum(cfg))}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${mSize}px JM,monospace;fill:${pal.muted}}
.ha{font:400 ${mSize}px JM,monospace;fill:${pal.muted}}
.rf{font:700 ${mSize}px JM,monospace;fill:${pal.greens[3]}}
.tx{font:500 ${bSize}px JM,monospace;fill:${pal.text}}
.dt{font:400 ${mSize}px JM,monospace;fill:${pal.muted}}
.cur{fill:${pal.greens[3]};animation:cur 1.05s steps(1,end) infinite}
.rl{stroke:${pal.greens[2]};stroke-width:3;stroke-dasharray:${railLen};stroke-dashoffset:0;animation:rl ${loopS}s ${motion.ease} infinite}
${animCss}
@media(prefers-reduced-motion:reduce){.rl,.cur,g,rect,text{animation:none!important;clip-path:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}.cur{opacity:.7!important}}
</style>
<rect class="card" x="1" y="1" width="638" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "about", "git log --graph", 24, 24, 134)}
<rect class="cur" x="${curX}" y="25" width="9" height="16" rx="1"/>
<line class="rl" x1="33" y1="${lineStart}" x2="33" y2="${lineEnd}"/>
${logSvg}
</svg>`
  );
};

export const renderAbout = async (mode, cfg) => {
  const pal = palette[mode];
  const rows = cfg.about.commits.map((c, i) => ({
    ...c,
    hash: sha(`${c.message}:${c.date}`),
    head: i === 0
  }));

  const rowStep = 44;
  const y0 = 96;
  const nodes = rows.map((r, i) => ({ ...r, y: y0 + i * rowStep, i }));
  const lineStart = y0 - 7;
  const lineEnd = nodes[nodes.length - 1].y - 7;
  const h = lineEnd + 46;
  const railLen = Math.max(1, lineEnd - lineStart);
  const curX = Math.round(146 + textW("git log --graph", type.meta) + 8);

  const txt = [
    "aboutgit log --graph(HEAD -> main)",
    ...nodes.flatMap((n) => [n.hash, n.date, n.message])
  ].join("");
  const fcss = await fontCss(txt, [400, 500, 700]);

  const animCss = [
    `@keyframes rl{0%{stroke-dashoffset:${railLen}}26%,88%{stroke-dashoffset:0}95%,100%{stroke-dashoffset:${railLen}}}`,
    `@keyframes cur{0%,49%{opacity:1}50%,100%{opacity:0}}`,
    ...nodes.map((n, i) => {
      const s = 2 + i * 3.8;
      const e = s + 4.4;
      const dt = (s + 3.6).toFixed(1);
      return (
        `@keyframes n${i}{0%,${s.toFixed(1)}%{opacity:0;transform:scale(.7)}${(s + 2).toFixed(1)}%,88%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(.8)}}` +
        `@keyframes w${i}{0%,${s.toFixed(1)}%{clip-path:inset(0 100% 0 0);opacity:0}${(s + 0.4).toFixed(1)}%{opacity:1}${e.toFixed(1)}%,88%{clip-path:inset(0 0 0 0);opacity:1}94%,100%{clip-path:inset(0 0 0 0);opacity:0}}` +
        `@keyframes t${i}{0%,${dt}%{opacity:0;transform:translateX(8px)}${(Number(dt) + 2.4).toFixed(1)}%,88%{opacity:1;transform:translateX(0)}94%,100%{opacity:0;transform:translateX(4px)}}` +
        `.nd${i}{animation:n${i} ${loopS}s ${motion.ease} infinite;transform-origin:42px ${n.y - 6}px}` +
        `.wp${i}{animation:w${i} ${loopS}s linear infinite}` +
        `.dt${i}{animation:t${i} ${loopS}s ${motion.ease} infinite}`
      );
    })
  ].join("");

  const logSvg = nodes
    .map((n, i) => {
      const node = n.head
        ? `<rect class="nd${i}" x="35" y="${n.y - 13}" width="14" height="14" rx="3" fill="${pal.card}" stroke="${pal.greens[3]}" stroke-width="2.5"/>`
        : `<rect class="nd${i}" x="35" y="${n.y - 13}" width="14" height="14" rx="3" fill="${pal.greens[3]}"/>`;
      const hashX = 68;
      const hashEnd = hashX + textW(n.hash, type.meta);
      const refStr = "(HEAD -> main)";
      const refX = Math.round(hashEnd + 14);
      const ref = n.head ? `<text class="rf" x="${refX}" y="${n.y}">${esc(refStr)}</text>` : "";
      const msgX = Math.round(n.head ? refX + textW(refStr, type.meta) + 16 : hashEnd + 20);
      return `<g>${node}<g class="wp${i}"><text class="ha" x="${hashX}" y="${n.y}">${n.hash}</text>${ref}<text class="tx" x="${msgX}" y="${n.y}">${esc(n.message)}</text></g><text class="dt dt${i}" x="1248" y="${n.y}" text-anchor="end">${esc(n.date)}</text></g>`;
    })
    .join("");

  save(
    `about-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="${esc(altSum(cfg))}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.ha{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.rf{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tx{font:500 ${type.body}px JM,monospace;fill:${pal.text}}
.dt{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.cur{fill:${pal.greens[3]};animation:cur 1.05s steps(1,end) infinite}
.rl{stroke:${pal.greens[2]};stroke-width:2.5;stroke-dasharray:${railLen};stroke-dashoffset:0;animation:rl ${loopS}s ${motion.ease} infinite}
${animCss}
@media(prefers-reduced-motion:reduce){.rl,.cur,g,rect,text{animation:none!important;clip-path:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}.cur{opacity:.7!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "about", "git log --graph", 32, 24, 146)}
<rect class="cur" x="${curX}" y="26" width="9" height="15" rx="1"/>
<line class="rl" x1="42" y1="${lineStart}" x2="42" y2="${lineEnd}"/>
${logSvg}
</svg>`
  );
};
