// Sinh bộ thẻ SVG cho GitHub profile README của Danh — bản v3.
// Chạy: node scripts/generate.mjs   (không cần cài package)
// Sửa thông tin trong profile.config.json rồi chạy lại.
// v3: aurora glow, particle, wave divider, tech orbit, stats thật.
// v2: chân dung pixel hoá, typing effect, heatmap contribution thật + rắn chạy,
//     scanline, sóng ô vuông, thanh ngôn ngữ dạng mosaic, badge links.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(await readFile(path.join(root, "profile.config.json"), "utf8"));

const W = 900;
const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

// Một màu nhấn duy nhất (xanh lá), 5 sắc độ kiểu contribution graph.
const themes = {
  dark: {
    bg: "#0d1117", bg2: "#0a1f14", panel: "#161b22", border: "#30363d",
    text: "#e6edf3", muted: "#8b949e", accent: config.accent.dark,
    levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
  light: {
    bg: "#ffffff", bg2: "#eaf7ee", panel: "#f6f8fa", border: "#d0d7de",
    text: "#1f2328", muted: "#656d76", accent: config.accent.light,
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
};

const esc = (s) => String(s)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Dải ô vuông trang trí, nhấp nháy theo sóng chéo (delay theo cột+hàng).
function mosaic(x, y, cols, rows, cell, gap, t, seed, maxOpacity = 0.5) {
  const rand = rng(seed);
  let out = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const o = (0.06 + rand() * maxOpacity).toFixed(2);
      const delay = ((c + r * 2) * 0.06).toFixed(2);
      out += `<rect class="cell" style="--o:${o};animation-delay:${delay}s" x="${x + c * (cell + gap)}" y="${y + r * (cell + gap)}" width="${cell}" height="${cell}" rx="2" fill="${t.accent}" opacity="${o}"/>`;
    }
  }
  return out;
}

const GLYPHS = {
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

// Chữ xếp bằng ô vuông, sắc độ chạy sóng từ trái sang phải.
function mosaicText(text, cx, y, cell, gap, t) {
  const letterW = 5 * (cell + gap) - gap;
  const letterGap = cell * 1.6;
  const total = text.length * letterW + (text.length - 1) * letterGap;
  let x = cx - total / 2;
  let out = "";
  let col = 0;
  for (const ch of text.toUpperCase()) {
    const glyph = GLYPHS[ch] ?? GLYPHS[" "];
    glyph.forEach((row, r) => {
      [...row].forEach((bit, c) => {
        if (bit !== "1") return;
        const lvl = 2 + ((col + c + r) % 3); // 2..4
        const delay = ((col + c) * 0.05).toFixed(2);
        out += `<rect class="cell" style="--o:1;animation-delay:${delay}s" x="${(x + c * (cell + gap)).toFixed(1)}" y="${y + r * (cell + gap)}" width="${cell}" height="${cell}" rx="3" fill="${t.levels[lvl]}"/>`;
      });
    });
    col += 6;
    x += letterW + letterGap;
  }
  return out;
}

// Chân dung pixel hoá: lưới số 0-4 trong config -> ô vuông 5 sắc độ.
function portrait(x, y, size, t) {
  const rows = config.portrait ?? [];
  const n = rows.length || 1;
  const cell = size / n;
  let out = "";
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const lvl = Number(ch);
      if (!lvl) return;
      const delay = ((c + r) * 0.035).toFixed(2);
      const op = [0, 0.13, 0.3, 0.52, 0.78, 1][lvl] ?? 1;
      out += `<rect class="cell" style="--o:${op};animation-delay:${delay}s" x="${(x + c * cell).toFixed(1)}" y="${(y + r * cell).toFixed(1)}" width="${(cell - 0.8).toFixed(1)}" height="${(cell - 0.8).toFixed(1)}" rx="1.5" fill="${t.levels[4]}" opacity="${op}"/>`;
    });
  });
  return out;
}

function text(x, y, content, t, { size = 16, fill = t.text, weight = 400, anchor = "start", delay = 0, cls = "fade" } = {}) {
  return `<text class="${cls}" style="animation-delay:${delay}s" x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(content)}</text>`;
}

function particles(t, height, seed) {
  const rand = rng(seed * 977 + height);
  let out = "";
  for (let i = 0; i < 26; i++) {
    const x = (20 + rand() * (W - 40)).toFixed(0), y = (60 + rand() * (height - 80)).toFixed(0);
    const sz = (2.5 + rand() * 4).toFixed(1), o = (0.25 + rand() * 0.55).toFixed(2);
    out += `<rect class="rise" style="--o:${o};animation-delay:${(rand() * 6).toFixed(2)}s;animation-duration:${(4.5 + rand() * 4).toFixed(2)}s" x="${x}" y="${y}" width="${sz}" height="${sz}" rx="1.2" fill="${t.levels[2 + (i % 3)]}" opacity="${o}"/>`;
  }
  return out;
}

function card(t, title, height, body, seed = 7) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(title)}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${t.bg}"/><stop offset="1" stop-color="${t.bg2}"/>
  </linearGradient>
  <linearGradient id="scan" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${t.accent}" stop-opacity="0"/>
    <stop offset=".5" stop-color="${t.accent}" stop-opacity=".10"/>
    <stop offset="1" stop-color="${t.accent}" stop-opacity="0"/>
  </linearGradient>
  <clipPath id="clip"><rect width="${W}" height="${height}" rx="14"/></clipPath>
  <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${t.levels[2]}"><animate attributeName="stop-color" values="${t.levels[2]};${t.levels[4]};${t.levels[2]}" dur="4s" repeatCount="indefinite"/></stop>
    <stop offset=".5" stop-color="${t.levels[4]}"><animate attributeName="stop-color" values="${t.levels[4]};${t.levels[1]};${t.levels[4]}" dur="4s" repeatCount="indefinite"/></stop>
    <stop offset="1" stop-color="${t.levels[2]}"><animate attributeName="stop-color" values="${t.levels[2]};${t.levels[4]};${t.levels[2]}" dur="4s" repeatCount="indefinite"/></stop>
  </linearGradient>
  <radialGradient id="aurora"><stop offset="0" stop-color="${t.accent}" stop-opacity=".34"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
    <feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
</defs>
<style>
  .fade { animation: fade .7s ease both; }
  .cell { animation: pulse 3.2s ease-in-out infinite; }
  .cursor { animation: blink 1.1s steps(1) infinite; }
  .bar { transform-box: fill-box; transform-origin: left center; animation: grow 1.2s ease both; }
  .pop { transform-box: fill-box; transform-origin: center; animation: pop .55s cubic-bezier(.2,1.4,.4,1) both; }
  .scan { animation: scan 7s ease-in-out infinite; }
  .draw { stroke-dasharray: 600; stroke-dashoffset: 600; animation: draw 1.6s ease forwards; }
  .bob { animation: bob 2.6s ease-in-out infinite; }
  .type1 { opacity: 0; animation: type 9s ease-in-out infinite both; }
  .type2 { opacity: 0; animation: type 9s ease-in-out infinite both; animation-delay: 3s; }
  .type3 { opacity: 0; animation: type 9s ease-in-out infinite both; animation-delay: 6s; }
  @keyframes fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  @keyframes pulse { 0%, 100% { opacity: var(--o, 1); } 50% { opacity: calc(var(--o, 1) * .45); } }
  @keyframes blink { 0%, 55% { opacity: 1; } 56%, 100% { opacity: 0; } }
  @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @keyframes pop { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
  @keyframes scan { 0% { transform: translateX(-260px); } 55%, 100% { transform: translateX(${W + 60}px); } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
  @keyframes type { 0% { opacity: 0; transform: translateY(8px); } 4%, 29% { opacity: 1; transform: none; } 33%, 100% { opacity: 0; transform: translateY(-8px); } }
  .rise { animation: rise 6s linear infinite; }
  .spin { transform-box: fill-box; transform-origin: center; animation: spin 26s linear infinite; }
  .spinr { transform-box: fill-box; transform-origin: center; animation: spinr 34s linear infinite; }
  @keyframes rise { 0% { transform: translateY(14px); opacity: 0; } 18% { opacity: var(--o,.7); } 82% { opacity: var(--o,.7); } 100% { transform: translateY(-46px); opacity: 0; } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes spinr { to { transform: rotate(-360deg); } }
  .glitch { animation: glitch 3.4s steps(1) infinite; }
  .laser { animation: laser 5.5s ease-in-out infinite; }
  .dashspin { transform-box: fill-box; transform-origin: center; animation: spin 40s linear infinite; }
  .dashspinr { transform-box: fill-box; transform-origin: center; animation: spinr 55s linear infinite; }
  @keyframes glitch { 0%, 88%, 100% { transform: none; opacity: 0; } 90% { transform: translate(4px,-2px); opacity: .55; } 93% { transform: translate(-4px,2px); opacity: .55; } 96% { transform: translate(2px,0); opacity: .35; } }
  @keyframes laser { 0% { transform: translateY(-30px); opacity: 0; } 12% { opacity: .9; } 50% { transform: translateY(280px); opacity: .9; } 62%, 100% { transform: translateY(310px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } .type2, .type3 { opacity: 0; } }
</style>
<g clip-path="url(#clip)">
<rect width="${W}" height="${height}" fill="url(#bg)"/>
<circle r="230" fill="url(#aurora)"><animate attributeName="cx" values="120;${W-140};120" dur="17s" repeatCount="indefinite"/><animate attributeName="cy" values="0;${height};0" dur="23s" repeatCount="indefinite"/></circle>
<circle r="170" fill="url(#aurora)" opacity=".65"><animate attributeName="cx" values="${W-80};140;${W-80}" dur="21s" repeatCount="indefinite"/><animate attributeName="cy" values="${height};10;${height}" dur="19s" repeatCount="indefinite"/></circle>
${particles(t, height, seed)}
<rect class="scan" x="0" y="0" width="200" height="${height}" fill="url(#scan)"/>
<path fill="${t.accent}" opacity=".10" d="M0 ${height-16} Q 112 ${height-30} 225 ${height-16} T 450 ${height-16} T 675 ${height-16} T 900 ${height-16} V ${height} H 0 Z">
<animate attributeName="d" dur="7s" repeatCount="indefinite" values="M0 ${height-16} Q 112 ${height-30} 225 ${height-16} T 450 ${height-16} T 675 ${height-16} T 900 ${height-16} V ${height} H 0 Z;M0 ${height-22} Q 112 ${height-8} 225 ${height-22} T 450 ${height-22} T 675 ${height-22} T 900 ${height-22} V ${height} H 0 Z;M0 ${height-16} Q 112 ${height-30} 225 ${height-16} T 450 ${height-16} T 675 ${height-16} T 900 ${height-16} V ${height} H 0 Z"/></path>
</g>
<rect x="1" y="1" width="${W - 2}" height="${height - 2}" rx="13" fill="none" stroke="url(#edge)" stroke-width="2"/>
${mosaic(W - 150, 52, 10, 3, 9, 4, t, seed, 0.35)}
<circle cx="30" cy="28" r="6" fill="${t.accent}"/>
<circle cx="52" cy="28" r="6" fill="${t.muted}" opacity=".55"/>
<circle cx="74" cy="28" r="6" fill="${t.muted}" opacity=".3"/>
${text(96, 34, `~/danh — ${title}`, t, { size: 14, fill: t.muted })}
<line x1="0" y1="48" x2="${W}" y2="48" stroke="${t.border}" stroke-width="1.5"/>
${body}
</svg>
`;
}

function prompt(t, cmd, y = 84) {
  return text(36, y, `$ ${cmd}`, t, { size: 16, fill: t.accent, weight: 700 });
}

const builders = {
  header(t) {
    const px = 44, py = 104, ps = 238;
    const corner = (x, y, dx, dy) =>
      `<path d="M ${x + dx * 22} ${y} L ${x} ${y} L ${x} ${y + dy * 22}" fill="none" stroke="${t.accent}" stroke-width="3" stroke-linecap="round"/>`;
    const lines = (config.typingLines ?? [config.role]).slice(0, 3);
    const typing = lines.map((l, i) =>
      text(578, 320, `> ${l}`, t, { size: 16, fill: t.accent, weight: 700, anchor: "middle", cls: `type${i + 1}` })
    ).join("");
    const body = `
${prompt(t, "whoami --pixel")}
<circle class="dashspin" cx="${px + ps / 2}" cy="${py + ps / 2}" r="${ps / 2 + 26}" fill="none" stroke="${t.accent}" stroke-width="1.6" stroke-dasharray="4 10" opacity=".5"/>
<circle class="dashspinr" cx="${px + ps / 2}" cy="${py + ps / 2}" r="${ps / 2 + 40}" fill="none" stroke="${t.accent}" stroke-width="1.2" stroke-dasharray="26 14" opacity=".3"/>
<rect x="${px - 8}" y="${py - 8}" width="${ps + 16}" height="${ps + 16}" rx="14" fill="${t.panel}" stroke="url(#edge)" stroke-width="2" filter="url(#glow)"/>
<rect class="laser" x="${px - 8}" y="${py - 8}" width="${ps + 16}" height="3" fill="${t.levels[4]}" filter="url(#glow)"/>
${portrait(px, py, ps, t)}
${corner(px - 14, py - 14, 1, 1)}${corner(px + ps + 14, py - 14, -1, 1)}
${corner(px - 14, py + ps + 14, 1, -1)}${corner(px + ps + 14, py + ps + 14, -1, -1)}
<circle cx="578" cy="172" r="150" fill="url(#aurora)"/>
<g class="glitch" opacity="0">${mosaicText(config.shortName, 578, 116, 17, 4.5, t)}</g>
<g filter="url(#glow)">${mosaicText(config.shortName, 578, 116, 17, 4.5, t)}</g>
${text(578, 290, config.name, t, { size: 26, weight: 700, anchor: "middle", delay: 0.15 })}
${typing}

${text(578, 348, `${config.school} · ${config.major}`, t, { size: 14, fill: t.muted, anchor: "middle", delay: 0.35 })}
<g class="fade" style="animation-delay:.45s">
  <rect x="438" y="362" width="280" height="30" rx="15" fill="${t.panel}" stroke="${t.accent}"/>
  <circle class="cell" style="--o:1" cx="462" cy="377" r="5" fill="${t.levels[4]}"/>
  ${text(578, 382, "open to learn & build", t, { size: 13, fill: t.accent, anchor: "middle", cls: "" })}
</g>
${mosaic(36, 414, 62, 2, 9, 4.4, t, 42, 0.55)}`;
    return card(t, "header", 452, body, 11);
  },

  "git-log"(t) {
    const rows = config.gitLog.map((e, i) => {
      const y = 128 + i * 34;
      const head = i === config.gitLog.length - 1
        ? text(848, y, "(HEAD -> main)", t, { size: 13, fill: t.accent, weight: 700, anchor: "end", delay: 0.5 }) : "";
      return `
<circle class="pop" style="animation-delay:${i * 0.12}s" cx="52" cy="${y - 5}" r="5" fill="${t.levels[2 + (i % 3)]}"/>
${text(76, y, e.hash, t, { size: 15, fill: t.accent, delay: i * 0.1 })}
${text(160, y, e.message, t, { size: 15, delay: i * 0.1 })}${head}`;
    }).join("");
    const line = `<line class="draw" x1="52" y1="126" x2="52" y2="${128 + (config.gitLog.length - 1) * 34 - 5}" stroke="${t.accent}" stroke-width="2" opacity=".45"/>`;
    return card(t, "git log", 300, `${prompt(t, "git log --oneline --graph")}${line}${rows}`, 21);
  },

  activity(t) {
    const c = config.contributions ?? { weeks: [], activeDays: 0, longestStreak: 0, currentStreak: 0 };
    const weeks = c.weeks.slice(-53);
    const cell = 12, gap = 3.4, x0 = 44, y0 = 116;
    let cells = "";
    weeks.forEach((week, w) => {
      week.forEach((lvl, d) => {
        const delay = (w * 0.03).toFixed(2);
        cells += `<rect class="cell" style="--o:1;animation-delay:${delay}s" x="${(x0 + w * (cell + gap)).toFixed(1)}" y="${y0 + d * (cell + gap)}" width="${cell}" height="${cell}" rx="2.5" fill="${t.levels[lvl] ?? t.levels[0]}"/>`;
      });
    });
    // Rắn chạy zíc-zắc qua các cột tuần (SMIL animateMotion).
    const pts = [];
    weeks.forEach((_, w) => {
      const x = x0 + w * (cell + gap) + cell / 2;
      const top = y0 + cell / 2, bot = y0 + 6 * (cell + gap) + cell / 2;
      if (w % 2 === 0) pts.push(`${x.toFixed(1)},${top}`, `${x.toFixed(1)},${bot}`);
      else pts.push(`${x.toFixed(1)},${bot}`, `${x.toFixed(1)},${top}`);
    });
    const snakePath = `M ${pts.join(" L ")}`;
    const legend = t.levels.map((col, i) =>
      `<rect x="${716 + i * 18}" y="238" width="12" height="12" rx="2.5" fill="${col}"/>`).join("");
    const stats = [
      [`${c.activeDays}`, "active days"],
      [`${c.longestStreak} days`, "longest streak"],
      [`${c.currentStreak} day`, "current streak"],
    ].map(([big, small], i) => {
      const x = 44 + i * 190;
      return `<rect x="${x}" y="262" width="176" height="64" rx="10" fill="${t.panel}" stroke="${t.border}"/>
${text(x + 88, 292, big, t, { size: 21, weight: 700, fill: t.accent, anchor: "middle", delay: i * 0.08 })}
${text(x + 88, 314, small, t, { size: 12, fill: t.muted, anchor: "middle", delay: i * 0.08 })}`;
    }).join("");
    const body = `
${prompt(t, "git log --since=\"1 year ago\" --graph")}
${cells}
<circle r="8" fill="${t.levels[4]}" opacity="1" stroke="${t.bg}" stroke-width="1.6" filter="url(#glow)"><animateMotion dur="22s" repeatCount="indefinite" path="${snakePath}"/></circle>
<circle r="6" fill="${t.levels[4]}" opacity="0.85" stroke="${t.bg}" stroke-width="1.6" filter="url(#glow)"><animateMotion dur="22s" begin="-0.28s" repeatCount="indefinite" path="${snakePath}"/></circle>
<circle r="4.6" fill="${t.levels[3]}" opacity="0.7" stroke="${t.bg}" stroke-width="1.6" filter="url(#glow)"><animateMotion dur="22s" begin="-0.56s" repeatCount="indefinite" path="${snakePath}"/></circle>
<circle r="3.4" fill="${t.levels[3]}" opacity="0.55" stroke="${t.bg}" stroke-width="1.6" filter="url(#glow)"><animateMotion dur="22s" begin="-0.84s" repeatCount="indefinite" path="${snakePath}"/></circle>
<circle r="2.4" fill="${t.levels[2]}" opacity="0.4" stroke="${t.bg}" stroke-width="1.6" filter="url(#glow)"><animateMotion dur="22s" begin="-1.12s" repeatCount="indefinite" path="${snakePath}"/></circle>
${text(660, 248, "Less", t, { size: 12, fill: t.muted })}
${legend}
${text(812, 248, "More", t, { size: 12, fill: t.muted })}
${stats}
${text(856, 300, "snapshot", t, { size: 12, fill: t.muted, anchor: "end" })}
${text(856, 318, "23/12/2026", t, { size: 12, fill: t.muted, anchor: "end" })}`;
    return card(t, "activity", 352, body, 25);
  },

  stack(t) {
    const cols = 4, cw = 196, ch = 54, gap = 14, x0 = 36, y0 = 108;
    const cells = config.stack.slice(0, 16).map((name, i) => {
      const x = x0 + (i % cols) * (cw + gap);
      const y = y0 + Math.floor(i / cols) * (ch + gap);
      const dots = [0, 1, 2, 3, 4].map((d) =>
        `<rect x="${x + 48 + d * 11}" y="${y + 40}" width="7" height="7" rx="1.5" fill="${t.levels[d < 3 + (i % 3) ? 3 : 0]}"/>`).join("");
      return `
<g class="pop" style="animation-delay:${(i * 0.05).toFixed(2)}s">
<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="9" fill="${t.panel}" stroke="${t.border}"/>
${mosaic(x + 14, y + 15, 3, 3, 6, 2.5, t, 100 + i * 13, 0.85)}
${text(x + 48, y + 30, name, t, { size: 15, weight: 600, cls: "" })}
${dots}
${text(x + cw - 10, y + 18, String(i + 1).padStart(2, "0"), t, { size: 10, fill: t.muted, anchor: "end", cls: "" })}
</g>`;
    }).join("");
    return card(t, "stack", 400, `${prompt(t, "ls ./stack  # 16 tools")}${cells}`, 31);
  },

  stats(t) {
    const g = config.githubStats ?? {};
    const items = [
      [String(g.publicRepos ?? config.projects.length), "public repos"],
      [String(g.activeDays ?? 0), "active days / year"],
      [`${g.longestStreak ?? 0} days`, "longest streak"],
      [String(config.stack.length), "tools in stack"],
    ];
    const cw = 196, gap = 14, x0 = 36;
    const boxes = items.map(([big, small], i) => {
      const x = x0 + i * (cw + gap);
      return `
<g class="pop" style="animation-delay:${i * 0.09}s">
<rect x="${x}" y="108" width="${cw}" height="104" rx="10" fill="${t.panel}" stroke="${t.border}"/>
${mosaic(x + 16, 124, 6, 1, 8, 3.5, t, 300 + i * 17, 0.8)}
${text(x + cw / 2, 172, big, t, { size: 27, weight: 700, fill: t.accent, anchor: "middle", cls: "" })}
${text(x + cw / 2, 198, small, t, { size: 13, fill: t.muted, anchor: "middle", cls: "" })}
</g>`;
    }).join("");
    return card(t, "stats", 248, `${prompt(t, "gh api users/" + config.username + "  # snapshot " + (config.githubStats?.snapshot ?? ""))}${boxes}`, 41);
  },

  languages(t) {
    // Thanh ngôn ngữ dạng 40 ô mosaic, số ô sáng theo %.
    const rows = config.languages.map((l, i) => {
      const y = 122 + i * 48;
      const lit = Math.round((l.percent / 100) * 40);
      let cells = "";
      for (let c = 0; c < 40; c++) {
        const lvl = c < lit ? 2 + (c % 3) : 0;
        cells += `<rect class="cell" style="--o:1;animation-delay:${(c * 0.03 + i * 0.1).toFixed(2)}s" x="${220 + c * 13}" y="${y - 13}" width="10" height="16" rx="2" fill="${t.levels[lvl]}"/>`;
      }
      return `
${text(36, y, l.name, t, { size: 15, weight: 600, delay: i * 0.08 })}
${cells}
${text(758, y, `${l.percent}%`, t, { size: 15, fill: t.accent, weight: 700, delay: i * 0.08 })}`;
    }).join("");
    const note = text(36, 326, "# tỉ lệ ước lượng, sửa trong profile.config.json", t, { size: 13, fill: t.muted });
    return card(t, "languages", 352, `${prompt(t, "github-linguist --breakdown")}${rows}${note}`, 51);
  },

  projects(t) {
    const rows = config.projects.map((p, i) => {
      const y = 108 + i * 68;
      const tags = p.tech.split("·").map((s) => s.trim()).filter(Boolean);
      let tx = 848;
      const pills = [...tags].reverse().map((tag) => {
        const wdt = tag.length * 7.6 + 18;
        tx -= wdt + 8;
        return `<rect x="${tx.toFixed(0)}" y="${y + 16}" width="${wdt.toFixed(0)}" height="24" rx="12" fill="none" stroke="${t.accent}" opacity=".8"/>
${text(tx + wdt / 2, y + 32, tag, t, { size: 11.5, fill: t.accent, anchor: "middle", cls: "" })}`;
      }).join("");
      return `
<g class="pop" style="animation-delay:${i * 0.08}s">
<rect x="36" y="${y}" width="828" height="56" rx="9" fill="${t.panel}" stroke="${t.border}"/>
${mosaic(52, y + 14, 3, 3, 7, 3, t, 500 + i * 19, 0.85)}
${text(96, y + 26, p.name, t, { size: 16, weight: 700, cls: "" })}
<circle class="cell" style="--o:1" cx="${104 + p.name.length * 9.8}" cy="${y + 21}" r="4" fill="${t.levels[4]}"/>
${text(96, y + 46, p.description, t, { size: 13, fill: t.muted, cls: "" })}
${pills}
</g>`;
    }).join("");
    return card(t, "projects", 404, `${prompt(t, "ls ./projects")}${rows}`, 61);
  },

  links(t) {
    const rows = [
      ["github ", `github.com/${config.username}`],
      ["email  ", config.email],
      ["discord", "discord.gg/danhgay"],
      ["konect ", "konect.gg/zic"],
      ["web    ", "ngothanhdanhaz-blip.github.io/portfolio"],
      ["based  ", `${config.location} · UTC+07:00`],
    ].map(([k, v], i) => {
      const y = 126 + i * 34;
      return `${text(36, y, `${k} ->`, t, { size: 15, fill: t.accent, weight: 700, delay: i * 0.07 })}${text(164, y, v, t, { size: 15, delay: i * 0.07 })}`;
    }).join("");
    return card(t, "links", 354, `${prompt(t, "cat links.txt")}${rows}`, 71);
  },

  orbit(t) {
    const cx = W / 2, cy = 252;
    const ring = (r, items, cls, dur) => {
      const nodes = items.map((name, i) => {
        const a = (i / items.length) * Math.PI * 2;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        const wdt = name.length * 7.4 + 20;
        return `<g><rect x="${(x - wdt / 2).toFixed(0)}" y="${(y - 14).toFixed(0)}" width="${wdt.toFixed(0)}" height="28" rx="14" fill="${t.panel}" stroke="${t.accent}" opacity=".95"/>${text(x, y + 5, name, t, { size: 12.5, fill: t.accent, weight: 700, anchor: "middle", cls: "" })}</g>`;
      }).join("");
      const dir = cls === "spin" ? 360 : -360;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.accent}" stroke-dasharray="3 7" opacity=".4"/>
<g>${nodes}<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="${dir} ${cx} ${cy}" dur="${cls === "spin" ? 30 : 44}s" repeatCount="indefinite"/></g>`;
    };
    const body = `
${prompt(t, "npm run orbit --stack")}
${ring(192, config.stack.slice(8, 16), "spinr")}
${ring(118, config.stack.slice(0, 8), "spin")}
<circle cx="${cx}" cy="${cy}" r="52" fill="${t.panel}" stroke="url(#edge)" stroke-width="2.5" filter="url(#glow)"/>
${text(cx, cy - 2, config.shortName, t, { size: 21, weight: 700, fill: t.accent, anchor: "middle", cls: "" })}
${text(cx, cy + 20, "core", t, { size: 12, fill: t.muted, anchor: "middle", cls: "" })}`;
    return card(t, "tech orbit", 500, body, 91);
  },

  code(t) {
    const lines = [
      ["// danh.ts — who am i?", t.muted],
      ["const danh = {", t.text],
      ["  school: 'Cao Thang College',", t.accent],
      ["  major: 'Mobile Development',", t.accent],
      ["  stack: ['Flutter', 'Dart', 'Node.js'],", t.accent],
      ["  building: 'Omega Quiz + Discord Bot',", t.accent],
      ["  intern: 'IT Support @ Dai Duong',", t.accent],
      ["  sens: '1600 DPI x 0.3 = 480 eDPI',", t.accent],
      ["  coffee: true, bugs: 'fixing...',", t.text],
      ["};", t.text],
      ["danh.ship(); // every day", t.levels[4]],
    ];
    const rows = lines.map(([ln, col], i) => {
      const y = 132 + i * 31;
      return `${text(64, y, String(i + 1).padStart(2, "0"), t, { size: 13, fill: t.muted, anchor: "end", delay: i * 0.09 })}${text(84, y, ln, t, { size: 16.5, fill: col, weight: i === 10 ? 700 : 400, delay: i * 0.09 })}`;
    }).join("");
    const body = `
${prompt(t, "code danh.ts")}
<rect x="36" y="100" width="828" height="369" rx="12" fill="${t.panel}" stroke="url(#edge)" stroke-width="1.6"/>
<line x1="76" y1="100" x2="76" y2="469" stroke="${t.border}"/>
${rows}
<rect class="cursor" x="300" y="429" width="11" height="20" fill="${t.accent}" filter="url(#glow)"/>`;
    return card(t, "danh.ts", 501, body, 97);
  },

  footer(t) {
    // Sóng ô vuông hình sin nhấp nhô.
    let wave = "";
    for (let c = 0; c < 62; c++) {
      const y = 78 + Math.round(Math.sin(c / 4.2) * 12);
      wave += `<rect class="bob" style="animation-delay:${(c * 0.07).toFixed(2)}s" x="${36 + c * 13.4}" y="${y}" width="9" height="9" rx="2" fill="${t.levels[1 + (c % 4)]}"/>`;
    }
    const body = `
${wave}
<g filter="url(#glow)">${text(W / 2, 142, "$ git push origin main", t, { size: 19, fill: t.accent, weight: 700, anchor: "middle" })}</g>
<rect class="cursor" x="${W / 2 + 118}" y="128" width="10" height="18" fill="${t.accent}"/>
${text(W / 2, 168, "Everything up-to-date · Thanks for visiting!", t, { size: 14, fill: t.muted, anchor: "middle", delay: 0.15 })}
${text(W / 2, 192, `${config.name} · @${config.username}`, t, { size: 13, fill: t.muted, anchor: "middle", delay: 0.25 })}`;
    return card(t, "footer", 220, body, 81);
  },
};

const order = ["header", "git-log", "activity", "orbit", "code", "stack", "stats", "languages", "projects", "links", "footer"];

for (const [themeName, t] of Object.entries(themes)) {
  const dir = path.join(root, "assets", themeName);
  await mkdir(dir, { recursive: true });
  for (const name of order) {
    await writeFile(path.join(dir, `${name}.svg`), builders[name](t), "utf8");
  }
}

const picture = (name, alt) => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/dark/${name}.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/light/${name}.svg">
  <img alt="${alt}" src="./assets/dark/${name}.svg" width="100%">
</picture>`;

// shields.io: "-" là dấu tách label/message nên phải escape thành "--", "_" thành "__"
const shieldEscape = (s) => encodeURIComponent(s.replace(/-/g, "--").replace(/_/g, "__"));
const badge = (label, message, href) =>
  `[![${label}](https://img.shields.io/badge/${shieldEscape(label)}-${shieldEscape(message)}-1a7f37?style=flat-square&logo=${label.toLowerCase()}&logoColor=white)](${href})`;

const U = config.username;
const dyn = (dark, light, alt, width = "100%") => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${dark}">
  <source media="(prefers-color-scheme: light)" srcset="${light}">
  <img alt="${alt}" src="${dark}" width="${width}">
</picture>`;

const statsCard = dyn(
  `https://github-stats-extended.vercel.app/api?username=${U}&show_icons=true&hide_border=true&bg_color=0d1117&title_color=3fb950&icon_color=3fb950&text_color=e6edf3`,
  `https://github-stats-extended.vercel.app/api?username=${U}&show_icons=true&hide_border=true&bg_color=ffffff&title_color=1a7f37&icon_color=1a7f37&text_color=1f2328`,
  "GitHub stats (live)", "49%");
const langsCard = dyn(
  `https://github-stats-extended.vercel.app/api/top-langs?username=${U}&layout=compact&langs_count=6&hide_border=true&bg_color=0d1117&title_color=3fb950&text_color=e6edf3`,
  `https://github-stats-extended.vercel.app/api/top-langs?username=${U}&layout=compact&langs_count=6&hide_border=true&bg_color=ffffff&title_color=1a7f37&text_color=1f2328`,
  "Top languages (live)", "49%");
const streakCard = dyn(
  `https://streak-stats.demolab.com/?user=${U}&hide_border=true&background=0d1117&ring=3fb950&fire=3fb950&currStreakLabel=3fb950&currStreakNum=e6edf3&sideNums=e6edf3&sideLabels=e6edf3&dates=8b949e`,
  `https://streak-stats.demolab.com/?user=${U}&hide_border=true&background=ffffff&ring=1a7f37&fire=1a7f37&currStreakLabel=1a7f37&currStreakNum=1f2328&sideNums=1f2328&sideLabels=1f2328&dates=57606a`,
  "Contribution streak (live)");
const activityGraph = dyn(
  `https://github-readme-activity-graph.ashutosh-dwivedi0710.workers.dev/graph?username=${U}&hide_border=true&bg_color=0d1117&color=e6edf3&line=3fb950&point=3fb950&area=true&area_color=3fb950`,
  `https://github-readme-activity-graph.ashutosh-dwivedi0710.workers.dev/graph?username=${U}&hide_border=true&bg_color=ffffff&color=1f2328&line=1a7f37&point=1a7f37&area=true&area_color=1a7f37`,
  "Activity graph — last 31 days (live)");
const skillIcons = dyn(
  `https://skillicons.dev/icons?i=flutter,dart,cpp,js,nodejs,discordjs,arduino,figma,git,github,vscode,firebase&theme=dark&perline=12`,
  `https://skillicons.dev/icons?i=flutter,dart,cpp,js,nodejs,discordjs,arduino,figma,git,github,vscode,firebase&theme=light&perline=12`,
  "Tech stack icons");
const snake = dyn(
  `https://raw.githubusercontent.com/${U}/${U}/output/github-contribution-grid-snake-dark.svg`,
  `https://raw.githubusercontent.com/${U}/${U}/output/github-contribution-grid-snake.svg`,
  "Contribution snake (auto-generated by GitHub Actions)");
const contrib3d = dyn(
  `./profile-3d-contrib/profile-night-green.svg`,
  `./profile-3d-contrib/profile-green-animate.svg`,
  "3D contribution calendar (auto-generated by GitHub Actions)");

const sections = {
  header: picture("header", `${config.name} — header`),
  "git-log": picture("git-log", `${config.name} — git log`),
  activity: picture("activity", `${config.name} — activity`),
  orbit: picture("orbit", `${config.name} — tech orbit`),
  code: picture("code", `${config.name} — danh.ts`),
  stack: picture("stack", `${config.name} — stack`),
  stats: picture("stats", `${config.name} — stats`),
  languages: picture("languages", `${config.name} — languages`),
  projects: picture("projects", `${config.name} — projects`),
  links: picture("links", `${config.name} — links`),
  footer: picture("footer", `${config.name} — footer`),
};

const readme = `<!-- File này do scripts/generate.mjs sinh ra. Sửa profile.config.json rồi chạy lại script. -->
<div align="center">

${sections.header}

[![Typing SVG](https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&pause=1000&color=3FB950&center=true&vCenter=true&width=700&lines=Mobile+Dev+%7C+Flutter+%26+Dart;IT+Support+Intern+%40+Dai+Duong;Valorant+1600+DPI+x+0.3+%3D+480+eDPI)](https://ngothanhdanhaz-blip.github.io/portfolio)

[![Portfolio](https://img.shields.io/badge/Portfolio-ngothanhdanhaz--blip.github.io%2Fportfolio-1a7f37?style=flat-square&logo=githubpages&logoColor=white)](https://ngothanhdanhaz-blip.github.io/portfolio)
${badge("GitHub", config.username, `https://github.com/${config.username}`)}
${badge("Gmail", config.email, `mailto:${config.email}`)}
${badge("Discord", "discord.gg/danhgay", "https://discord.gg/danhgay")}
${badge("Konect", "konect.gg/zic", "https://konect.gg/zic")}
[![Valorant](https://img.shields.io/badge/Valorant-1600_DPI_x_0.3-1a7f37?style=flat-square&logo=valorant&logoColor=white)](https://konect.gg/zic)
![Profile views](https://komarev.com/ghpvc/?username=${U}&label=Profile+views&color=1a7f37&style=flat-square)

**${config.name}** — sinh viên ${config.school}, ${config.major.toLowerCase()}. Đang xây Omega Quiz bằng Flutter, bot Discord bằng Node.js + Gemini, và thực tập Hỗ trợ kỹ thuật IT tại Đại Dương.
🌐 Portfolio 3D: **[ngothanhdanhaz-blip.github.io/portfolio](https://ngothanhdanhaz-blip.github.io/portfolio)** · 🎮 Gear: Attack Shark X68 Pro HE · Razer Viper V3 Pro White · 1600 DPI × 0.3

${sections["git-log"]}

${sections.activity}

<details>
<summary>🐍 Snake + 3D contribution + activity graph (tự sinh bằng GitHub Actions)</summary>

${snake}

${contrib3d}

${activityGraph}

</details>

${sections.orbit}

${sections.code}

${sections.stack}

${skillIcons}

${sections.stats}

${statsCard}
${langsCard}

${streakCard}

${sections.languages}

${sections.projects}

**[🌐 Portfolio](https://ngothanhdanhaz-blip.github.io/portfolio)** · **[💻 GitHub](https://github.com/${U})** · **[🎧 Konect gear](https://konect.gg/zic)** · **[💬 Discord](https://discord.gg/danhgay)**

${sections.links}

${sections.footer}

</div>
`;

await writeFile(path.join(root, "README.md"), readme, "utf8");
console.log(`OK: đã sinh ${order.length * 2} thẻ SVG (dark + light) và README.md`);
