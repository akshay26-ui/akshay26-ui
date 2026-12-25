import fs from "node:fs";
import path from "node:path";
import { loadData, outDir, root } from "./src/util.mjs";
import { renderHeader } from "./src/header.mjs";
import { renderAbout, renderAboutMob } from "./src/about.mjs";
import { renderStack, renderStackMob } from "./src/stack.mjs";
import { renderProject, renderProjectHeading, renderProjectMob } from "./src/projects.mjs";
import { renderStats } from "./src/stats.mjs";
import { renderLanguages } from "./src/languages.mjs";
import { renderStreak } from "./src/streak.mjs";
import { renderGarden, renderGardenMob } from "./src/garden.mjs";
import { renderLink } from "./src/links.mjs";
import { renderFooter } from "./src/footer.mjs";
import { writeReadme } from "./src/readme.mjs";
import { writePreview } from "./src/preview.mjs";

const cfg = JSON.parse(fs.readFileSync(path.join(root, "profile/config.json"), "utf8"));
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const headerOnly = args.includes("--header-only");
const keepActivity = args.includes("--keep-activity");
const stillsArg = args.find((a) => a.startsWith("--stills="));
const stillsDir = stillsArg ? stillsArg.slice(9) : null;

const main = async () => {
  const data = keepActivity ? { sample: false } : loadData(cfg, strict);
  if (!headerOnly && !keepActivity) {
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });
  }
  for (const mode of ["dark", "light"]) {
    const info = await renderHeader(mode, cfg, { stillsDir });
    if (headerOnly) {
      console.log(`header-${mode}.svg: ${info.bytes} B`);
      continue;
    }
    await renderAbout(mode, cfg);
    await renderAboutMob(mode, cfg);
    await renderStack(mode, cfg);
    await renderStackMob(mode, cfg);
    await renderProjectHeading(mode, cfg);
    for (let i = 0; i < cfg.projects.length; i++) {
      await renderProject(mode, cfg.projects[i], i);
      await renderProjectMob(mode, cfg.projects[i], i);
    }
    if (!keepActivity) {
      await renderStats(mode, data, cfg);
      await renderLanguages(mode, data, cfg);
      await renderStreak(mode, data);
      await renderGarden(mode, data, cfg);
      await renderGardenMob(mode, data, cfg);
    } else if (!fs.existsSync(path.join(outDir, `garden-${mode}.svg`)) || args.includes("--render-garden")) {
      const gData = loadData(cfg, false);
      await renderGarden(mode, gData, cfg);
      await renderGardenMob(mode, gData, cfg);
    }
    for (let i = 0; i < cfg.links.length; i++) await renderLink(mode, cfg.links[i], i);
    await renderFooter(mode);
  }
  if (!headerOnly) {
    writeReadme(cfg);
    writePreview(cfg);
    const files = fs.readdirSync(outDir).filter((f) => f.endsWith(".svg"));
    console.log(`Rendered ${files.length} SVGs (${keepActivity ? "kept activity SVGs" : data.sample ? "Sample data" : "real data"}) and wrote README.md`);
  }
};

await main();
