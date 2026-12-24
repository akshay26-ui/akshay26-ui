import { dims, motion, palette, type } from "./tokens.mjs";
import { chrome, esc, fontCss, loadIcon, loopOp, save } from "./util.mjs";

export const renderStack = async (mode, cfg) => {
  const pal = palette[mode];
  const groups = Object.fromEntries(cfg.stack.map((g) => [g.category, g.tools]));
  const total = cfg.stack.reduce((s, g) => s + g.tools.length, 0);

  const pad = 40;
  const inner = dims.full - pad * 2;
  const tGap = 12;
  const th = 126;
  const lblH = 44;
  const rowGap = 30;
  const secGap = 28;
  const headH = 88;

  const drawRow = (label, tools, x0, availW, y0, idxRef) => {
    const count = tools.length;
    const tw = Math.floor((availW - tGap * (count - 1)) / count);
    const out = [`<text class="ct" x="${x0}" y="${y0 + 30}">${esc(label)}</text>`];
    const anim = [];
    for (let i = 0; i < count; i++) {
      const t = tools[i];
      const tx = x0 + i * (tw + tGap);
      const ty = y0 + lblH;
      const k = idxRef.i++;
      const s = 2 + k * 0.8;
      const cx = tx + tw / 2;
      const cy = ty + th / 2;
      anim.push(
        loopOp(`f${k}`, s, s + 6, 88, 95, "opacity:0;transform:scaleX(0.15)", "opacity:1;transform:scaleX(1)") +
        `.t${k}{animation:f${k} 12s ${motion.ease} infinite;transform-origin:${cx}px ${cy}px}`
      );
      const ic = loadIcon(t, mode, 48, `s${k}_${mode}`);
      const glyph = ic ? `<g transform="translate(${tx + Math.round((tw - 48) / 2)},${ty + 18})">${ic}</g>` : "";
      const name = t.short || t.name;
      out.push(`<g class="tl t${k}"><rect class="tb" x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="${dims.tileRadius}"/>${glyph}<text class="nm" x="${cx}" y="${ty + 104}" text-anchor="middle">${esc(name)}</text></g>`);
    }
    return { svg: out.join(""), anim: anim.join("") };
  };

  const idxRef = { i: 0 };
  const rows = [];
  const anims = [];
  let y = headH;

  const pushFull = (label, tools) => {
    const r = drawRow(label, tools, pad, inner, y, idxRef);
    rows.push(r.svg);
    anims.push(r.anim);
    y += lblH + th + rowGap;
  };
  const pushPair = (l1, t1, l2, t2, ratio) => {
    const n1 = t1.length;
    const n2 = t2.length;
    const wTot = inner - secGap;
    const r = ratio ?? n1 / (n1 + n2);
    const w1 = Math.floor(wTot * r);
    const w2 = wTot - w1;
    const r1 = drawRow(l1, t1, pad, w1, y, idxRef);
    const r2 = drawRow(l2, t2, pad + w1 + secGap, w2, y, idxRef);
    rows.push(r1.svg + r2.svg);
    anims.push(r1.anim + r2.anim);
    y += lblH + th + rowGap;
  };

  pushFull("Frontend", groups.Frontend || []);
  pushPair("Backend", groups.Backend || [], "Database", groups.Database || [], 0.5);
  pushPair("Languages", groups.Languages || [], "Tools", groups.Tools || [], 0.52);
  pushFull("Design", groups.Design || []);
  const h = y - rowGap + 36;

  const txt = `stack${total} tools${cfg.stack.flatMap((c) => [c.category, ...c.tools.map((t) => t.short || t.name)]).join("")}`;
  const fcss = await fontCss(txt, [400, 700]);

  save(
    `stack-${mode}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.full} ${h}" width="${dims.full}" height="${h}" role="img" aria-label="Tech stack — ${total} tools">
<style>${fcss}
.card{fill:${pal.card};stroke:${pal.border};stroke-width:2}
.lb{font:700 ${type.heading}px JM,monospace;fill:${pal.text}}
.cm{font:400 ${type.floor}px JM,monospace;fill:${pal.muted}}
.ct{font:700 ${type.floor}px JM,monospace;fill:${pal.greens[3]}}
.tb{fill:${pal.tile};stroke:${pal.tileBorder};stroke-width:1.5}
.nm{font:400 ${type.caption}px JM,monospace;fill:${pal.text}}
${anims.join("")}
@media(prefers-reduced-motion:reduce){.tl{animation:none!important}}
</style>
<rect class="card" x="1" y="1" width="${dims.full - 2}" height="${h - 2}" rx="${dims.cardRadius}"/>
${chrome(pal, "stack", `${total} tools`, pad, 34, 214)}
${rows.join("")}
</svg>`
  );
};
