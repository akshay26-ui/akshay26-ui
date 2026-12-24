import { dims, motion, palette, type } from "./tokens.mjs";
import { esc, fontCss, largestRemainder, loopOp, save } from "./util.mjs";

export const renderLanguages = async (mode, d, cfg) => {
  const pal = palette[mode];
  const shades = pal.langShades;
  const nRepos = d.langReposCount || cfg.projects.filter((p) => p.type !== "contribution").length;
  const label = `across ${nRepos} project repos`;
  const tag = d.sample ? "Sample data" : label;
  const rawSrc = (d.languages || []).filter((l) => l.size > 0);

  let list = [];
  if (rawSrc.length) {
    const top = rawSrc.slice(0, 4);
    const restSize = rawSrc.slice(4).reduce((s, x) => s + x.size, 0);
    if (restSize > 0) top.push({ name: "Other", size: restSize });
    list = largestRemainder(top, 100).filter((l) => l.n > 0);
    const sum = list.reduce((s, x) => s + x.n, 0);
    if (list.length && sum !== 100) list[0].n += 100 - sum;
  }

  const grid = [];
  list.forEach((l, li) => {
    for (let k = 0; k < l.n; k++) grid.push(shades[li % shades.length]);
  });
  while (grid.length < 100) grid.push(pal.empty);

  const cell = 19;
  const pitch = cell + dims.gap;
  const gx0 = 28;
  const gy0 = 76;
  const anims = [];
  const sqs = grid
    .slice(0, 100)
    .map((fill, i) => {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const x = gx0 + col * pitch;
      const y = gy0 + row * pitch;
      return `<rect class="d${col + row}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${dims.radius}" fill="${fill}"/>`;
    })
    .join("");
  for (let d2 = 0; d2 <= 18; d2++) {
    const s = 2 + d2 * 1.1;
    anims.push(loopOp(`g${d2}`, s, s + 4, 88, 95, "opacity:0;transform:scale(0.6)", "opacity:1;transform:scale(1)") + `.d${d2}{animation:g${d2} 12s ${motion.ease} infinite;transform-box:fill-box;transform-origin:center}`);
  }

  const legend = list.length
    ? list
        .map((l, i) => {
          const ly = 104 + i * 42;
          const nm = l.name.length > 10 ? `${l.name.slice(0, 9)}.` : l.name;
          return `<rect class="sw" x="278" y="${ly - 16}" width="18" height="18" rx="${dims.radius}" fill="${shades[i % shades.length]}"/><text class="nm" x="308" y="${ly}">${esc(nm)}</text><text class="pc" x="602" y="${ly}" text-anchor="end">${l.n}%</text>`;
        })
        .join("")
    : `<text class="nm" x="288" y="186">No data</text>`;

  const txt = `languages${tag}No data${list.map((l) => `${l.name}${l.n}%`).join("")}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `languages-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} 332" width="${dims.half}" height="332" role="img" aria-label="Top languages ${esc(label)}">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.caption}px JM,monospace;fill:${pal.muted}}
.nm{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
.pc{font:700 ${type.caption}px JM,monospace;fill:${pal.text}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){rect{animation:none!important}}
</style>
<g transform="translate(10,0)">
<rect class="card" x="1" y="1" width="628" height="330" rx="${dims.cardRadius}"/>
<rect x="24" y="24" width="14" height="14" rx="${dims.radius}" fill="${pal.greens[3]}"/>
<text class="lb" x="48" y="39">languages</text>
<text class="cm" x="606" y="39" text-anchor="end">${esc(tag)}</text>
${sqs}
${legend}
</g>
</svg>`
  );
};
