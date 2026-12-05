import { C, LANG_COLORS, esc, trunc, clamp, rng, mix, ago, wrap } from './util.mjs';
import { doc, cell } from './frame.mjs';

/* ------------------------------------------------------------------ */
/* Hero: a small neural network does one forward pass; its output is   */
/* the name. This is the only looping "big" motion on the page.        */
/* ------------------------------------------------------------------ */
export function heroSvg(d, cfg) {
  const W = 900, H = 300, cy = 150, gap = 0.8, T = 6;
  const R = rng('hero:' + cfg.name);
  const layers = [4, 6, 6, 4];
  const lx = [64, 160, 256, 352];
  const out = [444, cy];
  const step = 40;
  const pos = layers.map((n, j) => Array.from({ length: n }, (_, i) => [lx[j], cy + (i - (n - 1) / 2) * step]));
  const seg = (a, b) => `M${a[0]},${a[1]} L${b[0]},${b[1]}`;

  let edges = '', sigs = '', nodes = '';
  for (let j = 0; j < layers.length - 1; j++) {
    const n2 = pos[j + 1].length;
    for (const a of pos[j]) for (const b of pos[j + 1]) edges += `<path d="${seg(a, b)}"/>`;
    const picks = new Set();
    while (picks.size < 7) picks.add(Math.floor(R() * pos[j].length * n2));
    for (const idx of picks) {
      const a = pos[j][Math.floor(idx / n2)], b = pos[j + 1][idx % n2];
      sigs += `<path class="sig" pathLength="100" d="${seg(a, b)}" style="animation-delay:${(j * gap + R() * 0.1).toFixed(2)}s"/>`;
    }
  }
  for (const a of pos[3]) {
    edges += `<path d="${seg(a, out)}"/>`;
    sigs += `<path class="sig" pathLength="100" d="${seg(a, out)}" style="animation-delay:${(3 * gap).toFixed(2)}s"/>`;
  }
  const toText = [[out[0] + 12, cy], [488, cy]];
  edges += `<path d="${seg(...toText)}"/>`;
  sigs += `<path class="sig" pathLength="100" d="${seg(...toText)}" style="animation-delay:${(4 * gap).toFixed(2)}s"/>`;

  pos.forEach((layer, j) =>
    layer.forEach((p, i) => {
      nodes += `<circle class="nd" cx="${p[0]}" cy="${p[1]}" r="7" style="animation-delay:${(j * gap + i * 0.03).toFixed(2)}s"/>`;
    })
  );
  nodes += `<circle class="nd" cx="${out[0]}" cy="${out[1]}" r="11" style="animation-delay:${(4 * gap).toFixed(2)}s"/>`;
  nodes += `<circle class="ring" cx="${out[0]}" cy="${out[1]}" r="11" style="animation-delay:${(4 * gap).toFixed(2)}s"/>`;

  const labels = [['x', lx[0]], ['h1', lx[1]], ['h2', lx[2]], ['h3', lx[3]], ['y', out[0]]]
    .map(([t, x]) => `<text class="mono" x="${x}" y="${H - 24}" text-anchor="middle" font-size="11" fill="${C.dim}">${t}</text>`)
    .join('');

  // name + rotating tagline typed by a clip that grows (SMIL, so it works in every browser)
  const name = cfg.name;
  const fs = Math.round(clamp(380 / ((name.length + 2) * 0.58), 26, 42));
  const tl = (cfg.taglines || ['machine learning']).slice(0, 4);
  const N = tl.length, per = 5.5, TT = N * per, cw = 9.6;
  let clips = '', typing = '';
  tl.forEach((t, i) => {
    const w = Math.round(t.length * cw);
    const a = i / N;
    const te = a + (t.length * 0.05) / TT;
    const b = (i + 1) / N - 0.015;
    const f = (n) => n.toFixed(4);
    const kt = i === 0 ? `0;${f(te)};1` : `0;${f(a)};${f(te)};1`;
    const wv = i === 0 ? `0;${w};${w}` : `0;0;${w};${w}`;
    const xv = i === 0 ? `500;${500 + w};${500 + w}` : `500;500;${500 + w};${500 + w}`;
    const ov = i === 0 ? ['1;0', `0;${f(b)}`] : ['0;1;0', `0;${f(a)};${f(b)}`];
    clips += `<clipPath id="tc${i}"><rect x="500" y="160" width="${w}" height="26"><animate attributeName="width" values="${wv}" keyTimes="${kt}" dur="${TT}s" repeatCount="indefinite"/></rect></clipPath>`;
    typing += `<g opacity="${i === 0 ? 1 : 0}"><animate attributeName="opacity" calcMode="discrete" values="${ov[0]}" keyTimes="${ov[1]}" dur="${TT}s" repeatCount="indefinite"/>
<text class="mono" x="500" y="178" font-size="16" fill="${C.text}" clip-path="url(#tc${i})">${esc(t)}</text>
<g class="blink"><rect x="${500 + w}" y="163" width="8" height="18" fill="${C.amber}"><animate attributeName="x" values="${xv}" keyTimes="${kt}" dur="${TT}s" repeatCount="indefinite"/></rect></g></g>`;
  });

  const status = d.live ? (d.lastPush ? `last push ${ago(d.lastPush)} ago` : 'no pushes yet') : 'sample data';
  const css = `
.edges path{fill:none;stroke:${C.grid};stroke-width:1}
.sig{fill:none;stroke:${C.amber};stroke-width:1.6;stroke-linecap:round;stroke-dasharray:22 100;stroke-dashoffset:22;opacity:0;animation:fire ${T}s linear infinite}
@keyframes fire{0%{stroke-dashoffset:22;opacity:1}14%{stroke-dashoffset:-100;opacity:1}14.1%,100%{stroke-dashoffset:-100;opacity:0}}
.nd{fill:${C.node};stroke:${C.cyan};stroke-opacity:.65;stroke-width:1.5;transform-box:fill-box;transform-origin:center;animation:act ${T}s ease-out infinite}
@keyframes act{0%{fill:${C.node};stroke:${C.cyan};transform:scale(1)}5%{fill:${C.amber};stroke:${C.amber};transform:scale(1.3)}22%,100%{fill:${C.node};stroke:${C.cyan};transform:scale(1)}}
.ring{fill:none;stroke:${C.amber};stroke-width:1.5;opacity:0;transform-box:fill-box;transform-origin:center;animation:ring ${T}s ease-out infinite}
@keyframes ring{0%{opacity:.85;transform:scale(1)}30%{opacity:0;transform:scale(2.6)}100%{opacity:0;transform:scale(2.6)}}
.live{animation:live 2s ease-in-out infinite}
@keyframes live{0%,100%{opacity:1}50%{opacity:.3}}
.blink{animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}`;

  const defs = `
<pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${C.border}"/></pattern>
<radialGradient id="halo"><stop offset="0" stop-color="${C.amber}" stop-opacity=".22"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>
${clips}`;

  const body = `
<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="16" fill="url(#panel)" stroke="${C.border}"/>
<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="16" fill="url(#dots)" opacity=".55"/>
<circle cx="${out[0]}" cy="${out[1]}" r="130" fill="url(#halo)"/>
<g class="edges">${edges}</g>
<g>${sigs}</g>
<g>${nodes}</g>
${labels}
<text class="sans" x="500" y="138" font-size="${fs}" font-weight="700" fill="${C.text}"><tspan fill="${C.dim}"># </tspan>${esc(name)}</text>
${typing}
<circle class="live" cx="505" cy="214" r="4" fill="${C.amber}"/>
<text class="mono" x="518" y="218" font-size="12" fill="${C.muted}">${esc(status)}</text>
<text class="mono" x="500" y="242" font-size="12" fill="${C.dim}">${d.repoCount} repositories, ${d.stars} stars, ${d.followers} followers</text>`;

  return doc({
    w: W, h: H, css, defs, body,
    title: `${name}: machine learning profile`,
    desc: `Animated neural network whose output is the name ${name}. Rotating taglines: ${tl.join('; ')}.`,
  });
}

/* ------------------------------------------------------------------ */
/* In [1]: model card written as the Python dict it would be           */
/* ------------------------------------------------------------------ */
export function modelCardSvg(d, cfg) {
  const H = 296;
  const langs = d.languages.slice(0, 2).map((l) => l.name).join(', ') || 'Python';
  const rows = [
    ['name', 's', cfg.name],
    ['architecture', 's', langs],
    ['trained_on', 's', cfg.education],
    ['repositories', 'n', d.repoCount],
    ['stars', 'n', d.stars],
    ['followers', 'n', d.followers],
    ['location', 's', d.location || cfg.location || 'unknown'],
    ['status', 's', cfg.status],
  ];
  let code = `<text class="mono" x="96" y="40" font-size="14"><tspan fill="${C.cyan}">model_card</tspan><tspan fill="${C.dim}"> = {</tspan></text>`;
  rows.forEach(([k, t, v], i) => {
    const y = 40 + (i + 1) * 24;
    const pad = ' '.repeat(Math.max(1, 17 - (k.length + 3)));
    const val = t === 's' ? `<tspan fill="${C.amberSoft}">"${esc(trunc(v, 28))}"</tspan>` : `<tspan fill="${C.violet}">${esc(v)}</tspan>`;
    code += `<text class="mono" xml:space="preserve" x="96" y="${y}" font-size="14"><tspan fill="${C.dim}">    </tspan><tspan fill="${C.cyan}">"${k}"</tspan><tspan fill="${C.dim}">:${pad}</tspan>${val}<tspan fill="${C.dim}">,</tspan></text>`;
  });
  code += `<text class="mono" x="96" y="${40 + (rows.length + 1) * 24}" font-size="14" fill="${C.dim}">}</text>`;

  const top = d.languages.slice(0, 5);
  const bars = top
    .map((l, i) => {
      const y = 72 + i * 42;
      const w = Math.max(4, Math.round((280 * l.pct) / 100));
      const col = LANG_COLORS[i % LANG_COLORS.length];
      return `<text class="mono" x="590" y="${y}" font-size="12" fill="${C.text}">${esc(trunc(l.name, 20))}</text>
<text class="mono" x="870" y="${y}" font-size="12" text-anchor="end" fill="${C.muted}">${l.pct}%</text>
<rect x="590" y="${y + 8}" width="280" height="6" rx="3" fill="${C.node}"/>
<rect class="bar" x="590" y="${y + 8}" width="${w}" height="6" rx="3" fill="${col}" style="animation-delay:${(i * 0.12).toFixed(2)}s"/>`;
    })
    .join('');

  const css = `.bar{transform-box:fill-box;transform-origin:left center;animation:grow 1.1s cubic-bezier(.2,.7,.2,1) both}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
  const body = `${cell(1, H)}${code}
<text class="mono" x="590" y="40" font-size="12" fill="${C.dim}"># tokens by language</text>${bars}`;
  return doc({
    w: 900, h: H, css, body,
    title: 'Model card',
    desc: `${cfg.name}: ${langs}; ${d.repoCount} repositories, ${d.stars} stars, ${d.followers} followers. Top languages: ${top.map((l) => `${l.name} ${l.pct}%`).join(', ')}.`,
  });
}

/* ------------------------------------------------------------------ */
/* In [2]: attention heat-map over the toolkit. A highlight steps      */
/* down the rows, one skill at a time.                                 */
/* ------------------------------------------------------------------ */
export function skillsSvg(cfg) {
  const skills = cfg.skills;
  const N = skills.length;
  const cs = N <= 8 ? 36 : 30;
  const x0 = 262, y0 = 112;
  const H = y0 + N * cs + 30;
  const R = rng('skills:' + cfg.name);
  const sec = 0.9, cycle = N * sec;

  let cells = '';
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const a = skills[i], b = skills[j];
      let v, hi;
      if (i === j) {
        v = 0.3 + 0.7 * (a.level / 5);
        hi = C.amber;
      } else {
        const fam = a.group === b.group ? 0.9 : 0.3;
        v = Math.min(0.95, (Math.sqrt(a.level * b.level) / 5) * fam + R() * 0.08);
        hi = C.cyan;
      }
      cells += `<rect x="${x0 + j * cs + 2}" y="${y0 + i * cs + 2}" width="${cs - 4}" height="${cs - 4}" rx="5" fill="${mix(C.node, hi, Math.pow(v, 0.9))}"/>`;
    }

  const rowLabels = skills
    .map((s, i) => `<text class="mono rl" x="${x0 - 12}" y="${y0 + i * cs + cs / 2 + 4}" text-anchor="end" font-size="12" fill="${C.muted}" style="animation-delay:${(i * sec).toFixed(2)}s">${esc(s.name)}</text>`)
    .join('');
  const colLabels = skills
    .map((s, i) => {
      const cx = x0 + i * cs + cs / 2;
      return `<text class="mono" font-size="12" fill="${C.muted}" transform="translate(${cx} ${y0 - 10}) rotate(-45)">${esc(s.name)}</text>`;
    })
    .join('');
  const readouts = skills
    .map((s, i) => `<g class="rd" opacity="${i === 0 ? 1 : 0}" style="animation-delay:${(i * sec).toFixed(2)}s">
<text class="sans" x="610" y="262" font-size="24" font-weight="700" fill="${C.text}">${esc(s.name)}</text>
<text class="mono" x="610" y="286" font-size="12" fill="${C.muted}">comfort ${s.level} of 5, family: ${esc(s.group)}</text></g>`)
    .join('');

  const explain = wrap('Each row looks at every column. Amber on the diagonal is how comfortable I am with a tool; cyan off the diagonal links tools from the same family.', 38, 5);
  const explainSvg = explain.map((t, i) => `<text class="sans" x="610" y="${64 + i * 20}" font-size="13" fill="${C.muted}">${esc(t)}</text>`).join('');

  const css = `.band{animation:scan ${cycle}s steps(${N}) infinite}
@keyframes scan{from{transform:translateY(0)}to{transform:translateY(${N * cs}px)}}
.rl{animation:lab ${cycle}s steps(1) infinite}
@keyframes lab{0%{fill:${C.text}}${(100 / N).toFixed(2)}%,100%{fill:${C.muted}}}
.rd{animation:show ${cycle}s steps(1) infinite}
@keyframes show{0%{opacity:1}${(100 / N).toFixed(2)}%,100%{opacity:0}}`;
  const defs = `<linearGradient id="rampA"><stop offset="0" stop-color="${C.node}"/><stop offset="1" stop-color="${C.amber}"/></linearGradient>
<linearGradient id="rampC"><stop offset="0" stop-color="${C.node}"/><stop offset="1" stop-color="${C.cyan}"/></linearGradient>`;

  const body = `${cell(2, H)}
${cells}${rowLabels}${colLabels}
<rect class="band" x="${x0 - 5}" y="${y0 - 1}" width="${N * cs + 10}" height="${cs + 2}" rx="8" fill="${C.cyan}" fill-opacity=".07" stroke="${C.cyan}" stroke-opacity=".75"/>
${explainSvg}
<rect x="610" y="182" width="110" height="8" rx="4" fill="url(#rampA)"/><text class="mono" x="728" y="190" font-size="11" fill="${C.muted}">comfort</text>
<rect x="610" y="204" width="110" height="8" rx="4" fill="url(#rampC)"/><text class="mono" x="728" y="212" font-size="11" fill="${C.muted}">same family</text>
${readouts}`;
  return doc({
    w: 900, h: H, css, defs, body,
    title: 'Toolkit attention map',
    desc: `Heat-map of ${N} skills: ${skills.map((s) => `${s.name} (${s.level} of 5)`).join(', ')}.`,
  });
}
