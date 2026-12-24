import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const cfg = JSON.parse(fs.readFileSync(path.join(root, "profile/config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN;
const isCi = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";

if (!token) {
  if (isCi) {
    console.error("CI requires GITHUB_TOKEN; aborting so existing cards stay untouched.");
    process.exit(1);
  }
  console.log("No GITHUB_TOKEN set; skipping fetch (cards will use Sample data).");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "akshay26-ui-profile"
  },
  body: JSON.stringify({ query, variables: { login: cfg.user.username } })
});

if (!res.ok) {
  console.error(`GitHub API HTTP ${res.status}: ${await res.text()}`);
  process.exit(1);
}

const json = await res.json();
if (json.errors?.length) {
  console.error("GitHub GraphQL errors:", JSON.stringify(json.errors));
  process.exit(1);
}

const u = json.data?.user;
if (!u || !u.repositories?.nodes || !u.contributionsCollection?.contributionCalendar?.weeks?.length) {
  console.error("Incomplete GitHub GraphQL response; aborting.");
  process.exit(1);
}

const repos = u.repositories.nodes;
const stars = repos.reduce((s, r) => s + (r.stargazerCount || 0), 0);
const langMap = new Map();
for (const r of repos) {
  for (const e of r.languages?.edges || []) {
    const n = e.node.name;
    const prev = langMap.get(n) || { name: n, color: e.node.color || "#7FFF00", size: 0 };
    prev.size += e.size;
    langMap.set(n, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
const c = u.contributionsCollection;
const days = c.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
if (!days.length) {
  console.error("Empty contribution calendar; aborting.");
  process.exit(1);
}

const data = {
  fetchedAt: new Date().toISOString(),
  username: cfg.user.username,
  followers: u.followers.totalCount,
  stats: {
    commits: c.totalCommitContributions,
    prs: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    stars,
    repos: u.repositories.totalCount
  },
  window: "past 12 months (public)",
  reposWindow: "all-time public non-fork",
  totalContributions: c.contributionCalendar.totalContributions,
  languages,
  days
};

const outDir = path.join(root, "profile/data");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "github.json"), JSON.stringify(data, null, 2));
console.log(`Saved profile/data/github.json (${days.length} days, ${languages.length} languages, ${repos.length} non-fork repos).`);
