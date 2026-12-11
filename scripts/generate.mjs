import fs from "node:fs";
import path from "node:path";

const config = JSON.parse(fs.readFileSync("profile.config.json", "utf8"));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

if (!token) {
  console.error("Missing GITHUB_TOKEN or GH_TOKEN.");
  process.exit(1);
}

const escapeXml = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const createRng = (seed = 202612) => {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

const hexToRgba = (hex, a) => {
  const c = hex.replace("#", "");
  return `rgba(${parseInt(c.slice(0, 2), 16)},${parseInt(c.slice(2, 4), 16)},${parseInt(c.slice(4, 6), 16)},${a})`;
};

async function fetchGitHub(username) {
  const query = `
    query ($login: String!) {
      user(login: $login) {
        contributionsCollection {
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
        repositories(first: 20, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
          nodes {
            languages(first: 6, orderBy: {field: SIZE, direction: DESC}) {
              edges { size node { name color } }
            }
          }
        }
      }
    }`;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json));

  const weeks = json.data.user.contributionsCollection.contributionCalendar.weeks;
  const days = weeks.flatMap((w) => w.contributionDays);

  let longestStreak = 0, run = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else run = 0;
  }
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0 && days[i].contributionCount > 0; i--) currentStreak++;

  const langMap = {};
  for (const repo of json.data.user.repositories.nodes) {
    for (const { size, node } of repo.languages.edges) {
      if (!langMap[node.name]) langMap[node.name] = { name: node.name, color: node.color || "#3178c6", size: 0 };
      langMap[node.name].size += size;
    }
  }
  const totalBytes = Object.values(langMap).reduce((s, l) => s + l.size, 0) || 1;
  const languages = Object.values(langMap)
    .sort((a, b) => b.size - a.size)
    .slice(0, 5)
    .map((l) => ({ ...l, percentage: Math.max(1, Math.round((l.size / totalBytes) * 100)) }));

  return {
    totalCommits: json.data.user.contributionsCollection.contributionCalendar.totalContributions,
    weeks,
    last26Weeks: weeks.slice(-26),
    currentStreak,
    longestStreak,
    languages,
  };
}

function buildHeroSvg(data, cfg) {
  const rng = createRng(202612);
  const groundY = 364;
  const weeks = data.weeks.slice(-52);
  const weekTotals = weeks.map((w) => w.contributionDays.reduce((s, d) => s + d.contributionCount, 0));
  const maxWeek = Math.max(12, ...weekTotals);

  // Get current Bengaluru hour (0-23)
  const now = new Date();
  const istHour = Number(
    now.toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" })
  ) % 24;

  const phase = istHour >= 6 && istHour < 16 ? "morning" : istHour >= 16 && istHour < 19 ? "evening" : "night";

  // Sky & weather per phase
  const skyStops =
    phase === "morning"
      ? `<stop offset="0%" stop-color="#1d4278"/><stop offset="55%" stop-color="#477ab5"/><stop offset="100%" stop-color="#8ec0eb"/>`
      : phase === "evening"
      ? `<stop offset="0%" stop-color="#1c1838"/><stop offset="38%" stop-color="#6b2d4c"/><stop offset="68%" stop-color="#c94b32"/><stop offset="88%" stop-color="#f28f3b"/><stop offset="100%" stop-color="#ffd166"/>`
      : `<stop offset="0%" stop-color="#0b1020"/><stop offset="66%" stop-color="#1a2140"/><stop offset="86%" stop-color="#3a2c4a"/><stop offset="100%" stop-color="#1a2140"/>`;

  const phaseWeather =
    phase === "morning" ? "26°C · CLEAR MORNING" : phase === "evening" ? "24°C · SUNSET" : cfg.weather;

  const farColor = phase === "morning" ? "#2c4670" : phase === "evening" ? "#2b1d36" : "#1b2236";
  const midColor = phase === "morning" ? "#23395e" : phase === "evening" ? "#241830" : "#222a42";
  const nearColor = phase === "morning" ? "#172540" : phase === "evening" ? "#171124" : "#141a2b";
  const unlitColor = phase === "morning" ? "#2a3e66" : phase === "evening" ? "#251c38" : "#1f2638";

  // Stars (night full, evening faint at top, morning none)
  let stars = "";
  if (phase !== "morning") {
    const starScale = phase === "evening" ? 0.35 : 1;
    for (let i = 0; i < 36; i++) {
      const sx = Math.round(rng() * 860 + 10);
      const sy = Math.round(rng() * (phase === "evening" ? 80 : 145) + 14);
      const sr = rng() > 0.8 ? 1.2 : 0.8;
      const op = (Math.max(0.08, (0.18 + rng() * 0.42) * (1 - sy / 210)) * starScale).toFixed(2);
      stars += `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#e6edf3" opacity="${op}"/>`;
    }
  } else {
    for (let i = 0; i < 36; i++) { rng(); rng(); rng(); } // keep RNG sequence identical
  }

  // Celestial body: Sun in morning (top-right), Setting sun in evening (behind buildings), Moon at night
  const celestial =
    phase === "morning"
      ? `<g transform="translate(808,52)">
           <circle r="34" fill="#ffe89c" opacity="0.22"/>
           <circle r="20" fill="#ffd166" opacity="0.45"/>
           <circle r="14" fill="#fff3b0"/>
         </g>`
      : phase === "evening"
      ? `<g transform="translate(620,248)">
           <circle r="68" fill="#ff9f43" opacity="0.22"/>
           <circle r="44" fill="#ff6b35" opacity="0.35"/>
           <circle r="28" fill="#ffd166"/>
         </g>`
      : `<g transform="translate(812,48)">
           <circle r="14" fill="#fff1c9" opacity="0.9"/>
           <circle cx="6" cy="-3" r="13" fill="#0e1427"/>
         </g>`;

  let far = "", mid = "";
  for (let x = -10; x < 895; x += 28) {
    const w = 20 + Math.round(rng() * 18), h = 75 + Math.round(rng() * 145);
    far += `<rect x="${x}" y="${groundY - h}" width="${w}" height="${h}" fill="${farColor}"/>`;
  }
  for (let x = -6; x < 895; x += 24) {
    const w = 16 + Math.round(rng() * 16), h = 50 + Math.round(rng() * 115);
    mid += `<rect x="${x}" y="${groundY - h}" width="${w}" height="${h}" fill="${midColor}"/>`;
  }

  const padX = 16, slotW = (880 - padX * 2) / Math.max(1, weeks.length);
  let main = "", reflect = "";

  weeks.forEach((_, idx) => {
    const commits = weekTotals[idx];
    const bw = Math.min(slotW - 1.5, 14 + Math.floor(rng() * 9));
    const bx = padX + idx * slotW + (slotW - bw) / 2;
    const bh = commits === 0 ? 20 + Math.round(rng() * 6) : Math.round(34 + (commits / maxWeek) * 176);
    const by = groundY - bh;

    main += `<rect x="${bx.toFixed(1)}" y="${by}" width="${bw.toFixed(1)}" height="${bh}" fill="${nearColor}" stroke="${unlitColor}" stroke-width="0.6"/>`;

    const rRoll = rng();
    if (bh > 60 && rRoll > 0.68) {
      const ax = (bx + bw / 2).toFixed(1);
      main += `<line x1="${ax}" y1="${by}" x2="${ax}" y2="${by - 11}" stroke="#2b3552" stroke-width="1"/>`;
      main += `<circle cx="${ax}" cy="${by - 12}" r="1.4" fill="#ff5f56" class="blink"/>`;
    } else if (bh > 45 && rRoll < 0.22) {
      const tx = bx + bw * 0.25;
      main += `<rect x="${tx.toFixed(1)}" y="${by - 6}" width="5" height="4" fill="${midColor}"/>`;
    }

    const winW = 3, winH = 4, gap = 2;
    const cols = Math.max(1, Math.floor((bw - 5 + gap) / (winW + gap)));
    const rows = Math.max(1, Math.floor((bh - 10 + gap) / (winH + gap)));
    const total = cols * rows;
    const idxs = Array.from({ length: total }, (_, k) => k);
    for (let k = idxs.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [idxs[k], idxs[j]] = [idxs[j], idxs[k]];
    }
    const litSet = new Set(idxs.slice(0, Math.min(total, commits)));
    const startX = bx + (bw - (cols * winW + (cols - 1) * gap)) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = (startX + c * (winW + gap)).toFixed(1);
        const wy = (by + 5 + r * (winH + gap)).toFixed(1);
        const isLit = litSet.has(r * cols + c);
        let fill = unlitColor, cls = "", style = "";
        if (isLit) {
          const cr = rng();
          fill = phase === "morning"
            ? (cr > 0.7 ? "#a8d8ff" : "#5c85b8")
            : (cr > 0.88 ? "#7fd4ff" : cr > 0.65 ? "#fff1c9" : "#ffcf70");
          if (rng() > 0.82 && phase !== "morning") {
            cls = ` class="win-flicker"`;
            style = ` style="animation-delay:${(rng() * 9).toFixed(2)}s"`;
          }
          if (Number(wy) > groundY - 45) reflect += `<rect x="${wx}" y="${wy}" width="${winW}" height="${winH}" fill="${fill}"/>`;
        }
        main += `<rect x="${wx}" y="${wy}" width="${winW}" height="${winH}" rx="0.5" fill="${fill}"${cls}${style}/>`;
      }
    }
  });

  const lamps = [75, 205, 345, 485, 625, 765]
    .map((lx) =>
      phase === "morning"
        ? `<line x1="${lx}" y1="${groundY}" x2="${lx}" y2="${groundY - 13}" stroke="#2d3753" stroke-width="1.2"/><circle cx="${lx}" cy="${groundY - 13}" r="1.6" fill="#9aa4b0"/>`
        : `<polygon points="${lx},${groundY - 12} ${lx - 14},${groundY + 18} ${lx + 14},${groundY + 18}" fill="url(#lampCone)"/><line x1="${lx}" y1="${groundY}" x2="${lx}" y2="${groundY - 13}" stroke="#2d3753" stroke-width="1.2"/><circle cx="${lx}" cy="${groundY - 13}" r="1.6" fill="#ffcf70"/>`
    )
    .join("");

  let pillars = "", cars = "";
  for (let px = 40; px < 880; px += 95) pillars += `<rect x="${px}" y="339" width="4" height="${groundY - 339}" fill="${nearColor}"/>`;
  for (let c = 0; c < 4; c++) {
    const cx = c * 46;
    cars += `<rect x="${cx}" y="326" width="42" height="9" rx="2" fill="#28324e"/>`;
    for (let w = 0; w < 4; w++) cars += `<rect x="${cx + 5 + w * 9}" y="329" width="5" height="3.5" rx="0.5" fill="#fff1c9" opacity="0.88"/>`;
  }

  const timeStr = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).toUpperCase();
  const topCaption = `${escapeXml(cfg.city)} · ${escapeXml(phaseWeather)} · ${escapeXml(timeStr)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="420" viewBox="0 0 880 420">
  <defs>
    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">${skyStops}</linearGradient>
    <linearGradient id="lampCone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffcf70" stop-opacity="0.35"/><stop offset="100%" stop-color="#ffcf70" stop-opacity="0"/></linearGradient>
    <filter id="roadBlur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.6"/></filter>
    <clipPath id="roadReflectClip"><rect x="0" y="366" width="880" height="34"/></clipPath>
    <clipPath id="cardClip"><rect width="880" height="420" rx="14"/></clipPath>
  </defs>
  <style><![CDATA[
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .layer-far { animation: driftFar 28s ease-in-out infinite; }
    .layer-mid { animation: driftMid 22s ease-in-out infinite; }
    .blink { animation: slowBlink 3.6s ease-in-out infinite; }
    .win-flicker { animation: winFade 7s ease-in-out infinite; }
    .plane { animation: planeCross 34s linear infinite; }
    .metro { animation: metroPass 38s linear 4s infinite; }
    .car1 { animation: carRight 16s linear 1s infinite; }
    .car2 { animation: carLeft 21s linear 8s infinite; }
    @keyframes driftFar { 0%,100% { transform: translateX(0); } 50% { transform: translateX(-2px); } }
    @keyframes driftMid { 0%,100% { transform: translateX(0); } 50% { transform: translateX(2px); } }
    @keyframes slowBlink { 0%,45%,100% { opacity: 0.15; } 50%,65% { opacity: 1; } }
    @keyframes winFade { 0%,42%,58%,100% { opacity: 1; } 48%,52% { opacity: 0.12; } }
    @keyframes planeCross { 0% { transform: translate(-40px,68px); opacity:0; } 4% { opacity:0.9; } 48% { transform: translate(920px,38px); opacity:0.9; } 50%,100% { transform: translate(920px,38px); opacity:0; } }
    @keyframes metroPass { 0% { transform: translateX(-260px); opacity:0; } 2% { opacity:1; } 26% { transform: translateX(940px); opacity:1; } 28%,100% { transform: translateX(940px); opacity:0; } }
    @keyframes carRight { 0% { transform: translateX(-40px); opacity:0; } 5% { opacity:0.95; } 42% { transform: translateX(920px); opacity:0.95; } 45%,100% { transform: translateX(920px); opacity:0; } }
    @keyframes carLeft { 0% { transform: translateX(920px); opacity:0; } 5% { opacity:0.9; } 40% { transform: translateX(-40px); opacity:0.9; } 43%,100% { transform: translateX(-40px); opacity:0; } }
    @media (prefers-reduced-motion: reduce) { .layer-far,.layer-mid,.blink,.win-flicker,.plane,.metro,.car1,.car2 { animation:none!important; } .plane,.metro,.car1,.car2 { opacity:0!important; } }
  ]]></style>
  <g clip-path="url(#cardClip)">
    <rect width="880" height="420" fill="url(#skyGrad)"/>${stars}
    ${celestial}
    <g class="plane"><line x1="-8" y1="0" x2="4" y2="0" stroke="#9aa4b0" stroke-width="1.2" opacity="0.65"/><circle cx="4" cy="0" r="1.8" fill="#ff5f56" class="blink"/></g>
    <g class="layer-far" opacity="0.75">${far}</g>
    <g class="layer-mid" opacity="0.82">${mid}</g>
    <rect x="0" y="336" width="880" height="3.5" fill="#171d2f"/>${pillars}
    <g class="metro">${cars}</g>
    <g>${main}</g>
    <rect x="0" y="${groundY}" width="880" height="56" fill="#0c101b"/>
    <line x1="0" y1="${groundY}" x2="880" y2="${groundY}" stroke="#28324d"/>
    <g transform="translate(0,${groundY * 2 + 2}) scale(1,-1)" clip-path="url(#roadReflectClip)" filter="url(#roadBlur)" opacity="0.15">${reflect}</g>
    ${lamps}
    <g class="car1"><ellipse cx="16" cy="${groundY + 11}" rx="12" ry="3" fill="#fff1c9" opacity="0.2"/><circle cx="8" cy="${groundY + 11}" r="1.5" fill="#fff1c9"/><circle cx="12" cy="${groundY + 11}" r="1.5" fill="#fff1c9"/></g>
    <g class="car2"><circle cx="0" cy="${groundY + 17}" r="1.5" fill="#ff5f56"/><circle cx="5" cy="${groundY + 17}" r="1.5" fill="#ff5f56"/></g>
    <text x="20" y="26" fill="#e6edf3" opacity="0.82" font-size="10.5" letter-spacing="1.6" class="mono">${topCaption}</text>
    <text x="20" y="406" fill="#9aa4b0" opacity="0.82" font-size="10.5" class="mono">city.lights</text>
    <text x="860" y="406" text-anchor="end" fill="#9aa4b0" opacity="0.82" font-size="10.5" class="mono">each building is a week · each window a commit · ${data.totalCommits} this year</text>
  </g>
  <rect x="0.5" y="0.5" width="879" height="419" rx="14" fill="none" stroke="#232b42"/>
</svg>`;
}

function buildFloorsSvg(data) {
  const langs = data.languages;
  const maxPct = Math.max(1, ...langs.map((l) => l.percentage));
  const groundY = 236;
  let towers = "";

  langs.forEach((lang, idx) => {
    const cx = 90 + idx * 160;
    const h = Math.max(26, Math.round((lang.percentage / maxPct) * 160));
    const w = 68, x = cx - w / 2, y = groundY - h;
    towers += `<text x="${cx}" y="${y - 8}" text-anchor="middle" fill="#9aa4b0" font-size="11.5" font-weight="600" class="mono">${lang.percentage}%</text>`;
    towers += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${hexToRgba(lang.color, 0.25)}" stroke="${lang.color}" stroke-width="1.5"/>`;
    const rows = Math.max(2, Math.floor((h - 10) / 10));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 4; c++) {
        towers += `<rect x="${x + 9 + c * 14}" y="${groundY - 9 - r * 10}" width="9" height="5" rx="1" fill="${lang.color}" opacity="0.82"/>`;
      }
    }
    towers += `<circle cx="${cx - 28}" cy="${groundY + 18}" r="4" fill="${lang.color}"/><text x="${cx - 19}" y="${groundY + 22}" fill="#9aa4b0" font-size="12" class="sans">${escapeXml(lang.name)}</text>`;
  });

  const edgeLamps = [64, 184, 312, 440, 568, 696, 816]
    .map((x) => `<ellipse cx="${x}" cy="285" rx="20" ry="4" fill="rgba(255,207,112,0.12)"/><line x1="${x}" y1="286" x2="${x}" y2="277" stroke="#2f3954" stroke-width="1.2"/><circle cx="${x}" cy="276.5" r="1.6" fill="#ffcf70"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="290" viewBox="0 0 880 290">
  <defs><linearGradient id="cBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#161c2e"/><stop offset="100%" stop-color="#1d1830"/></linearGradient><clipPath id="cClip"><rect width="880" height="290" rx="14"/></clipPath></defs>
  <style><![CDATA[.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.sans{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}]]></style>
  <g clip-path="url(#cClip)">
    <rect width="880" height="290" fill="url(#cBg)"/>
    <text x="26" y="34" fill="#ffc861" font-size="11.5" font-weight="700" letter-spacing="1.4" class="mono">▦ FLOORS BUILT</text>
    <line x1="26" y1="${groundY}" x2="854" y2="${groundY}" stroke="rgba(255,200,97,0.2)"/>
    ${towers}
    <line x1="0" y1="286" x2="880" y2="286" stroke="rgba(255,200,97,0.16)"/>${edgeLamps}
  </g>
  <rect x="0.5" y="0.5" width="879" height="289" rx="14" fill="none" stroke="#252c42"/>
</svg>`;
}

function buildPowerGridSvg(data) {
  const colors = { NONE: "#1f2638", FIRST_QUARTILE: "#5a4a2a", SECOND_QUARTILE: "#a8813a", THIRD_QUARTILE: "#ffcf70", FOURTH_QUARTILE: "#fff1c9" };
  const rng = createRng(9182);
  let cells = "";

  data.last26Weeks.forEach((week, col) => {
    week.contributionDays.forEach((day, row) => {
      const fill = colors[day.contributionLevel] || "#1f2638";
      const glow = day.contributionLevel === "FOURTH_QUARTILE" ? ` filter="url(#glow)"` : "";
      const flicker = day.contributionCount > 0 && rng() > 0.88 ? ` class="cf" style="animation-delay:${(rng() * 5).toFixed(1)}s"` : "";
      cells += `<rect x="${28 + col * 18}" y="${58 + row * 18}" width="13" height="13" rx="2" fill="${fill}"${glow}${flicker}/>`;
    });
  });

  const edgeLamps = [64, 184, 312, 440, 568, 696, 816]
    .map((x) => `<ellipse cx="${x}" cy="225" rx="20" ry="4" fill="rgba(255,207,112,0.12)"/><line x1="${x}" y1="226" x2="${x}" y2="217" stroke="#2f3954" stroke-width="1.2"/><circle cx="${x}" cy="216.5" r="1.6" fill="#ffcf70"/>`)
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="230" viewBox="0 0 880 230">
  <defs><linearGradient id="pgBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#161c2e"/><stop offset="100%" stop-color="#1d1830"/></linearGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="2.5" flood-color="#ffcf70" flood-opacity="0.9"/></filter><clipPath id="pgClip"><rect width="880" height="230" rx="14"/></clipPath></defs>
  <style><![CDATA[.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.sans{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}.cf{animation:fade 6s ease-in-out infinite}@keyframes fade{0%,45%,55%,100%{opacity:1}50%{opacity:.45}}]]></style>
  <g clip-path="url(#pgClip)">
    <rect width="880" height="230" fill="url(#pgBg)"/>
    <text x="28" y="34" fill="#ffc861" font-size="11.5" font-weight="700" letter-spacing="1.4" class="mono">▦ POWER GRID · 26 WEEKS</text>
    ${cells}
    <text x="28" y="200" fill="#6b7480" font-size="10.5" class="mono">Dark</text>
    <rect x="64" y="191" width="11" height="11" rx="2" fill="#1f2638"/><rect x="79" y="191" width="11" height="11" rx="2" fill="#5a4a2a"/><rect x="94" y="191" width="11" height="11" rx="2" fill="#a8813a"/><rect x="109" y="191" width="11" height="11" rx="2" fill="#ffcf70"/><rect x="124" y="191" width="11" height="11" rx="2" fill="#fff1c9" filter="url(#glow)"/>
    <text x="142" y="200" fill="#6b7480" font-size="10.5" class="mono">Blazing</text>
    <line x1="540" y1="56" x2="540" y2="195" stroke="rgba(255,255,255,0.07)"/>
    <text x="568" y="70" fill="#6b7480" font-size="10" font-weight="600" letter-spacing="1.2" class="mono">LIGHTS ON IN A ROW</text>
    <text x="568" y="96" fill="#e6edf3" font-size="24" font-weight="700" class="sans">${data.currentStreak} <tspan font-size="12" font-weight="400" fill="#9aa4b0" class="mono">days</tspan></text>
    <text x="568" y="124" fill="#6b7480" font-size="10" font-weight="600" letter-spacing="1.2" class="mono">LONGEST SHIFT</text>
    <text x="568" y="150" fill="#e6edf3" font-size="24" font-weight="700" class="sans">${data.longestStreak} <tspan font-size="12" font-weight="400" fill="#9aa4b0" class="mono">days</tspan></text>
    <text x="568" y="178" fill="#6b7480" font-size="10" font-weight="600" letter-spacing="1.2" class="mono">WINDOWS LIT THIS YEAR</text>
    <text x="568" y="204" fill="#e6edf3" font-size="24" font-weight="700" class="sans">${data.totalCommits}</text>
    <line x1="0" y1="226" x2="880" y2="226" stroke="rgba(255,200,97,0.16)"/>${edgeLamps}
  </g>
  <rect x="0.5" y="0.5" width="879" height="229" rx="14" fill="none" stroke="#252c42"/>
</svg>`;
}

const data = await fetchGitHub(config.username);
fs.mkdirSync("assets", { recursive: true });
fs.writeFileSync(path.join("assets", "city-lights-hero.svg"), buildHeroSvg(data, config));
fs.writeFileSync(path.join("assets", "floors-built.svg"), buildFloorsSvg(data));
fs.writeFileSync(path.join("assets", "power-grid.svg"), buildPowerGridSvg(data));
console.log(`Done: ${data.totalCommits} commits`);