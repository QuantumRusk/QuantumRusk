import { C, esc, trunc, clamp, rng, ago, smooth, wrap, MONTHS } from './util.mjs';
import { doc, cell } from './frame.mjs';

/* ------------------------------------------------------------------ */
/* In [3]: one "training run" per project. The loss curve draws itself */
/* (illustrative shape, seeded by the project name).                   */
/* ------------------------------------------------------------------ */
export function projectSvg(p, i, d, showLabel) {
  const H = 124;
  const R = rng('curve:' + p.name);
  const px0 = 520, px1 = 872, py0 = 30, py1 = 84, N = 36;
  const k = 0.09 + R() * 0.08, floor = 0.1 + R() * 0.1;
  const tr = [], va = [];
  for (let t = 0; t < N; t++) {
    const e = Math.exp(-k * t);
    tr.push(floor + (1 - floor) * e + (R() - 0.5) * 0.05 * (0.3 + e));
    va.push(floor + 0.06 + (1 - floor) * Math.exp(-k * 0.92 * t) + (R() - 0.5) * 0.07 * (0.3 + e) + 0.1 * (t / N) ** 2 * R());
  }
  const X = (t) => px0 + ((px1 - px0) * t) / (N - 1);
  const Y = (v) => py1 - (clamp(v, 0, 1.1) / 1.1) * (py1 - py0);
  const trPts = tr.map((v, t) => [X(t), Y(v)]);
  const vaPts = va.map((v, t) => [X(t), Y(v)]);
  const end = trPts[N - 1];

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

  const repo = p.repo && d.repos[p.repo];
  const repoLine = repo
    ? `<text class="mono" x="872" y="112" text-anchor="end" font-size="10" fill="${C.dim}">${repo.stars} stars, pushed ${ago(repo.pushedAt)} ago</text>`
    : '';
  const delay = `animation-delay:-${((i * 1.7) % 9).toFixed(1)}s`;

  const css = `.ln{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:100;stroke-dashoffset:0;animation:draw 9s ease-in-out infinite}
@keyframes draw{0%{stroke-dashoffset:100;opacity:1}28%{stroke-dashoffset:0}92%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
.dot{animation:dot 9s linear infinite}
@keyframes dot{0%,26%{opacity:0}30%,92%{opacity:1}100%{opacity:0}}
.ring{fill:none;stroke:${C.amber};stroke-width:1.5;transform-box:fill-box;transform-origin:center;animation:ring 2.2s ease-out infinite}
@keyframes ring{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(3)}}`;

  const body = `${cell(3, H, showLabel)}
<text class="sans" x="92" y="34" font-size="18" font-weight="700" fill="${C.text}">${esc(trunc(p.name, 30))}</text>
${descSvg}${chips}
<g stroke="${C.grid}" stroke-width="1"><path d="M${px0},${py0} H${px1}"/><path d="M${px0},${(py0 + py1) / 2} H${px1}"/><path d="M${px0},${py1} H${px1}"/></g>
<text class="mono" x="${px0}" y="20" font-size="11" fill="${C.dim}">loss</text>
${p.metric ? `<text class="mono" x="${px1}" y="20" text-anchor="end" font-size="11" fill="${C.amber}">${esc(trunc(p.metric, 24))}</text>` : ''}
<path class="ln" pathLength="100" d="${smooth(vaPts)}" stroke="${C.cyan}" stroke-width="1.5" stroke-opacity=".7" style="${delay}"/>
<path class="ln" pathLength="100" d="${smooth(trPts)}" stroke="${C.amber}" stroke-width="2.2" style="${delay}"/>
<g class="dot" style="${delay}"><circle cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="3.5" fill="${C.amber}"/><circle class="ring" cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="3.5"/></g>
<text class="mono" x="${px0}" y="100" font-size="10" fill="${C.dim}">epoch 0</text>
<text class="mono" x="${px1}" y="100" text-anchor="end" font-size="10" fill="${C.dim}">epoch ${N}</text>
${repoLine}`;
  return doc({
    w: 900, h: H, css, body,
    title: `Project: ${p.name}`,
    desc: `${p.name}. ${p.description || ''} ${(p.tags || []).join(', ')}${p.metric ? '. ' + p.metric : ''}`.trim(),
  });
}

/* ------------------------------------------------------------------ */
/* In [4]: what is training right now + a scrolling git log            */
/* ------------------------------------------------------------------ */
export function trainingSvg(d, cfg) {
  const H = 244;
  const items = (cfg.training || []).slice(0, 3);
  const BW = 360, bx = 96;
  let bars = '', clips = '';
  items.forEach((it, i) => {
    const y = 64 + i * 58;
    const fw = Math.max(8, Math.round((BW * it.epoch) / it.epochs));
    clips += `<clipPath id="bf${i}"><rect x="${bx}" y="${y + 10}" width="${fw}" height="8" rx="4"/></clipPath>`;
    bars += `<text class="sans" x="${bx}" y="${y}" font-size="14" fill="${C.text}">${esc(trunc(it.label, 34))}</text>
<text class="mono" x="${bx + BW}" y="${y}" text-anchor="end" font-size="12" fill="${C.muted}">epoch ${it.epoch} of ${it.epochs}</text>
<rect x="${bx}" y="${y + 10}" width="${BW}" height="8" rx="4" fill="${C.node}"/>
<rect x="${bx}" y="${y + 10}" width="${fw}" height="8" rx="4" fill="${C.amber}"/>
<g clip-path="url(#bf${i})"><rect class="shine" x="${bx}" y="${y + 10}" width="36" height="8" fill="#fff" fill-opacity=".38" style="animation-delay:-${(i * 0.9).toFixed(1)}s"/></g>`;
  });

  const LH = 22, LX = 506;
  const commits = d.commits.slice(0, 10);
  const n = commits.length;
  const lines = (offset) => commits.map((c, k) => {
    const y = 62 + offset + k * LH;
    return `<text class="mono" font-size="12"><tspan x="${LX}" y="${y}" fill="${C.dim}">${esc(c.ago)}</tspan><tspan x="${LX + 42}" y="${y}" fill="${C.cyan}">${esc(trunc(c.repo, 12))}</tspan><tspan x="${LX + 138}" y="${y}" fill="${C.text}">${esc(trunc(c.msg, 30))}</tspan></text>`;
  }).join('');
  const scrolls = n >= 8;
  const log = n
    ? `<g mask="url(#logmask)"><g class="${scrolls ? 'scroll' : ''}">${lines(0)}${scrolls ? lines(n * LH) : ''}</g></g>`
    : `<text class="mono" x="${LX}" y="66" font-size="12" fill="${C.dim}">no commits found yet</text>`;

  const css = `.shine{animation:shine 3.2s linear infinite}
@keyframes shine{from{transform:translateX(-40px)}to{transform:translateX(${BW}px)}}
${scrolls ? `.scroll{animation:scroll ${(n * 2.4).toFixed(1)}s linear infinite}\n@keyframes scroll{to{transform:translateY(-${n * LH}px)}}` : ''}`;
  const defs = `${clips}<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".1" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="logmask"><rect x="496" y="46" width="394" height="184" fill="url(#fade)"/></mask>`;

  const body = `${cell(4, H)}
${bars}
<path d="M486,24 V${H - 24}" stroke="${C.grid}" stroke-width="1"/>
<text class="mono" x="${LX}" y="36" font-size="12" fill="${C.dim}">$ git log --oneline</text>
${log}`;
  return doc({
    w: 900, h: H, css, defs, body,
    title: 'Currently training',
    desc: `${items.map((it) => `${it.label}, epoch ${it.epoch} of ${it.epochs}`).join('; ')}. Recent commits: ${commits.slice(0, 3).map((c) => `${c.repo}: ${c.msg}`).join('; ')}.`,
  });
}

/* ------------------------------------------------------------------ */
/* In [5]: contributions as a loss landscape. Busier weeks are deeper  */
/* valleys; a ball keeps rolling across the year.                      */
/* ------------------------------------------------------------------ */
export function landscapeSvg(d) {
  const H = 312;
  const px0 = 104, px1 = 872, top = 86, bot = 262;
  let weeks = d.calendar.weeks.slice(-52);
  if (weeks.length < 2) weeks = [...weeks, ...weeks];
  const tot = weeks.map((w) => w.reduce((a, x) => a + x.count, 0));
  const max = Math.max(1, ...tot);
  const pts = tot.map((v, i) => [px0 + ((px1 - px0) * i) / (tot.length - 1), top + (v / max) * (bot - top - 24)]);
  const line = smooth(pts);
  const area = `${line} L${px1},${bot + 6} L${px0},${bot + 6} Z`;
  const rel = smooth(pts.map((p) => [p[0] - pts[0][0], p[1] - pts[0][1]]));

  const days = weeks.flat();
  const active = days.filter((x) => x.count > 0).length;
  const busiest = Math.max(0, ...days.map((x) => x.count));
  let streak = 0, run = 0;
  for (const x of days) { run = x.count > 0 ? run + 1 : 0; streak = Math.max(streak, run); }
  const total = days.reduce((a, x) => a + x.count, 0);
  const readout = `${total} contributions in the last year, ${active} active days, busiest day ${busiest}, longest streak ${streak} days`;

  const deep = tot.indexOf(max);
  const [vx, vy] = pts[deep];
  const wd = new Date(weeks[deep][0].date + 'T00:00:00Z');
  const anchor = vx > px1 - 220 ? 'end' : vx < px0 + 220 ? 'start' : 'middle';
  const callout = max > 0
    ? `<path d="M${vx.toFixed(1)},${(vy - 24).toFixed(1)} V${(vy - 8).toFixed(1)}" stroke="${C.dim}" stroke-width="1"/>
<text class="mono" x="${vx.toFixed(1)}" y="${(vy - 30).toFixed(1)}" text-anchor="${anchor}" font-size="11" fill="${C.muted}">deepest valley: week of ${MONTHS[wd.getUTCMonth()]} ${wd.getUTCDate()}, ${max} contributions</text>`
    : '';

  let prev = -1;
  const months = weeks.map((w, i) => {
    const m = new Date(w[0].date + 'T00:00:00Z').getUTCMonth();
    if (m === prev) return '';
    prev = m;
    return `<text class="mono" x="${pts[i][0].toFixed(1)}" y="${H - 20}" font-size="10" fill="${C.dim}">${MONTHS[m]}</text>`;
  }).join('');

  const grid = [0.25, 0.5, 0.75].map((f) => `<path d="M${px0},${(top + f * (bot - top)).toFixed(1)} H${px1}" stroke="${C.grid}" stroke-width="1" stroke-dasharray="2 5"/>`).join('');

  const dur = 18;
  const trail = [1, 2, 3].map((k) => `<g opacity="0"><set attributeName="opacity" to="${(0.5 / k).toFixed(2)}" begin="${(0.22 * k).toFixed(2)}s"/><circle cx="${pts[0][0].toFixed(1)}" cy="${(pts[0][1] - 9).toFixed(1)}" r="${(5 - k * 0.8).toFixed(1)}" fill="${C.amber}"/><animateMotion dur="${dur}s" repeatCount="indefinite" path="${rel}"/></g>`).join('');
  const ball = `<g><circle cx="${pts[0][0].toFixed(1)}" cy="${(pts[0][1] - 9).toFixed(1)}" r="18" fill="url(#glow)"/><circle cx="${pts[0][0].toFixed(1)}" cy="${(pts[0][1] - 9).toFixed(1)}" r="6" fill="${C.amber}"/><animateMotion dur="${dur}s" repeatCount="indefinite" path="${rel}"/></g>`;

  const defs = `<linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.border}" stop-opacity=".85"/><stop offset="1" stop-color="${C.border}" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="${C.amber}" stop-opacity=".55"/><stop offset="1" stop-color="${C.amber}" stop-opacity="0"/></radialGradient>`;

  const body = `${cell(5, H)}
<text class="mono" x="96" y="38" font-size="12" fill="${C.muted}">${esc(readout)}</text>
${grid}
<path d="${area}" fill="url(#ground)"/>
<path d="${line}" fill="none" stroke="${C.amber}" stroke-width="2" stroke-linejoin="round"/>
${months}${callout}${trail}${ball}`;
  return doc({
    w: 900, h: H, defs, body,
    title: 'Contribution loss landscape',
    desc: `${readout}. Weekly activity drawn as a landscape: busier weeks are deeper valleys.`,
  });
}

/* ------------------------------------------------------------------ */
/* In [6]: a terminal that types out the contact lines                 */
/* ------------------------------------------------------------------ */
export function connectSvg(cfg) {
  const lines = [
    { t: [['$ ', C.cyan], ['python connect.py', C.text]] },
    { t: [['loading contacts… done', C.muted]] },
    ...cfg.links.map((l) => ({ t: [[l.label.padEnd(11), C.cyan], [l.text, C.text]] })),
  ];
  const cw = 9, x0 = 96, lh = 28;
  const H = 52 + lines.length * lh + 6;
  let at = 0.5;
  const timed = lines.map((ln) => {
    const len = ln.t.reduce((a, [s]) => a + s.length, 0);
    const dur = Math.max(0.5, len * 0.045);
    const r = { ...ln, len, w: len * cw, s: at, e: at + dur };
    at += dur + 0.35;
    return r;
  });
  const T = +(at + 6).toFixed(2);
  const f = (n) => n.toFixed(4);
  const hold = (T - 1.2) / T;

  let clips = '', text = '', cursors = '';
  timed.forEach((ln, j) => {
    const y = 52 + j * lh;
    const a = ln.s / T, b = ln.e / T;
    const last = j === timed.length - 1;
    clips += `<clipPath id="l${j}"><rect x="${x0}" y="${y - 18}" width="${ln.w}" height="24"><animate attributeName="width" values="0;0;${ln.w};${ln.w};0" keyTimes="0;${f(a)};${f(b)};${f(hold)};1" dur="${T}s" repeatCount="indefinite"/></rect></clipPath>`;
    text += `<text class="mono" xml:space="preserve" x="${x0}" y="${y}" font-size="15" clip-path="url(#l${j})">${ln.t.map(([s, c]) => `<tspan fill="${c}">${esc(s)}</tspan>`).join('')}</text>`;
    cursors += `<g opacity="0"><animate attributeName="opacity" calcMode="discrete" values="0;1;0" keyTimes="0;${f(a)};${f(last ? hold : b)}" dur="${T}s" repeatCount="indefinite"/><g class="blink"><rect x="${x0 + ln.w}" y="${y - 14}" width="8" height="17" fill="${C.amber}"><animate attributeName="x" values="${x0};${x0};${x0 + ln.w};${x0 + ln.w}" keyTimes="0;${f(a)};${f(b)};1" dur="${T}s" repeatCount="indefinite"/></rect></g></g>`;
  });

  const css = `.blink{animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}`;
  const body = `${cell(6, H)}${text}${cursors}`;
  return doc({
    w: 900, h: H, css, defs: clips, body,
    title: 'Contact',
    desc: `Terminal output listing contact links: ${cfg.links.map((l) => `${l.label} ${l.text}`).join('; ')}.`,
  });
}
