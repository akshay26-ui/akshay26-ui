import fs from "node:fs";
import path from "node:path";
import { esc, root } from "./util.mjs";

const pic = (name, alt, width, extra = "") =>
  `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg"><img alt="${esc(alt)}" src="./profile/cards/${name}-dark.svg" width="${width}"${extra}></picture>`;

const picMob = (name, alt, width, extra = "") =>
  `<picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="./profile/cards/${name}-mob-dark.svg"><source media="(max-width: 600px) and (prefers-color-scheme: light)" srcset="./profile/cards/${name}-mob-light.svg"><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg"><img alt="${esc(alt)}" src="./profile/cards/${name}-dark.svg" width="${width}"${extra}></picture>`;

export const writeReadme = (cfg) => {
  const projRows = [];
  for (let i = 0; i < cfg.projects.length; i += 4) {
    const slice = cfg.projects.slice(i, i + 4);
    projRows.push(
      `<p align="center">${slice
        .map((p, k) => {
          const href = p.live || `https://github.com/${cfg.user.username}/${p.repo}`;
          const num = String(i + k + 1).padStart(2, "0");
          const altTag = p.award ? "3rd place · IIT Roorkee" : p.tag;
          return `<a href="${href}">${picMob(`project-${p.symbol.toLowerCase()}`, `${num} ${p.name} — ${altTag}`, "25%", ' align="top"')}</a>`;
        })
        .join("")}</p>`
    );
  }

  const allItems = [...cfg.projects, ...(cfg.extraProjects || [])];
  const detailsList = allItems
    .map((p) => {
      const repoUrl = `https://github.com/${cfg.user.username}/${p.repo}`;
      const lnk = p.live ? `[Live](${p.live}) · [Repo](${repoUrl})` : `[Repo](${repoUrl})`;
      const tags = [];
      if (p.type && p.type !== "solo") tags.push(p.type);
      if (p.award) tags.push("3rd place");
      const badge = tags.length ? ` (${tags.join(" · ")})` : "";
      const role = p.type && p.type !== "solo" && p.role ? ` Role: ${p.role}.` : "";
      return `- **${p.name}**${badge} —${role} ${p.description} ${lnk}`;
    })
    .join("\n");

  const links = cfg.links
    .map((l) => `<a href="${l.url}">${pic(`links-${l.slug}`, l.label, "25%", ' align="top"')}</a>`)
    .join("");

  const nLangRepos = cfg.projects.filter((p) => p.type !== "contribution").length;
  const aboutAlt = `About ${cfg.user.fullName} — git log: ${cfg.about.commits.map((c) => `${c.message} (${c.date})`).join("; ")}`;

  const md = `<p align="center">${pic("header", `${cfg.user.fullName} — ${cfg.user.role}`, "100%")}</p>

<p align="center">${picMob("about", aboutAlt, "100%")}</p>

<p align="center">${picMob("stack", `Tech stack — ${cfg.stack.reduce((s, g) => s + g.tools.length, 0)} tools`, "100%")}</p>

<p align="center">${pic("project-heading", `Projects — ls ~/projects | head -n ${cfg.projects.length}`, "100%")}</p>

${projRows.join("\n\n")}

<details>
<summary>All links</summary>

${detailsList}

</details>

<p align="center">${pic("stats", "GitHub stats", "50%", ' align="top"')}${pic("languages", `Top languages across ${nLangRepos} project repos`, "50%", ' align="top"')}</p>

<p align="center">${pic("streak", "Contribution streak", "100%")}</p>

<p align="center">${picMob("garden", "Procedural git garden — L-system bonsai and isometric commit skyline", "100%")}</p>

<p align="center">${links}</p>

<p align="center">${pic("footer", "Dil Se Developer", "100%")}</p>
`;
  fs.writeFileSync(path.join(root, "README.md"), md);
};
