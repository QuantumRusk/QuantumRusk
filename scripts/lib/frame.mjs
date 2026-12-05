import { C, SANS, MONO, esc } from './util.mjs';

// Every card is a standalone SVG. CSS animations drive most motion (and are switched off for
// people who prefer reduced motion); SMIL is only used for typing and the rolling ball.
export const BASE_CSS = `
.sans{font-family:${SANS}}
.mono{font-family:${MONO}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
`;

export const PANEL_DEFS = `<linearGradient id="panel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#171D4A"/><stop offset="1" stop-color="${C.ink}"/></linearGradient>`;

export function doc({ w, h, title, desc, css = '', defs = '', body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<defs>${PANEL_DEFS}${defs}</defs>
<style>${BASE_CSS}${css}</style>
${body}
</svg>
`;
}

// A Jupyter-style code cell: prompt in the gutter, rounded panel, accent bar on the left.
export function cell(n, h, showLabel = true) {
  return `${showLabel ? `<text x="60" y="32" text-anchor="end" class="mono" font-size="12" fill="${C.cyan}" fill-opacity=".8">In [${n}]:</text>` : ''}
<rect x="70" y="2" width="826" height="${h - 4}" rx="12" fill="url(#panel)" stroke="${C.border}"/>
<rect x="72" y="14" width="3" height="${h - 28}" rx="1.5" fill="${C.cyan}" fill-opacity=".55"/>`;
}
