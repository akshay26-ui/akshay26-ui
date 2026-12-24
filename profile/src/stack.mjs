import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, loadIcon, loopOp, save } from "./util.mjs";

export const renderStackMob = async (mode, cfg) => {
  const pal = palette[mode];
  const groups = cfg.stack;
  const total = groups.reduce((s, g) => s + g.tools.length, 0);
  const sub = `ls ~/stack | wc -l ${total}`;

  const pad = 24;
  const inner = dims.half - pad * 2;
  const tGap = 10;
  const th = 98;
  const lblH = 34;
  const rowGap = 20;
  const headH = 68;
  const idxRef = { i: 0 };
  const rows = [];
  const anims = [];
  let y = headH;

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    if (gi > 0) {
      rows.push(`<line x1="${pad}" y1="${y - 10}" x2="${dims.half - pad}" y2="${y - 10}" stroke="${pal.tileBorder}" stroke-width="1"/>`);
    }
    const tools = g.tools;
    const perRow = tools.length === 6 ? 3 : tools.length === 5 ? 3 : tools.length;
    rows.push(`<text class="ct" x="${pad}" y="${y + 23}">${esc(g.category)}</text>`);
    y += lblH;
    for (let start = 0; start < tools.length; start += perRow) {
      const chunk = tools.slice(start, start + perRow);
      const count = chunk.length;
      const tw = Math.floor((inner - tGap * (count - 1)) / count);
      for (let i = 0; i < count; i++) {
        const t = chunk[i];
        const tx = pad + i * (tw + tGap);
        const k = idxRef.i++;
        const s = 2 + k * 0.8;
        const cx = tx + tw / 2;
        const cy = y + th / 2;
        anims.push(
          loopOp(`f${k}`, s, s + 6, 88, 95, "opacity:0;transform:scale(0.92)", "opacity:1;transform:scale(1)") +
          `.t${k}{animation:f${k} 12s ${motion.ease} infinite;transform-origin:${cx}px ${cy}px}`
        );
        const ic = loadIcon(t, mode, 36, `m${k}_${mode}`);
        const glyph = ic ? `<g transform="translate(${tx + Math.round((tw - 36) / 2)},${y + 15})">${ic}</g>` : "";
        const name = t.short || t.name;
        rows.push(`<g class="tl t${k}"><rect class="tb" x="${tx}" y="${y}" width="${tw}" height="${th}" rx="${dims.tileRadius}"/>${glyph}<text class="nm" x="${cx}" y="${y + 80}" text-anchor="middle">${esc(name)}</text></g>`);
      }
      y += th + (start + perRow < tools.length ? tGap : 0);
    }
    y += rowGap;
  }
  const h = y - rowGap + 24;

  const txt = `stack${sub}${groups.flatMap((c) => [c.category, ...c.tools.map((t) => t.short || t.name)]).join("")}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `stack-mob-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.half} ${h}" width="${dims.half}" height="${h}" role="img" aria-label="Tech stack — ${total} tools">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.ct{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tb{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.nm{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){.tl{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="638" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "stack", sub, pad, 24, 152)}
${rows.join("")}
</svg>`
  );
};

export const renderStack = async (mode, cfg) => {
  const pal = palette[mode];
  const groups = cfg.stack;
  const total = groups.reduce((s, g) => s + g.tools.length, 0);
  const sub = `ls ~/stack | wc -l ${total}`;

  const pad = 32;
  const x0 = 190;
  const tGap = 10;
  const tw = 168;
  const th = 112;
  const rowPad = 14;
  const rowStep = th + rowPad * 2;
  const headH = 68;

  const rows = [];
  const anims = [];
  let k = 0;
  let y = headH;

  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi];
    if (gi > 0) {
      rows.push(`<line x1="${pad}" y1="${y}" x2="${dims.full - pad}" y2="${y}" stroke="${pal.tileBorder}" stroke-width="1"/>`);
    }
    const ty = y + rowPad;
    const midY = ty + Math.round(th / 2) + 7;
    rows.push(`<text class="ct" x="${pad}" y="${midY}">${esc(g.category)}</text>`);
    for (let i = 0; i < g.tools.length; i++) {
      const t = g.tools[i];
      const tx = x0 + i * (tw + tGap);
      const s = 2 + k * 0.85;
      const cx = tx + tw / 2;
      const cy = ty + th / 2;
      anims.push(
        loopOp(`f${k}`, s, s + 5.5, 88, 95, "opacity:0;transform:scale(0.92)", "opacity:1;transform:scale(1)") +
        `.t${k}{animation:f${k} 12s ${motion.ease} infinite;transform-origin:${cx}px ${cy}px}`
      );
      const ic = loadIcon(t, mode, 44, `s${k}_${mode}`);
      const glyph = ic ? `<g transform="translate(${tx + Math.round((tw - 44) / 2)},${ty + 18})">${ic}</g>` : "";
      const name = t.short || t.name;
      rows.push(`<g class="tl t${k}"><rect class="tb" x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${dims.tileRadius}"/>${glyph}<text class="nm" x="${cx}" y="${ty + 90}" text-anchor="middle">${esc(name)}</text></g>`);
      k++;
    }
    y += rowStep;
  }
  const h = y + 18;

  const txt = `stack${sub}${groups.flatMap((c) => [c.category, ...c.tools.map((t) => t.short || t.name)]).join("")}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `stack-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="Tech stack — ${total} tools">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.title}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.meta}px JM,monospace;fill:${pal.muted}}
.ct{font:700 ${type.meta}px JM,monospace;fill:${pal.greens[3]}}
.tb{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.nm{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){.tl{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "stack", sub, pad, 24, 166)}
${rows.join("")}
</svg>`
  );
};
