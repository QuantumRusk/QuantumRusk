// Loads the numbers the cards display.
//  - With a token (GitHub Actions provides one) it reads live data from GitHub.
//  - Without a token it uses clearly-labelled sample data so you can preview locally.
import { rng, ago } from './util.mjs';

const API = 'https://api.github.com';

async function gh(path, token, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ml-profile-readme',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`GitHub ${path} -> ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

const QUERY = `
query($login: String!) {
  user(login: $login) {
    name
    login
    location
    followers { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        url
        stargazerCount
        pushedAt
        languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

export async function loadLive(login, token) {
  const gql = await gh('/graphql', token, {
    method: 'POST',
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  if (gql.errors) throw new Error('GraphQL: ' + JSON.stringify(gql.errors).slice(0, 300));
  const u = gql.data?.user;
  if (!u) throw new Error(`GitHub user "${login}" not found`);

  const repos = u.repositories.nodes || [];
  const totals = {};
  for (const r of repos)
    for (const e of r.languages?.edges || []) totals[e.node.name] = (totals[e.node.name] || 0) + e.size;
  const sum = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
  const languages = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, size]) => ({ name, pct: Math.round((size / sum) * 100) }));

  const cal = u.contributionsCollection.contributionCalendar;
  const weeks = cal.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));

  // Recent commits: ask the 4 most recently pushed repos for their latest commits by this user.
  const commits = [];
  for (const r of repos.slice(0, 4)) {
    try {
      const list = await gh(`/repos/${login}/${r.name}/commits?author=${login}&per_page=4`, token);
      for (const c of list)
        commits.push({
          date: c.commit.author.date,
          repo: r.name,
          msg: (c.commit.message || '').split('\n')[0],
        });
    } catch {
      /* a repo with no commits or restricted access just contributes nothing */
    }
  }
  commits.sort((a, b) => new Date(b.date) - new Date(a.date));

  const repoMap = {};
  for (const r of repos) repoMap[r.name] = { stars: r.stargazerCount, pushedAt: r.pushedAt, url: r.url };

  return {
    live: true,
    name: u.name || u.login,
    login: u.login,
    location: u.location || '',
    followers: u.followers.totalCount,
    repoCount: u.repositories.totalCount,
    stars: repos.reduce((a, r) => a + r.stargazerCount, 0),
    languages,
    lastPush: repos[0]?.pushedAt || null,
    repos: repoMap,
    calendar: { total: cal.totalContributions, weeks },
    commits: commits.slice(0, 10).map((c) => ({ ...c, ago: ago(c.date) })),
  };
}

// ---------- sample data (deterministic) ----------
export function loadSample(cfg) {
  const R = rng('sample:' + cfg.github);
  const now = Date.now();
  const weeks = [];
  const start = new Date(now - 52 * 7 * 86400000);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  let total = 0;
  for (let w = 0; w < 53; w++) {
    const burst = 0.25 + 0.75 * Math.abs(Math.sin(w / 5.5 + R() * 0.4)) * (w > 18 && w < 31 ? 0.35 : 1);
    const days = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + (w * 7 + d) * 86400000);
      if (date.getTime() > now) continue;
      const count = R() < 0.42 ? 0 : Math.round(R() * R() * 14 * burst);
      total += count;
      days.push({ date: date.toISOString().slice(0, 10), count });
    }
    if (days.length) weeks.push(days);
  }
  const hours = (h) => new Date(now - h * 3600000).toISOString();
  const msgs = [
    ['tiny-gpt', 'add layer norm before attention', 3],
    ['tiny-gpt', 'fix causal mask off-by-one', 9],
    ['digit-vision', 'log val accuracy each epoch', 30],
    ['rag-notes', 'chunk by heading, not by length', 52],
    ['rag-notes', 'cache embeddings on disk', 77],
    ['sentiment-lstm', 'swap GloVe for fastText vectors', 120],
    ['digit-vision', 'augment with random affine', 180],
    ['sentiment-lstm', 'early stopping on val loss', 240],
    ['tiny-gpt', 'seed everything for repeat runs', 300],
    ['route-optimizer', 'A* with learned heuristic', 400],
  ];
  return {
    live: false,
    name: cfg.name,
    login: cfg.github,
    location: '',
    followers: 16,
    repoCount: 11,
    stars: 2,
    languages: [
      { name: 'Python', pct: 54 },
      { name: 'TypeScript', pct: 24 },
      { name: 'Jupyter Notebook', pct: 11 },
      { name: 'C++', pct: 7 },
      { name: 'HTML', pct: 4 },
    ],
    lastPush: hours(3),
    repos: {},
    calendar: { total, weeks },
    commits: msgs.map(([repo, msg, h]) => ({ repo, msg, date: hours(h), ago: ago(hours(h)) })),
  };
}
