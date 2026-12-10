/* ojr-hillclimbing — renders feed.json (built by scripts/build.py). No dependencies. */

/* Sidebar links: fill in a url to show it; empty urls are hidden. */
const LINKS = [
  { name: "GitHub",         url: "", icon: '<path d="M8 0a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.4.7 0-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.6 7.6 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 0z" fill="currentColor"/>' },
  { name: "Google Scholar", url: "", icon: '<path d="M8 1.5 1 6l7 4.5L15 6z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 8v3.5c1 1.2 2.4 1.8 4 1.8s3-.6 4-1.8V8" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { name: "ORCID",          url: "", icon: '<circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 5v6M8.5 5h1.2a3 3 0 0 1 0 6H8.5z" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { name: "Bluesky",        url: "", icon: '<path d="M3.5 2.2C5.3 3.6 7.3 6.3 8 7.8c.7-1.5 2.7-4.2 4.5-5.6 1.3-1 3.5-1.8 3.5.7 0 .5-.3 4.2-.5 4.8-.6 2.1-2.8 2.7-4.7 2.3 3.4.6 4.2 2.5 2.4 4.4-3.5 3.6-5-.9-5.4-2l-.1-.3-.1.3c-.4 1.1-1.9 5.6-5.4 2-1.8-1.9-1-3.8 2.4-4.4-1.9.3-4.1-.2-4.7-2.3C.3 7.1 0 3.4 0 2.9c0-2.5 2.2-1.7 3.5-.7z" fill="currentColor"/>' },
  { name: "Email",          url: "", icon: '<rect x="1.5" y="3" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m2 4 6 5 6-5" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
];

const TRACKS = ["success", "ongoing", "failure"];
const HASH = { success: "successes", ongoing: "ongoing", failure: "failures" };
const EMPTY = {
  success: "No preprints yet. Check Ongoing to see what's close.",
  ongoing: "Nothing in progress right now.",
  failure: "No failures logged yet.",
};

let CARDS = [];
let current = "success";

/* ---------- helpers ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function md(s) {
  return String(s ?? "").split(/\n\s*\n/).map(p => "<p>" + esc(p)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>") + "</p>").join("");
}
function fmtDate(d) {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
const sec = (h, body) => body ? `<div class="sec"><h3>${h}</h3>${md(body)}</div>` : "";
const docIcon = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 1.5h5.5L13 5v9.5H4z"/><path d="M9.5 1.5V5H13"/></svg>`;

/* ---------- cards ---------- */
function meta(c) {
  const label = c.status === "success" ? "Preprint" : c.status === "ongoing" ? "Updated" : (c.verdict || "ended");
  const badge = c.status === "failure" ? (c.verdict || "failure") : c.status;
  return `<div class="card-meta">
    <div class="l"><span class="badge">${esc(badge)}</span>${c.demo ? '<span class="badge demo">demo</span>' : ""}<span>${esc(c.repo || c.slug)}</span></div>
    ${c.repo_url ? `<a class="repo-link" href="${esc(c.repo_url)}" target="_blank" rel="noopener">view the repo: ${esc(c.repo_url.replace(/\/+$/, "").split("/").pop())}</a>` : ""}
    <div class="l r"><time datetime="${esc(c.date)}">${esc(label)} · ${fmtDate(c.date)}</time></div>
  </div>`;
}
const titleHtml = c => esc(c.title) + (c.tool && c.status !== "failure" ? ` <span class="tool-paren">(<code class="tool">${esc(c.tool)}</code>)</span>` : "");
const tags = c => `<div class="tags">${(c.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join("")}</div>`;
const proc = (c, open) => `<details class="proc"${open ? " open" : ""} data-slug="${esc(c.slug)}"><summary>Process</summary><div class="proc-fig"></div></details>`;

function successCard(c) {
  const hero = `<div class="hero">${c.headline.map(im => `<figure>
      <a href="${esc(im.src)}" target="_blank" rel="noopener"><img src="${esc(im.src)}" alt="${esc(im.alt || "")}" loading="lazy"></a>
      ${im.caption ? `<figcaption>${esc(im.caption)}</figcaption>` : ""}</figure>`).join("")}</div>`;
  const href = c.doi ? `https://doi.org/${c.doi}` : c.preprint_url;
  return `${meta(c)}<div class="card-head"><h2>${titleHtml(c)}</h2></div>${hero}<div class="card-body">
    ${sec("What we did", c.did)}
    <div class="pair">${sec("Impact", c.impact)}${sec("Big picture", c.big_picture)}</div>
    <div class="card-foot">${tags(c)}<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">${docIcon}Read the preprint</a></div>
  </div>${proc(c, false)}`;
}
function ongoingCard(c) {
  return `${meta(c)}<div class="stage"><b>Current stage</b><span>${esc(c.stage)}</span></div><div class="card-body">
    <h2>${titleHtml(c)}</h2>
    ${sec("What we're trying", c.trying)}
    <div class="pair">${sec("Impact if it works", c.impact)}${sec("Big picture", c.big_picture)}</div>
    ${c.tags?.length ? `<div class="card-foot">${tags(c)}</div>` : ""}
  </div>${proc(c, false)}`;
}
function failureCard(c) {
  return `${meta(c)}<div class="card-body">
    <h2>${titleHtml(c)}</h2>
    ${sec("What we tried", c.tried)}
    ${sec("Why it didn't work out", c.why_failed)}
    ${c.tags?.length ? `<div class="card-foot">${tags(c)}</div>` : ""}
  </div>${proc(c, false)}`;
}
const RENDER = { success: successCard, ongoing: ongoingCard, failure: failureCard };

/* ---------- process diagram: layered DAG -> SVG ---------- */
const KIND = {
  data: { fill: "#ebe5da", stroke: "#8a7f70", text: "#2b2620", sub: "#6b6155" },
  step: { fill: "#fffdf8", stroke: "#2b2620", text: "#2b2620", sub: "#6b6155" },
  pass: { fill: "#dcefd3", stroke: "#4f8a4c", text: "#1f3d1d", sub: "#46663f" },
  warn: { fill: "#f8e8b8", stroke: "#b08419", text: "#4a3608", sub: "#7a5f1e" },
  fail: { fill: "#f6d3ca", stroke: "#b5483a", text: "#5a1b12", sub: "#8a3a2e" },
  stop: { fill: "#2b2620", stroke: "#2b2620", text: "#f6f1e7", sub: "#cbbca4" },
};
let svgSeq = 0;

function layoutDag(p) {
  const nodes = p.nodes, edges = (p.edges || []).filter(e => e.length >= 2);
  const idx = Object.fromEntries(nodes.map((n, i) => [n.id, i]));
  const parents = nodes.map(() => []), kids = nodes.map(() => []);
  edges.forEach(([a, b]) => { if (a in idx && b in idx) { kids[idx[a]].push(idx[b]); parents[idx[b]].push(idx[a]); } });
  // longest-path layering (Kahn)
  const indeg = parents.map(ps => ps.length), layer = nodes.map(() => 0), q = [];
  indeg.forEach((d, i) => d || q.push(i));
  while (q.length) { const u = q.shift(); for (const v of kids[u]) { layer[v] = Math.max(layer[v], layer[u] + 1); if (!--indeg[v]) q.push(v); } }
  const L = Math.max(...layer) + 1;
  const cols = Array.from({ length: L }, () => []);
  nodes.forEach((_, i) => cols[layer[i]].push(i));
  // barycentre ordering, a few sweeps down and up
  const pos = new Array(nodes.length);
  const setPos = () => cols.forEach(c => c.forEach((i, k) => pos[i] = (k + .5) / c.length));
  setPos();
  for (let s = 0; s < 4; s++) {
    const down = s % 2 === 0;
    for (let l = down ? 1 : L - 2; down ? l < L : l >= 0; l += down ? 1 : -1) {
      const nb = down ? parents : kids;
      cols[l].sort((a, b) => bary(a) - bary(b));
      function bary(i) { return nb[i].length ? nb[i].reduce((t, j) => t + pos[j], 0) / nb[i].length : pos[i]; }
      setPos();
    }
  }
  return { cols, edges: edges.map(([a, b]) => [idx[a], idx[b]]) };
}

function renderProcess(p, availW) {
  const { cols, edges } = layoutDag(p);
  const N = p.nodes, hasSub = N.some(n => n.sub);
  const textW = n => Math.max((n.label || "").length * 7.3, (n.sub || "").length * 6.1);
  const w = Math.min(196, Math.max(112, Math.max(...N.map(textW)) + 26));
  const h = hasSub ? 50 : 36;
  const L = cols.length, M = Math.max(...cols.map(c => c.length));
  // left-to-right columns, wrapped into bands like text when too wide;
  // a single column per band (phones) becomes a plain top-to-bottom flow
  const gx = 44, gy = 14, bandGap = 40, minScale = 0.8;
  const K = Math.max(1, Math.min(L, Math.floor((availW / minScale + gx) / (w + gx))));
  const vertical = K === 1 || availW < 460;
  const vgx = 12, vgy = 34;
  const xy = [], band = [];
  let W, H;
  if (vertical) {
    W = M * w + (M - 1) * vgx; H = L * h + (L - 1) * vgy;
    cols.forEach((c, l) => c.forEach((i, k) => {
      const rowW = c.length * w + (c.length - 1) * vgx;
      xy[i] = [(W - rowW) / 2 + k * (w + vgx), l * (h + vgy)];
    }));
  } else {
    const nb = Math.ceil(L / K), per = Math.ceil(L / nb); // balance bands
    W = Math.min(L, per) * w + (Math.min(L, per) - 1) * gx;
    let y0 = 0;
    for (let b = 0; b < nb; b++) {
      const bc = cols.slice(b * per, (b + 1) * per);
      const bm = Math.max(...bc.map(c => c.length)), bh = bm * h + (bm - 1) * gy;
      bc.forEach((c, j) => c.forEach((i, k) => {
        const colH = c.length * h + (c.length - 1) * gy;
        xy[i] = [j * (w + gx), y0 + (bh - colH) / 2 + k * (h + gy)]; band[i] = b;
      }));
      y0 += bh + bandGap;
    }
    H = y0 - bandGap;
  }
  const id = "ah" + (++svgSeq), pad = 6;
  const paths = edges.map(([a, b]) => {
    const [x1, y1] = xy[a], [x2, y2] = xy[b];
    if (vertical || band[a] !== band[b]) {
      const sx = x1 + w / 2, sy = y1 + h, ex = x2 + w / 2, ey = y2 - 3, my = (sy + ey) / 2;
      return `<path d="M${sx},${sy} C${sx},${my} ${ex},${my} ${ex},${ey}"/>`;
    }
    const sx = x1 + w, sy = y1 + h / 2, ex = x2 - 3, ey = y2 + h / 2, mx = (sx + ex) / 2;
    return `<path d="M${sx},${sy} C${mx},${sy} ${mx},${ey} ${ex},${ey}"/>`;
  }).join("");
  const boxes = N.map((n, i) => {
    const k = KIND[n.kind] || KIND.step, [x, y] = xy[i], cx = x + w / 2;
    const ly = n.sub ? y + h / 2 - 3 : y + h / 2 + 4.5;
    return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${k.fill}" stroke="${k.stroke}" stroke-width="1.4"/>
      <text x="${cx}" y="${ly}" text-anchor="middle" font-size="12.5" font-weight="600" fill="${k.text}">${esc(n.label)}</text>
      ${n.sub ? `<text x="${cx}" y="${y + h / 2 + 13}" text-anchor="middle" font-size="10.5" font-family="JetBrains Mono,monospace" fill="${k.sub}">${esc(n.sub)}</text>` : ""}</g>`;
  }).join("");
  return `<svg viewBox="${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}" width="${W + 2 * pad}" font-family="Inter,system-ui,sans-serif" role="img" aria-label="Process diagram">
    <defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="#6b6155"/></marker></defs>
    <g fill="none" stroke="#8a7f70" stroke-width="1.4" marker-end="url(#${id})">${paths}</g>${boxes}</svg>`;
}

/* ---------- process timeline: the under-the-hood audit trail, top -> bottom ----------
   Spec: see CLAUDE.md ("process timeline"). Everything explains itself via hover <title>s. */
const ARM_PAL = ["#c25a12", "#0f8a6c", "#6a46a8", "#2f6db5", "#b3366e", "#7d6a12", "#4d7f2a", "#8a3b2e"];
const STEER_COL = { h: "#0072B2", s: "#56B4E9", c: "#009E73", p: "#E69F00", r: "#CC79A7", w: "#8a8d93" };
const STEER_NAME = { h: "held-out data & pre-registration", s: "statistical inference", c: "controls & nulls", p: "provenance & reproducibility", r: "claims & reporting", w: "claim wording" };
const VERDICT = { nogo: ["#d55e00", "NO-GO"], go: ["#1f1b17", "GO"], pass: ["#1f1b17", "PASS"], conditional: ["#1f1b17", "conditional GO"] };
const OUTCOME = {
  promoted: { fill: "#dff2e6", stroke: "#1a8f68", text: "#0f5e43" },
  ongoing:  { fill: "#f8e8b8", stroke: "#b08419", text: "#4a3608" },
  parked:   { fill: "#ece8e1", stroke: "#8a7f70", text: "#4a4238", dash: "4 3" },
  killed:   { fill: "#2b2620", stroke: "#b5483a", text: "#f6f1e7" },
  dropped:  { fill: "#2b2620", stroke: "#b5483a", text: "#f6f1e7" },
};
const RED = "#d0312d", ORANGE = "#e08a00", GOLD = "#d99a00", INK = "#1f1b17";

const parseSteers = s => [...String(s || "").matchAll(/([hscprw])([*~]?)/gi)]
  .map(m => ({ k: m[1].toLowerCase(), block: m[1] === m[1].toUpperCase(), waived: m[2] }));
function wrapText(t, n, max = 3) {
  const out = []; let line = "";
  for (const w of String(t || "").split(/\s+/)) {
    if ((line + " " + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s*\S*$/, "") + "…"; }
  return out;
}
const tw = (s, px) => String(s || "").length * px; // rough text width

function renderTimeline(p) {
  const ev = p.events, idx = Object.fromEntries(ev.map((e, i) => [e.id, i]));
  const stages = p.stages || [], sIdx = Object.fromEntries(stages.map((s, i) => [s.id, i]));
  const TIER_X = [8, 22, 36], TIER_W = 10, COMB = 312, SPX = 396, ARM0 = 486, LANE = 30;
  const halfW = e => e.type === "audit" ? 11 : e.type === "lock" ? 8
    : Math.max({ version: 30, checkpoint: 30, run: 42, end: 50 }[e.type] || 30, tw(e.label, 6.6) / 2 + 9, tw(e.sub, 4.9) / 2 + 9);
  const halfH = e => ({ audit: 11, version: 16, checkpoint: 16, run: 18, lock: 8, end: 18 }[e.type] || 14);

  const comb = ev.map(() => []);
  (p.comb || []).forEach(c => c.at in idx && comb[idx[c.at]].push({ ...c, lines: wrapText(c.text, 46) }));
  const arms = (p.arms || []).filter(a => a.from in idx).map((a, k) => ({
    ...a, color: a.color || ARM_PAL[k % ARM_PAL.length], i0: idx[a.from], i1: a.to in idx ? idx[a.to] : null,
    end: a.end || (a.to in idx ? "merge" : "open"),
  }));
  const testsAt = ev.map(() => 0);
  arms.forEach(a => Object.entries(a.tests || {}).forEach(([id, s]) => { if (id in idx) testsAt[idx[id]] = Math.max(testsAt[idx[id]], s.replace(/[^+-]/g, "").length); }));

  // --- vertical layout: stage bands with headers, one row per event ---
  const Y = [], bands = [];
  let y = 6, band = null;
  ev.forEach((e, i) => {
    const sid = e.stage || band?.id;
    if (!band || sid !== band.id) {
      if (band) band.y1 = y - 4;
      band = { id: sid, st: stages[sIdx[sid]], y0: y }; bands.push(band);
      y += band.st ? 38 : 8;
    }
    const st = parseSteers(e.steers);
    const nLines = comb[i].reduce((t, c) => t + c.lines.length, 0) + Math.max(0, comb[i].length - 1) * 0.4;
    const h = Math.max(2 * halfH(e), nLines * 12, Math.ceil(st.length / 4) * 9, testsAt[i] * 8);
    Y[i] = y + h / 2; y += h + 16;
  });
  const last = ev[ev.length - 1], openEnd = last?.type === "end" && last.outcome === "ongoing";
  let bottom = y + (openEnd ? 26 : 0);
  band.y1 = bottom;

  // --- arms: lanes assigned greedily so wires never overlap ---
  const laneEnd = [];
  arms.forEach(a => {
    const e0 = ev[a.i0], y0 = Y[a.i0] + Math.max(halfH(e0), Math.ceil(parseSteers(e0.steers).length / 4) * 4.5) + 3, labLen = tw(a.label, 6.4) + 54;
    let yE;
    if (a.end === "merge") yE = Y[a.i1 ?? ev.length - 1];
    else if (a.end === "open") yE = bottom;
    else { // kill: after its own test dots, and after its label has room
      const td = a.tests && a.to in (a.tests) ? a.tests[a.to].length * 4 + 10 : 0;
      yE = Math.max(a.i1 != null ? Y[a.i1] + td : 0, y0 + labLen);
    }
    a.y0 = y0; a.yE = yE;
    const occ = a.end === "kill" ? yE + tw(a.note, 5.4) + 18 : yE;
    let lane = laneEnd.findIndex(e => e < y0 - 6);
    if (lane < 0) { lane = laneEnd.length; laneEnd.push(0); }
    laneEnd[lane] = occ; a.x = ARM0 + lane * LANE;
    bottom = Math.max(bottom, occ + 4);
  });
  band.y1 = bottom;
  const W = Math.max(640, ARM0 + laneEnd.length * LANE + 14), H = bottom + 6;
  const top = bands[0].y0;
  const o = [];
  const T = s => `<title>${esc(s)}</title>`;

  // stage bands
  bands.forEach((b, k) => {
    if (k % 2 === 0) o.push(`<rect x="0" y="${b.y0}" width="${W}" height="${b.y1 - b.y0}" fill="rgba(43,38,32,.055)"/>`);
    if (b.st) o.push(`<text x="58" y="${b.y0 + 16}" font-size="11.5" font-weight="700" letter-spacing=".06em" fill="${INK}">${esc(String(b.st.label).toUpperCase())}</text>`,
      b.st.sub ? `<text x="58" y="${b.y0 + 29}" font-size="9.5" fill="#6b6155">${esc(b.st.sub)}</text>` : "");
  });

  // data tiers: open, or sealed (hatched) until the one look, then spent (black)
  (p.tiers || []).slice(0, 3).forEach((t, k) => {
    const x = TIER_X[k], lookY = t.look in idx ? Y[idx[t.look]] : null;
    if (t.open) {
      o.push(`<rect x="${x}" y="${top}" width="${TIER_W}" height="${bottom - top}" fill="#dcd5ca">${T(t.label + ": open throughout")}</rect>`);
    } else {
      const ye = lookY ?? bottom;
      o.push(`<rect x="${x}" y="${top}" width="${TIER_W}" height="${ye - top}" fill="url(#hatch)" stroke="#b9b0a3" stroke-width=".6">${T(t.label + (lookY ? ": sealed until its one look" : ": sealed, never opened"))}</rect>`);
      if (lookY) o.push(`<rect x="${x}" y="${lookY}" width="${TIER_W}" height="${bottom - lookY}" fill="${INK}">${T(t.label + ": looked at once, then spent")}</rect>`,
        `<circle cx="${x + TIER_W / 2}" cy="${lookY}" r="5" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`);
    }
    o.push(`<text transform="translate(${x + 2.5},${top + 6}) rotate(90)" font-size="8.5" font-family="JetBrains Mono,monospace" fill="${t.open ? "#4a4238" : "#4a4238"}" paint-order="stroke" stroke="${t.open ? "#dcd5ca" : "#f4efe6"}" stroke-width="3">${esc(t.label + (t.open ? " · open" : " · sealed"))}</text>`);
  });

  // comb rail
  o.push(`<line x1="${COMB}" x2="${COMB}" y1="${top + 4}" y2="${bottom - 4}" stroke="#c9bfb0" stroke-width="1"/>`);

  // arms (under the spine)
  arms.forEach(a => {
    const { x, y0, yE, color } = a, dash = a.style === "dashed" ? ` stroke-dasharray="5 4"` : "";
    let d = `M${SPX},${y0} C${x},${y0} ${x},${y0} ${x},${y0 + 34} L${x},`;
    if (a.end === "merge") d += `${yE - 34} C${x},${yE} ${x},${yE} ${SPX},${yE}`;
    else d += `${a.end === "open" ? yE - 4 : yE}`;
    o.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="2"${dash}${a.end === "open" ? ` marker-end="url(#arrA)"` : ""}>${T(a.label + (a.note ? " — " + a.note : ""))}</path>`);
    o.push(`<text transform="translate(${x + 5},${y0 + 40}) rotate(90)" font-size="10" font-weight="600" fill="${color}">${esc(a.label)}</text>`);
    if (a.end === "kill") {
      o.push(`<g stroke="${RED}" stroke-width="2.6" stroke-linecap="round"><path d="M${x - 5},${yE - 5} L${x + 5},${yE + 5} M${x + 5},${yE - 5} L${x - 5},${yE + 5}"/>${T(a.note || "killed")}</g>`);
      if (a.note) o.push(`<text transform="translate(${x - 3},${yE + 11}) rotate(90)" font-size="9.5" fill="${RED}">${esc(a.note)}</text>`);
    }
    Object.entries(a.tests || {}).forEach(([id, s]) => {
      if (!(id in idx)) return;
      const r = s.replace(/[^+-]/g, ""), cy0 = Y[idx[id]] - (r.length - 1) * 4;
      [...r].forEach((c, j) => o.push(`<circle cx="${x}" cy="${cy0 + j * 8}" r="3.3" fill="${c === "+" ? INK : "#fff"}" stroke="${c === "+" ? "#fff" : RED}" stroke-width="${c === "+" ? .8 : 1.4}">${T(`${a.label}: pre-registered test ${j + 1} ${c === "+" ? "passed" : "failed"}`)}</circle>`));
    });
  });

  // spine
  const sy0 = Y[0] - halfH(ev[0]) - 6, sy1 = openEnd ? bottom - 4 : Y[ev.length - 1];
  o.push(`<line x1="${SPX}" x2="${SPX}" y1="${sy0}" y2="${sy1}" stroke="${INK}" stroke-width="2.4"${openEnd ? ` marker-end="url(#arrS)"` : ""}/>`);

  // comb items + events
  ev.forEach((e, i) => {
    const cy = Y[i];
    // comb
    const tot = comb[i].reduce((t, c) => t + c.lines.length * 12 + 5, -5);
    let ly = cy - tot / 2 + 9;
    comb[i].forEach(c => {
      const col = { fail: RED, narrow: ORANGE, deviation: "#7a7268", gap: INK }[c.mark] || "#7a7268";
      const mk = c.mark === "deviation" ? `<circle cx="${COMB}" cy="${ly - 3.5}" r="4" fill="#fff" stroke="${col}" stroke-width="1.5"/>`
        : c.mark === "gap" ? `<text x="${COMB}" y="${ly + 1}" text-anchor="middle" font-size="13" font-weight="800" fill="${col}">!</text>`
        : `<path d="M${COMB - 4},${ly - 7.5} L${COMB + 4},${ly + .5} M${COMB + 4},${ly - 7.5} L${COMB - 4},${ly + .5}" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`;
      const what = { fail: "failed on data", narrow: "claim withdrawn or narrowed", deviation: "deviation / wording change", gap: "provenance gap, disclosed" }[c.mark] || "";
      o.push(`<g>${T(what + ": " + c.text)}${mk}${c.lines.map((l, j) => `<text x="${COMB - 10}" y="${ly + j * 12}" text-anchor="end" font-size="10" fill="${col}">${esc(l)}</text>`).join("")}</g>`);
      ly += c.lines.length * 12 + 5;
    });
    // date
    if (e.date) o.push(`<text x="${SPX - halfW(e) - 7}" y="${cy + 3}" text-anchor="end" font-size="8.5" font-family="JetBrains Mono,monospace" fill="#8a7f70">${esc(e.date)}</text>`);
    // glyph
    const hw = halfW(e), hh = halfH(e), lab = esc(e.label || ""), sub = e.sub ? esc(e.sub) : "";
    const twoLine = (fill, sf) => sub
      ? `<text x="${SPX}" y="${cy - 1}" text-anchor="middle" font-size="11" font-weight="700" fill="${fill}">${lab}</text><text x="${SPX}" y="${cy + 10}" text-anchor="middle" font-size="8.5" fill="${sf}">${sub}</text>`
      : `<text x="${SPX}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${fill}">${lab}</text>`;
    if (e.type === "audit") {
      const [col, word] = VERDICT[e.verdict] || VERDICT.go, st = parseSteers(e.steers);
      const nb = st.filter(s => s.block).length;
      o.push(`<g>${T(`Audit ${e.label || ""}: ${word}${st.length ? ` · ${st.length} requests (${nb} blocking)` : ""}${e.note ? " — " + e.note : ""}`)}
        <circle cx="${SPX}" cy="${cy}" r="${hw}" fill="${col}" ${e.verdict === "conditional" ? `stroke="#d55e00" stroke-width="3.2"` : `stroke="#fff" stroke-width="1.5"`}/>
        <text x="${SPX}" y="${cy + 4}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">${lab}</text></g>`);
      st.forEach((s, j) => {
        const sx = SPX + hw + 8 + (j % 4) * 9, sy = cy - Math.ceil(st.length / 4) * 4.5 + Math.floor(j / 4) * 9, c = STEER_COL[s.k];
        o.push(`<g>${T(`${s.block ? "blocking" : "wording"} request · ${STEER_NAME[s.k]}${s.waived === "*" ? " · waived" : s.waived === "~" ? " · partly waived" : ""}`)}
          <rect x="${sx}" y="${sy}" width="7" height="7" fill="${s.block ? c : "#fff"}" stroke="${c}" stroke-width="1.3"/>
          ${s.waived ? `<circle cx="${sx + 3.5}" cy="${sy + 3.5}" r="${s.waived === "*" ? 1.8 : 1.4}" fill="${s.waived === "*" ? INK : "none"}" stroke="${INK}" stroke-width=".8"/>` : ""}</g>`);
      });
    } else if (e.type === "version" || e.type === "checkpoint") {
      const post = e.flag === "post", fill = e.type === "checkpoint" ? "#fff" : post ? "#fbdcc8" : "#fdf3dc";
      const stroke = post ? "#d55e00" : e.type === "checkpoint" ? INK : "#c08a1a";
      o.push(`<g>${T((e.label || "") + (e.sub ? " · " + e.sub : "") + (post ? " — changed after a sealed look" : "") + (e.note ? " — " + e.note : ""))}<rect x="${SPX - hw}" y="${cy - hh}" width="${2 * hw}" height="${2 * hh}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>${twoLine(INK, "#6b6155")}</g>`);
    } else if (e.type === "run") {
      o.push(`<g>${T((e.label || "") + (e.sub ? " · " + e.sub : "") + " — sealed data looked at once" + (e.note ? " — " + e.note : ""))}<rect x="${SPX - hw}" y="${cy - hh}" width="${2 * hw}" height="${2 * hh}" rx="5" fill="${INK}"/>${twoLine("#fff", "#d8cfc2")}</g>`);
    } else if (e.type === "lock") {
      o.push(`<g>${T("frozen (SHA256)" + (e.label ? ": " + e.label : "") + (e.note ? " — " + e.note : ""))}
        <path d="M${SPX - 3.6},${cy - 2} v-3 a3.6,3.6 0 0 1 7.2,0 v3" fill="none" stroke="${GOLD}" stroke-width="1.8"/>
        <rect x="${SPX - 6}" y="${cy - 2}" width="12" height="9" rx="1.5" fill="${GOLD}"/>
        ${e.label ? `<text x="${SPX + 12}" y="${cy + 5}" font-size="9" font-family="JetBrains Mono,monospace" fill="#9a6d00">${lab}</text>` : ""}</g>`);
    } else if (e.type === "end") {
      const s = OUTCOME[e.outcome] || OUTCOME.promoted;
      o.push(`<g>${T((e.outcome || "") + (e.label ? ": " + e.label : "") + (e.note ? " — " + e.note : ""))}<rect x="${SPX - hw}" y="${cy - hh}" width="${2 * hw}" height="${2 * hh}" rx="6" fill="${s.fill}" stroke="${s.stroke}" stroke-width="1.8"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}/>${twoLine(s.text, s.text)}</g>`);
    } else {
      o.push(`<g>${T(e.label || "")}<rect x="${SPX - hw}" y="${cy - hh}" width="${2 * hw}" height="${2 * hh}" rx="5" fill="#fff" stroke="${INK}"/>${twoLine(INK, "#6b6155")}</g>`);
    }
  });

  const [legend, LH] = timelineLegend(p, ev, arms, W);
  return `<svg class="rich" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + LH}" width="${W}" font-family="Inter,system-ui,sans-serif" role="img" aria-label="Process timeline">
    <defs>
      <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#f4efe6"/><line x1="0" y1="0" x2="0" y2="5" stroke="#a89e90" stroke-width="1.4"/></pattern>
      <marker id="arrS" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="${INK}"/></marker>
      <marker id="arrA" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="#6b6155"/></marker>
    </defs>${legend}<g transform="translate(0,${LH})">${o.join("")}</g></svg>`;
}

/* Compact legend: only the marks this timeline actually uses, grouped, flowed into rows. */
function timelineLegend(p, ev, arms, W) {
  const steers = ev.flatMap(e => parseSteers(e.steers));
  const tiers = p.tiers || [], comb = p.comb || [];
  const has = f => ev.some(f);
  const sq = (c, fill) => (x, y) => `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${fill ? c : "#fff"}" stroke="${c}" stroke-width="1.3"/>`;
  const box = (fill, stroke) => (x, y) => `<rect x="${x - 8}" y="${y - 5}" width="16" height="10" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>`;
  const circ = (fill, ring) => (x, y) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${fill}" ${ring ? `stroke="#d55e00" stroke-width="2.2"` : ""}/>`;
  const xmark = c => (x, y) => `<path d="M${x - 4},${y - 4} L${x + 4},${y + 4} M${x + 4},${y - 4} L${x - 4},${y + 4}" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`;
  const line = dash => (x, y) => `<line x1="${x - 9}" x2="${x + 9}" y1="${y}" y2="${y}" stroke="#6b6155" stroke-width="2"${dash ? ` stroke-dasharray="4 3"` : ""}/>`;
  const dot = pass => (x, y) => `<circle cx="${x}" cy="${y}" r="3.3" fill="${pass ? INK : "#fff"}" stroke="${pass ? INK : RED}" stroke-width="1.3"/>`;
  const groups = [
    ["Data", [
      tiers.some(t => t.open) && [(x, y) => `<rect x="${x - 4}" y="${y - 6}" width="8" height="12" fill="#dcd5ca"/>`, "open"],
      tiers.some(t => !t.open) && [(x, y) => `<rect x="${x - 4}" y="${y - 6}" width="8" height="12" fill="url(#hatch)" stroke="#b9b0a3" stroke-width=".6"/>`, "sealed"],
      tiers.some(t => t.look) && [(x, y) => `<rect x="${x - 4}" y="${y}" width="8" height="6" fill="${INK}"/><circle cx="${x}" cy="${y}" r="3.5" fill="#fff" stroke="${INK}"/>`, "looked at once, then spent"],
    ]],
    ["Spine", [
      has(e => e.type === "version" && e.flag !== "post") && [box("#fdf3dc", "#c08a1a"), "version"],
      has(e => e.type === "version" && e.flag === "post") && [box("#fbdcc8", "#d55e00"), "changed after a sealed look"],
      has(e => e.type === "checkpoint") && [box("#fff", INK), "checkpoint"],
      has(e => e.type === "run") && [box(INK, INK), "sealed-data run"],
      has(e => e.type === "lock") && [(x, y) => `<path d="M${x - 3},${y - 1} v-2.5 a3,3 0 0 1 6,0 v2.5" fill="none" stroke="${GOLD}" stroke-width="1.6"/><rect x="${x - 5}" y="${y - 1}" width="10" height="7" rx="1.3" fill="${GOLD}"/>`, "frozen (SHA256)"],
      has(e => e.verdict === "nogo") && [circ("#d55e00"), "audit: NO-GO"],
      has(e => e.verdict === "go" || e.verdict === "pass") && [circ(INK), "audit: GO / pass"],
      has(e => e.verdict === "conditional") && [circ(INK, true), "audit: conditional GO"],
    ]],
    ["Audit requests", [
      ...Object.keys(STEER_COL).filter(k => steers.some(s => s.k === k)).map(k => [sq(STEER_COL[k], true), STEER_NAME[k]]),
      steers.length && [sq("#6b6155", true), "filled = blocking"],
      steers.some(s => !s.block) && [sq("#6b6155", false), "outline = wording-only (non-blocking)"],
      steers.some(s => s.waived === "*") && [(x, y) => sq("#6b6155", false)(x, y) + `<circle cx="${x}" cy="${y}" r="1.8" fill="${INK}"/>`, "waived"],
      steers.some(s => s.waived === "~") && [(x, y) => sq("#6b6155", false)(x, y) + `<circle cx="${x}" cy="${y}" r="1.4" fill="none" stroke="${INK}" stroke-width=".8"/>`, "partly waived"],
    ]],
    ["Arms", [
      arms.some(a => a.style !== "dashed") && [line(false), "line of investigation"],
      arms.some(a => a.style === "dashed") && [line(true), "exploratory"],
      arms.some(a => a.end === "kill") && [xmark(RED), "killed / retired"],
      arms.some(a => Object.values(a.tests || {}).some(t => t.includes("+"))) && [dot(true), "pre-registered test passed"],
      arms.some(a => Object.values(a.tests || {}).some(t => t.includes("-"))) && [dot(false), "test failed"],
    ]],
    ["Closed claims", [
      comb.some(c => c.mark === "fail") && [xmark(RED), "failed on data"],
      comb.some(c => c.mark === "narrow") && [xmark(ORANGE), "withdrawn or narrowed"],
      comb.some(c => c.mark === "deviation") && [(x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#7a7268" stroke-width="1.5"/>`, "deviation / wording change"],
      comb.some(c => c.mark === "gap") && [(x, y) => `<text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="${INK}">!</text>`, "provenance gap (disclosed)"],
    ]],
  ].map(([t, items]) => [t, items.filter(Boolean)]).filter(([, items]) => items.length);

  const X0 = 14, X1 = W - 14, ROW = 17, GL = 116, out = [], frames = [];
  let y = 24;
  for (const [title, items] of groups) {
    const gy0 = y;
    out.push(`<text x="${X0 + 14}" y="${y + 3.5}" font-size="9" font-weight="700" letter-spacing=".08em" fill="#6b6155">${esc(title.toUpperCase())}</text>`);
    let x = X0 + GL;
    for (const [glyph, label] of items) {
      const w = 22 + tw(label, 5.1) + 14;
      if (x + w > X1 && x > X0 + GL) { x = X0 + GL; y += ROW; }
      out.push(glyph(x + 8, y), `<text x="${x + 20}" y="${y + 3.5}" font-size="9.5" fill="${INK}">${esc(label)}</text>`);
      x += w;
    }
    frames.push(`<rect x="${X0 + 6}" y="${gy0 - 10}" width="${X1 - X0 - 12}" height="${y - gy0 + 20}" rx="4" fill="none" stroke="#ddd5c8" stroke-width="1"/>`);
    y += ROW + 9;
  }
  const LH = y + 2;
  return [`<rect x="${X0}" y="6" width="${X1 - X0}" height="${LH - 14}" rx="6" fill="#fffdf8" stroke="#d6ccbc"/>${frames.join("")}${out.join("")}`, LH];
}

function drawProc(det) {
  const c = CARDS.find(x => x.slug === det.dataset.slug), fig = det.querySelector(".proc-fig");
  if (!c || !det.open) return;
  const p = c.process;
  if (p.svg) { if (!fig.innerHTML) fig.innerHTML = `<img src="cards/${esc(c.slug)}/${esc(p.svg)}" alt="Process timeline" style="width:100%;height:auto">`; return; }
  if (p.events) {
    if (!fig.innerHTML) {
      fig.innerHTML = renderTimeline(p) + `<a class="proc-full" href="#">open full size ↗</a>`;
      fig.querySelector(".proc-full").onclick = ev => {
        ev.preventDefault();
        const url = URL.createObjectURL(new Blob([fig.querySelector("svg").outerHTML], { type: "image/svg+xml" }));
        window.open(url, "_blank");
      };
    }
    return;
  }
  const w = fig.clientWidth - 28;
  if (fig.dataset.w && Math.abs(fig.dataset.w - w) < 4) return;
  fig.dataset.w = w;
  fig.innerHTML = renderProcess(p, w);
}

/* ---------- feed + tabs ---------- */
function show(track, dir) {
  current = track;
  document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-selected", t.dataset.track === track));
  const feed = document.getElementById("feed");
  const list = CARDS.filter(c => c.status === track);
  feed.innerHTML = list.length
    ? list.map(c => `<article class="card ${c.status}" id="${esc(c.slug)}">${RENDER[c.status](c)}</article>`).join("")
    : `<p class="empty">${EMPTY[track]}</p>`;
  feed.querySelectorAll("details.proc").forEach(d => { d.addEventListener("toggle", () => drawProc(d)); drawProc(d); });
  feed.classList.remove("slide-l", "slide-r");
  if (dir) { void feed.offsetWidth; feed.classList.add(dir > 0 ? "slide-l" : "slide-r"); }
  if (location.hash.slice(1) !== HASH[track]) history.replaceState(null, "", "#" + HASH[track]);
}
function step(d) {
  const i = TRACKS.indexOf(current) + d;
  if (i < 0 || i >= TRACKS.length) return;
  show(TRACKS[i], d);
  const tabs = document.querySelector(".tabs");
  if (tabs.getBoundingClientRect().top <= 1) tabs.scrollIntoView({ block: "start" });
}

function wire() {
  document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
    const d = TRACKS.indexOf(t.dataset.track) - TRACKS.indexOf(current);
    if (d) show(t.dataset.track, Math.sign(d));
  }));
  document.addEventListener("keydown", e => {
    if (e.target.closest("input,textarea") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });
  // swipe anywhere in main, except inside horizontally scrollable diagrams
  let sx = 0, sy = 0, t0 = 0, ok = false;
  const main = document.querySelector("main");
  main.addEventListener("touchstart", e => {
    ok = e.touches.length === 1 && !e.target.closest(".proc-fig");
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now();
  }, { passive: true });
  main.addEventListener("touchend", e => {
    if (!ok) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy) && Date.now() - t0 < 700) step(dx < 0 ? 1 : -1);
  }, { passive: true });
  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => document.querySelectorAll("details.proc[open]").forEach(drawProc), 150); });
  addEventListener("hashchange", () => { const t = fromHash(); if (t && t !== current) show(t); });
}
const fromHash = () => TRACKS.find(t => HASH[t] === location.hash.slice(1));

function sidebar(built) {
  const live = LINKS.filter(l => l.url);
  const ul = document.getElementById("links");
  if (!live.length) ul.closest("nav").remove();
  else ul.innerHTML = live.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener"><svg viewBox="0 0 16 16">${l.icon}</svg>${esc(l.name)}</a></li>`).join("");
  if (built) document.getElementById("built").textContent = "updated " + fmtDate(built);
}

fetch("feed.json", { cache: "no-cache" })
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(data => {
    CARDS = data.cards || [];
    TRACKS.forEach(t => document.querySelector(`[data-n="${t}"]`).textContent = CARDS.filter(c => c.status === t).length);
    sidebar(data.built);
    wire();
    const first = fromHash() || (CARDS.some(c => c.status === "success") ? "success" : "ongoing");
    show(first);
    // deep link to a card: #ongoing/weft-phase style not needed; ?card=slug scrolls to it
    const want = new URLSearchParams(location.search).get("card");
    const hit = want && CARDS.find(c => c.slug === want);
    if (hit) { show(hit.status); document.getElementById(hit.slug)?.scrollIntoView({ behavior: "smooth" }); }
  })
  .catch(err => {
    document.getElementById("feed").innerHTML = `<p class="empty">Couldn't load feed.json (${esc(err.message)}). Serve the folder over http: <code>python3 -m http.server</code></p>`;
  });
