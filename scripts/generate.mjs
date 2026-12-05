#!/usr/bin/env node
// Builds every animated card in assets/ and refreshes the generated blocks in README.md.
//   node scripts/generate.mjs                 -> sample data (local preview)
//   GITHUB_TOKEN=... node scripts/generate.mjs -> live data
//   REQUIRE_LIVE=1 ...                         -> exit with an error instead of using sample data
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLive, loadSample } from './lib/data.mjs';
import { slug, esc } from './lib/util.mjs';
import { heroSvg, modelCardSvg, skillsSvg } from './lib/cards1.mjs';
import { trainingSvg, landscapeSvg, connectSvg } from './lib/cards2.mjs';
import { projectSvg, enrichProjects } from './lib/project.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const cfg = JSON.parse(readFileSync(join(ROOT, 'profile.config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const requireLive = process.env.REQUIRE_LIVE === '1';

// ---------- data ----------
let data;
if (token) {
  try {
    data = await loadLive(cfg.github, token);
    console.log(`Live data loaded for ${cfg.github}`);
  } catch (e) {
    console.error('Live fetch failed:', e.message);
    if (requireLive) process.exit(1); // keep the previous assets rather than overwrite them with samples
    console.error('Using sample data instead.');
    data = loadSample(cfg);
  }
} else {
  if (requireLive) {
    console.error('REQUIRE_LIVE=1 but no GITHUB_TOKEN is set.');
    process.exit(1);
  }
  console.log('No GITHUB_TOKEN found: using sample data.');
  data = loadSample(cfg);
}

// ---------- cards ----------
await enrichProjects(data, cfg, token);
mkdirSync(ASSETS, { recursive: true });
for (const f of readdirSync(ASSETS)) if (f.startsWith('project-')) rmSync(join(ASSETS, f));
const put = (name, svg) => writeFileSync(join(ASSETS, name), svg);

put('hero.svg', heroSvg(data, cfg));
put('model-card.svg', modelCardSvg(data, cfg));
put('skills.svg', skillsSvg(cfg));
const projectFiles = cfg.projects.map((p, i) => {
  const file = `project-${i + 1}-${slug(p.name)}.svg`;
  put(file, projectSvg(p, i, data, i === 0));
  return file;
});
put('training.svg', trainingSvg(data, cfg));
put('landscape.svg', landscapeSvg(data));
put('connect.svg', connectSvg(cfg));

writeFileSync(
  join(ASSETS, 'data.json'),
  JSON.stringify(
    {
      live: data.live,
      followers: data.followers,
      repositories: data.repoCount,
      stars: data.stars,
      languages: data.languages,
      lastPush: data.lastPush,
      contributionsLastYear: data.calendar.total,
      recentCommits: data.commits,
    },
    null,
    2
  ) + '\n'
);

// ---------- README ----------
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 12); // cache-buster for GitHub's image proxy
let readme = readFileSync(join(ROOT, 'README.md'), 'utf8');

const block = (name, inner) => {
  const re = new RegExp(`(<!-- ${name}:START -->)[\\s\\S]*?(<!-- ${name}:END -->)`);
  if (!re.test(readme)) throw new Error(`README.md is missing the ${name} markers`);
  readme = readme.replace(re, (_, a, b) => `${a}\n${inner}\n${b}`);
};

block(
  'HERO',
  `<img src="assets/hero.svg" width="100%" alt="${esc(cfg.name)}: ${esc(cfg.taglines.join(', '))}">`
);
block(
  'PROJECTS',
  cfg.projects
    .map((p, i) => {
      const url = p.url || (p.repo ? `https://github.com/${cfg.github}/${p.repo}` : '');
      const img = `<img src="assets/${projectFiles[i]}" width="100%" alt="${esc(p.name)}: ${esc(p.description || '')}">`;
      return `<div>${url ? `<a href="${esc(url)}">${img}</a>` : img}</div>`;
    })
    .join('\n')
);
block(
  'LINKS',
  `<p align="center">\n${cfg.links.map((l) => `  <a href="${esc(l.url)}">${esc(l.label)}</a>`).join('\n  &nbsp;|&nbsp;\n')}\n</p>`
);
readme = readme.replace(/assets\/([a-z0-9-]+\.svg)(\?v=\d+)?/g, (_, f) => `assets/${f}?v=${stamp}`);
writeFileSync(join(ROOT, 'README.md'), readme);

console.log(`Wrote ${7 + projectFiles.length - 1} cards and refreshed README.md (${data.live ? 'live' : 'sample'} data).`);