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
  success: "No successes yet: nothing has reached a preprint. See Ongoing for what's close.",
  ongoing: "Nothing climbing right now.",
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
    <div class="l"><time datetime="${esc(c.date)}">${esc(label)} · ${fmtDate(c.date)}</time></div>
  </div>`;
}
const tags = c => `<div class="tags">${(c.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join("")}</div>`;
const proc = (c, open) => `<details class="proc"${open ? " open" : ""} data-slug="${esc(c.slug)}"><summary>Process</summary><div class="proc-fig"></div></details>`;

function successCard(c) {
  const hero = `<div class="hero">${c.headline.map(im => `<figure>
      <a href="${esc(im.src)}" target="_blank" rel="noopener"><img src="${esc(im.src)}" alt="${esc(im.alt || "")}" loading="lazy"></a>
      ${im.caption ? `<figcaption>${esc(im.caption)}</figcaption>` : ""}</figure>`).join("")}</div>`;
  const href = c.doi ? `https://doi.org/${c.doi}` : c.preprint_url;
  return `${meta(c)}<div class="card-head"><h2>${esc(c.title)}</h2></div>${hero}<div class="card-body">
    ${sec("What we did", c.did)}
    <div class="pair">${sec("Impact", c.impact)}${sec("Big picture", c.big_picture)}</div>
    <div class="card-foot">${tags(c)}<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">${docIcon}Read the preprint</a></div>
  </div>${proc(c, false)}`;
}
function ongoingCard(c) {
  return `${meta(c)}<div class="stage"><b>Current stage</b><span>${esc(c.stage)}</span></div><div class="card-body">
    <h2>${esc(c.title)}</h2>
    ${sec("What we're trying", c.trying)}
    <div class="pair">${sec("Impact if it works", c.impact)}${sec("Big picture", c.big_picture)}</div>
    ${c.tags?.length ? `<div class="card-foot">${tags(c)}</div>` : ""}
  </div>${proc(c, true)}`;
}
function failureCard(c) {
  return `${meta(c)}<div class="card-body">
    <h2>${esc(c.title)}</h2>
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

function drawProc(det) {
  const c = CARDS.find(x => x.slug === det.dataset.slug), fig = det.querySelector(".proc-fig");
  if (!c || !det.open) return;
  const w = fig.clientWidth - 28;
  if (fig.dataset.w && Math.abs(fig.dataset.w - w) < 4) return;
  fig.dataset.w = w;
  fig.innerHTML = renderProcess(c.process, w);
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
