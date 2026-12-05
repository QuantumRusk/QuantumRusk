// Project cards (In [3]). Right side = pipeline diagram + live repo vitals.
import { C, esc, trunc, rng, ago, wrap, mix } from './util.mjs';
import { doc, cell } from './frame.mjs';

const API = 'https://api.github.com';

// Weekly commit counts for each project's repo (GitHub's "participation" stats).
// Quietly skips anything that is missing or still being computed by GitHub.
export async function enrichProjects(data, cfg, token) {
  data.activity = {};
  for (const p of cfg.projects) {
    if (!p.repo) continue;
    if (!data.live) {
      const R = rng('activity:' + p.repo);
      data.activity[p.repo] = Array.from({ length: 26 }, () => Math.round(R() * R() * 9));
      continue;
    }
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(`${API}/repos/${cfg.github}/${p.repo}/stats/participation`, {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'ml-profile-readme',
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.status === 200) {
          const j = await res.json();
          if (Array.isArray(j.all)) data.activity[p.repo] = j.all.slice(-26);
          break;
        }
        if (res.status !== 202) break; // 202 = GitHub is still computing; wait and retry
        await new Promise((r) => setTimeout(r, 2500));
      }
    } catch {
      /* no activity chart for this project */
    }
  }
}

export function projectSvg(p, i, d, showLabel) {
  const H = 124;
  const RX = 520, RW = 352; // right panel

  // ---- left: name, description, tags ----
  const desc = wrap(p.description || '', 56, 2);
  const descSvg = desc.map((t, n) => `<text class="sans" x="92" y="${58 + n * 18}" font-size="13" fill="${C.muted}">${esc(t)}</text>`).join('');
  let cx = 92;
  const chips = (p.tags || []).slice(0, 4).map((t) => {
    const label = trunc(t, 14);
    const w = Math.round(label.length * 6.6 + 18);
    const s = `<rect x="${cx}" y="90" width="${w}" height="20" rx="10" fill="${C.node}" stroke="${C.border}"/><text class="mono" x="${cx + w / 2}" y="104" text-anchor="middle" font-size="11" fill="${C.cyan}">${esc(label)}</text>`;
    cx += w + 8;
    return s;
  }).join('');

  // ---- right top: pipeline ----
  const steps = (p.pipeline || []).slice(0, 4);
  const D = 4.5, T = 5; // dot travel time, loop length
  let flow = '';
  if (steps.length >= 2) {
    const N = steps.length, gap = 18, w = (RW - (N - 1) * gap) / N, cy = 44, h = 30;
    const maxc = Math.max(5, Math.floor((w - 8) / 6.1));
    steps.forEach((s, k) => {
      const x = RX + k * (w + gap);
      const center = x + w / 2;
      const delay = Math.max(0, ((center - RX) / RW) * D - 0.15);
      const last = k === N - 1;
      flow += `<rect class="pn" x="${x.toFixed(1)}" y="${cy - h / 2}" width="${w.toFixed(1)}" height="${h}" rx="8" style="animation-delay:${delay.toFixed(2)}s"/>
<text class="mono" x="${center.toFixed(1)}" y="${cy + 4}" text-anchor="middle" font-size="10" fill="${last ? C.amberSoft : C.text}">${esc(trunc(s, maxc))}</text>`;
      if (!last) {
        const a = x + w + 3, b = x + w + gap - 3;
        flow += `<path d="M${a.toFixed(1)},${cy} H${(b - 5).toFixed(1)}" stroke="${C.dim}" stroke-width="1.4"/><path d="M${b.toFixed(1)},${cy} l-6,-3.5 v7 z" fill="${C.dim}"/>`;
      }
    });
    flow += `<g><circle cx="${RX}" cy="${cy}" r="12" fill="url(#pglow)"/><circle cx="${RX}" cy="${cy}" r="3.6" fill="${C.amber}"/><animateMotion dur="${T}s" repeatCount="indefinite" path="M0,0 H${RW}" keyPoints="0;1;1" keyTimes="0;${(D / T).toFixed(3)};1" calcMode="linear"/></g>`;
  }

  // ---- right bottom: live repo vitals ----
  const repo = p.repo && d.repos[p.repo];
  const act = p.repo && d.activity && d.activity[p.repo];
  let vitals = '';
  const base = 108;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const repoText = repo ? `${plural(repo.stars, 'star')}, pushed ${ago(repo.pushedAt)} ago` : '';
  if (act && act.length) {
    const bw = 5, g = 2;
    const max = Math.max(1, ...act);
    const sum = act.reduce((a, b) => a + b, 0);
    act.forEach((v, k) => {
      const bh = v === 0 ? 2 : Math.max(3, Math.round((v / max) * 24));
      vitals += `<rect class="sb" x="${RX + k * (bw + g)}" y="${base - bh}" width="${bw}" height="${bh}" rx="1.5" fill="${v === 0 ? C.border : C.cyan}" style="animation-delay:${(k * 0.03).toFixed(2)}s"/>`;
    });
    const tx = RX + act.length * (bw + g) + 14;
    vitals += `<text class="mono" x="${tx}" y="${base - 16}" font-size="10.5" fill="${C.text}">${plural(sum, 'commit')}, ${act.length} weeks</text>`;
    if (repoText) vitals += `<text class="mono" x="${tx}" y="${base}" font-size="10.5" fill="${C.muted}">${esc(repoText)}</text>`;
  } else if (repoText) {
    vitals += `<text class="mono" x="${RX}" y="${base}" font-size="10.5" fill="${C.muted}">${esc(repoText)}</text>`;
  }

  const lit = mix(C.node, C.amber, 0.28);
  const css = `.pn{fill:${C.node};stroke:${C.cyan};stroke-opacity:.6;stroke-width:1.2;transform-box:fill-box;transform-origin:center;animation:pact ${T}s ease-out infinite}
@keyframes pact{0%{fill:${C.node};stroke:${C.cyan};transform:scale(1)}7%{fill:${lit};stroke:${C.amber};transform:scale(1.06)}26%,100%{fill:${C.node};stroke:${C.cyan};transform:scale(1)}}
.sb{transform-box:fill-box;transform-origin:center bottom;animation:sgrow .8s cubic-bezier(.2,.7,.2,1) both}
@keyframes sgrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}`;
  const defs = `<radialGradient id="pglow"><stop offset="0" stop-color="${C.amber}" stop-opacity=".6"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>`;

  const body = `${cell(3, H, showLabel)}
<text class="sans" x="92" y="34" font-size="18" font-weight="700" fill="${C.text}">${esc(trunc(p.name, 30))}</text>
${descSvg}${chips}${flow}${vitals}`;
  return doc({
    w: 900, h: H, css, defs, body,
    title: `Project: ${p.name}`,
    desc: `${p.name}. ${p.description || ''} ${steps.length ? 'Pipeline: ' + steps.join(' to ') + '. ' : ''}${(p.tags || []).join(', ')}`.trim(),
  });
}