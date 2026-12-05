(() => {
"use strict";
/* Thread for Allomorph. The rule, diagram layout, drawing and animations are copied unchanged from the web Thread
   (NagaSelv/Limina, thread-game/thread.src.js). New here: the day's word from the shared puzzle number, hints,
   hint-based stars, and the shared header, rules popup and results card. */
const D = window.THREAD_DATA;
const GUESSES = new Set(D.guess.split(" "));
const unpack = (s, k) => { const b = atob(s); let o = ""; for (let i = 0; i < b.length; i++) o += String.fromCharCode(b.charCodeAt(i) ^ k[i % k.length]); return o.match(/.{6}/g) || []; };
const WD = unpack(D.wd, D.k), WE = unpack(D.we, D.k);
const FL = { wd: D.fwd.split("|"), we: D.fwe.split("|") };   // simulated players: 100 per word, "lo:c1,c2,…"
function fieldOf(code) { const [lo, cs] = code.split(":"), m = {}; cs.split(",").forEach((c, i) => { if (+c) m[+lo + i] = +c; }); return m; }
const $ = id => document.getElementById(id);

/* Today's word: weekdays and weekends (Sat, Sun: harder words) each run through their own list,
   counted from puzzle #1 (the launch date in shared/config.js). */
function puzzleFor() {
  const Lc = window.ALLOMORPH_CONFIG.LAUNCH, launch = new Date(Lc[0], Lc[1], Lc[2]), today = new Date();
  let wdBefore = 0, weBefore = 0;
  for (let d = new Date(launch); d < new Date(today.getFullYear(), today.getMonth(), today.getDate()); d.setDate(d.getDate() + 1))
    [0, 6].includes(d.getDay()) ? weBefore++ : wdBefore++;
  const wk = [0, 6].includes(today.getDay());
  const word = wk ? WE[weBefore % WE.length] : WD[wdBefore % WD.length];
  const field = fieldOf(wk ? FL.we[weBefore % WE.length] : FL.wd[wdBefore % WD.length]);
  return { no: LX.num, word, weekend: wk, field };
}
const P = puzzleFor();

// ---------- the rule: every guess shows the hidden word's occurrences of the guessed letters, in order ----------
function occ(word) { const c = {}; return [...word].map(ch => ch + (c[ch] = (c[ch] || 0) + 1)); }
function closure(E, N) { const R = new Set(E); let ch = true; while (ch) { ch = false; for (const a of N) for (const b of N) if (R.has(a + ">" + b)) for (const c of N) if (R.has(b + ">" + c) && !R.has(a + ">" + c)) { R.add(a + ">" + c); ch = true; } } return R; }
function reduce(C, N) { const R = new Set(); for (const k of C) { const [a, b] = k.split(">"); let imp = false; for (const c of N) if (c !== a && c !== b && C.has(a + ">" + c) && C.has(c + ">" + b)) { imp = true; break; } if (!imp) R.add(k); } return R; }
function fresh() { return { edges: new Set(), nodes: new Set(), lin: new Set(), lout: new Set(), lastNew: new Set(), lastNodes: new Set(), hist: [], solved: false }; }
function apply(S, H, w) {
  const gl = new Set(w), sub = occ(H).filter(o => gl.has(o[0])), before = closure(S.edges, S.nodes), newNodes = new Set();
  for (let i = 0; i < sub.length; i++) for (let j = i + 1; j < sub.length; j++) S.edges.add(sub[i] + ">" + sub[j]);
  for (const o of sub) { if (!S.nodes.has(o)) newNodes.add(o); S.nodes.add(o); S.lin.add(o[0]); }
  const outNow = []; for (const l of gl) if (!sub.some(o => o[0] === l) && !S.lout.has(l)) { S.lout.add(l); outNow.push(l); }
  const after = closure(S.edges, S.nodes), nf = [...after].filter(k => !before.has(k)), red = reduce(after, S.nodes);
  const arrows = nf.filter(k => red.has(k)).length || (nf.length ? 1 : 0);
  S.lastNew = new Set(nf); S.lastNodes = newNodes;
  let lab = "Wasted"; if (w === H) { lab = "Solved"; S.solved = true; } else if (arrows >= 2) lab = "Great"; else if (arrows === 1) lab = "Good"; else if (outNow.length || newNodes.size) lab = "Useful";
  const bits = [];
  if (!S.solved) {
    if (arrows) bits.push(arrows + " arrow" + (arrows > 1 ? "s" : ""));
    if (newNodes.size && !arrows) bits.push([...new Set([...newNodes].map(o => o[0]))].join(", ") + " found");
    if (!sub.length) bits.push("none of these letters are in the word"); else if (outNow.length) bits.push(outNow.join(", ") + " out");
  }
  S.hist.push({ w, lab, chain: sub.map(o => o[0]).join(" → ") });
  return { lab, bits, sub };
}
function replay(H, list) { const S = fresh(); for (const w of list) apply(S, H, w); return S; }
// ---------- state (saved per day by the shared kit) ----------
// g: guesses · h: hint letters · r: answer revealed
let SV = LX.state.get({ g: [], h: [], r: false });
if (!SV.h) SV.h = [];
let S = rebuild(), typed = "", busy = false;
const done = () => S.solved || SV.r;
function save() { LX.state.set(SV); }
function beforeSolve() { const s = replay(P.word, SV.g.slice(0, -1)); SV.h.forEach(l => hintInto(s, l)); return s; }
function rebuild() { const s = replay(P.word, SV.g); SV.h.forEach(l => hintInto(s, l)); return s; }

/* ---------- hints ----------
   A hint puts one more letter of the word on the board, in its true order with everything already there
   (as if you had guessed it). Which letter comes next follows a shuffled order fixed for the day, never the
   word's own order, so a hint never gives away a position.
   Hints stop before the last unknown letter, so finding it (and where it goes) is always yours. */
const MAX_HINTS = 3;
function unknownOcc(s) { return occ(P.word).filter(o => !s.nodes.has(o)); }
function nextHint(s) {
  if (SV.h.length >= MAX_HINTS || done()) return null;
  const unk = unknownOcc(s); if (!unk.length) return null;
  const l = hintOrder().find(c => unk.some(o => o[0] === c)), left = unk.filter(o => o[0] !== l).length;
  return left >= 1 ? l : null;
}
function hintOrder() {   // the word's distinct letters, shuffled with the puzzle number as seed
  const ls = [...new Set(P.word)]; let x = P.no * 2654435761 >>> 0;
  for (let i = ls.length - 1; i > 0; i--) { x = (x * 1664525 + 1013904223) >>> 0; const j = x % (i + 1); [ls[i], ls[j]] = [ls[j], ls[i]]; }
  return ls;
}
function hintInto(s, l) {
  const known = [...new Set([...s.nodes].map(o => o[0]))].join("");
  apply(s, P.word, known + l); s.hist.pop();
}
function useHint() {
  finishAnim(); if (busy) return;
  const l = nextHint(S); if (!l) return;
  SV.h.push(l); save();
  hintInto(S, l);
  $("msg").innerHTML = `<span class="lab">Hint <span>· ${l} is in the word</span></span>`;
  render();
}
function hintsLeft() { let n = 0; const s = rebuild(), h0 = SV.h.length; const tmp = SV.h.slice();
  for (let i = h0; i < MAX_HINTS; i++) { const l = nextHint(s); if (!l) break; SV.h.push(l); hintInto(s, l); n++; }
  SV.h = tmp; return n; }

// ---------- layout: each chain on its own rows, lone letters in a dashed row at the bottom ----------
function layout(N, E) {
  const nodes = [...N], adj = {}, radj = {}; nodes.forEach(n => { adj[n] = []; radj[n] = []; });
  for (const k of E) { const [a, b] = k.split(">"); adj[a].push(b); radj[b].push(a); }
  const rank = {}; const rk = n => rank[n] ?? (rank[n] = radj[n].length ? Math.max(...radj[n].map(rk)) + 1 : 0); nodes.forEach(rk);
  for (let pass = 0; pass < 3; pass++) for (const n of nodes) if (!radj[n].length && adj[n].length) rank[n] = Math.min(...adj[n].map(s => rank[s])) - 1;
  const seen = new Set(), groups = [], lone = [];
  for (const n of nodes) { if (seen.has(n)) continue; const g = [], st = [n]; seen.add(n); while (st.length) { const x = st.pop(); g.push(x); for (const y of [...adj[x], ...radj[x]]) if (!seen.has(y)) { seen.add(y); st.push(y); } } (g.length > 1 ? groups : lone).push(...(g.length > 1 ? [g] : g)); }
  groups.sort((a, b) => b.length - a.length);
  return { rank, groups, lone };
}
// one connected group: x = midway between earliest and latest possible column; letters every order passes through sit
// on the middle row; each separate branch gets its own track (first above, next below, then further out)
function compLayout(g, E) {
  const succ = {}, pred = {}; g.forEach(n => { succ[n] = []; pred[n] = []; });
  for (const k of E) { const [a, b] = k.split(">"); if (succ[a] && pred[b]) { succ[a].push(b); pred[b].push(a); } }
  const early = {}, ef = n => early[n] ?? (early[n] = pred[n].length ? Math.max(...pred[n].map(ef)) + 1 : 0); g.forEach(ef);
  const maxR = Math.max(...g.map(n => early[n]));
  const tail = {}, tf = n => tail[n] ?? (tail[n] = succ[n].length ? Math.max(...succ[n].map(tf)) + 1 : 0); g.forEach(tf);
  const reach = {}, rf = n => { if (reach[n]) return reach[n]; const s = new Set(); reach[n] = s; for (const m of succ[n]) { s.add(m); rf(m).forEach(z => s.add(z)); } return s; }; g.forEach(rf);
  // a letter only stretches out when its branch rejoins others later (it reaches a letter with 2+ arrows in);
  // a branch that just ends stays tight behind its letter; a starting letter sits just before its nearest follower
  const rejoins = n => [...reach[n]].some(m => pred[m].length >= 2), late = n => maxR - tail[n];
  const xr = {}; g.forEach(n => { xr[n] = !pred[n].length ? late(n) : rejoins(n) ? (early[n] + late(n)) / 2 : early[n]; });
  const cmp = (a, b) => reach[a].has(b) || reach[b].has(a);
  const spine = g.filter(n => g.every(m => m === n || cmp(n, m))), row = {}; spine.forEach(n => row[n] = 0);
  const seg = {};
  for (const n of g) { if (spine.includes(n)) continue;
    const prev = spine.filter(s => reach[s].has(n)).sort((a, b) => early[b] - early[a])[0] || "^", next = spine.filter(s => reach[n].has(s)).sort((a, b) => early[a] - early[b])[0] || "$";
    (seg[prev + "|" + next] = seg[prev + "|" + next] || []).push(n); }
  for (const k in seg) { let left = seg[k].slice(); const chains = [];
    while (left.length) { const Lset = new Set(left), memo = {};
      const bf = n => memo[n] || (memo[n] = (() => { let b = [n]; for (const m of succ[n]) if (Lset.has(m)) { const c = bf(m); if (c.length + 1 > b.length) b = [n, ...c]; } return b; })());
      let chain = []; for (const n of left.sort((a, b) => early[a] - early[b] || (a < b ? -1 : 1))) { const c = bf(n); if (c.length > chain.length) chain = c; }
      chains.push(chain); left = left.filter(n => !chain.includes(n)); }
    // an odd number of branches (3, 5…) keeps the longest on the middle row; otherwise they pair up above and below
    const mid = chains.length >= 3 && chains.length % 2 === 1;
    chains.forEach((chain, t) => { const u = mid ? t - 1 : t, r = mid && t === 0 ? 0 : (u % 2 === 0 ? -(u / 2 + 1) : (u + 1) / 2); chain.forEach(n => row[n] = r); }); }
  return { xr, row, maxR };
}
function place(W, H, N, E, B) {
  const { groups, lone } = layout(N, E), pos = {}, rowH = B + 20, blocks = [];
  for (const g of groups) { const c = compLayout(g, E), rows = g.map(n => c.row[n]); blocks.push({ g, c, minRow: Math.min(...rows), h: Math.max(...rows) - Math.min(...rows) + 1 }); }
  const loneH = lone.length ? rowH + 30 : 0, total = blocks.reduce((s, b) => s + b.h * rowH, 0) + Math.max(0, blocks.length - 1) * 16 + loneH;
  let y = Math.max(8, (H - total) / 2);
  for (const b of blocks) { const m = b.c.maxR, step = m ? Math.min(Math.max(B + 46, B * 1.6), (W - B - 24) / m) : 0;
    for (const n of b.g) pos[n] = [W / 2 + (b.c.xr[n] - m / 2) * step, y + (b.c.row[n] - b.minRow) * rowH + rowH / 2];
    y += b.h * rowH + 16; }
  let lineY = null; if (lone.length) { lineY = y + 4; const step = B + 14; lone.forEach((n, i) => pos[n] = [W / 2 + (i - (lone.length - 1) / 2) * step, lineY + 26 + rowH / 2 - 6]); }
  return { pos, lone: new Set(lone), lineY, total };
}

// ---------- drawing the board ----------
let POS = {}, SHOWFULL = false;
function boxSVG([x, y], l, kind, B, dashed, glow) {
  const g = kind === "grn", grey = kind === "grey";
  const fill = g ? "var(--grn)" : "var(--pan)", tc = g ? "#fff" : grey ? "var(--mut)" : "var(--ink)", bd = g ? "var(--grn)" : grey ? "var(--out)" : "var(--ink)";
  return `<g${glow ? ' class="pulse"' : ""}><rect x="${x - B / 2}" y="${y - B / 2}" width="${B}" height="${B}" rx="10" fill="${fill}" stroke="${bd}" stroke-width="2.5"${dashed ? ' stroke-dasharray="6 4"' : ""}/>${l ? `<text x="${x}" y="${y + 8}" text-anchor="middle" font-family="Fraunces" font-weight="700" font-size="24" fill="${tc}">${l}</text>` : ""}</g>`;
}
function edgeSVG([x1, y1], [x2, y2], c, B, glow) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, t = Math.min(Math.abs(B / 2 / (ux || 1e-9)), Math.abs(B / 2 / (uy || 1e-9)));
  return `<line${glow ? ' class="pulse"' : ""} x1="${x1 + ux * (t + 4)}" y1="${y1 + uy * (t + 4)}" x2="${x2 - ux * (t + 4)}" y2="${y2 - uy * (t + 4)}" stroke="var(--${c})" stroke-width="2" stroke-linecap="round" marker-end="url(#m${c})"/>`;
}
function draw(again) {
  const fig = $("fig"), W = fig.clientWidth || 360, B = 44; let H = fig.clientHeight || 220;
  let out = `<defs>${["ink", "grn", "mut"].map(c => `<marker id="m${c}" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto"><path d="M0,1 L9,5 L0,9z" fill="var(--${c})"/></marker>`).join("")}</defs>`;
  const pos = {};
  const fin = done() && !SHOWFULL;
  const V = fin ? (S.solved ? beforeSolve() : S) : S;
  if (fin) { fig.style.minHeight = ""; }
  if (fin && !V.nodes.size) {
    H = 70; fig.style.height = H + "px";
    out += `<text x="${W / 2}" y="${H / 2 + 5}" text-anchor="middle" font-size="15" fill="var(--mut)" font-family="Instrument Sans">Straight in, no clues needed</text>`;
  } else if (!V.nodes.size) {
    out += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="15" fill="var(--mut)" font-family="Instrument Sans">Letters you find will appear here</text>`;
  } else {
    const C = closure(V.edges, V.nodes), E = reduce(C, V.nodes);
    if (fin) { const L0 = place(W, 2000, V.nodes, E, B); H = Math.round(L0.total + 24); fig.style.height = H + "px"; }
    else fig.style.height = "";
    const L = place(W, H, V.nodes, E, B);
    if (!fin && L.total + 20 > H && !again) { fig.style.minHeight = (L.total + 30) + "px"; return draw(true); }
    Object.assign(pos, L.pos);
    for (const k of E) { const [a, b] = k.split(">"); out += edgeSVG(pos[a], pos[b], "ink", B, !fin && V.lastNew.has(k)); }
    for (const n of V.nodes) out += boxSVG(pos[n], n[0], "ink", B, L.lone.has(n), !fin && V.lastNodes.has(n));
    if (L.lineY !== null) out += `<line x1="16" y1="${L.lineY}" x2="${W - 16}" y2="${L.lineY}" stroke="var(--well)" stroke-width="1.5"/><text x="18" y="${L.lineY + 17}" font-family="Instrument Sans" font-size="11" font-weight="700" letter-spacing="1" fill="var(--mut)">IN THE WORD · ORDER UNKNOWN</text>`;
  }
  POS = pos; $("svgw").innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-label="${ariaBoard()}">${out}</svg>`;
}
function ariaBoard() { const C = closure(S.edges, S.nodes), E = reduce(C, S.nodes); return [...E].map(k => k.split(">").map(x => x[0]).join(" before ")).join("; ") || "No letters found yet"; }

// ---------- the guess animation ----------
let ANIM = null;
function finishAnim() { if (!ANIM) return; SHOWFULL = false; const a = ANIM; ANIM = null; a.timers.forEach(clearTimeout); a.layer.remove(); $("svgw").style.opacity = 1; $("slots").style.visibility = ""; if (!a.drawn) draw(); a.cb(); }
function confetti(cx, cy) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const box = document.createElement("div"); box.className = "cfbox"; document.body.appendChild(box);
  const cols = ["#1f8f55", "#ee7419", "#8a3fc4", "#ffb547", "#22a160"];
  for (let i = 0; i < 42; i++) { const s = document.createElement("i"), a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 170; s.style.cssText = `left:${cx}px;top:${cy}px;background:${cols[i % 5]};--dx:${Math.cos(a) * v}px;--dy:${Math.sin(a) * v - 120}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 80}ms`; box.appendChild(s); }
  setTimeout(() => box.remove(), 1700);
}
function animate(w, shown, cb) {
  finishAnim(); const fig = $("fig");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { draw(); cb(); return; }
  const W = fig.clientWidth, Hh = fig.clientHeight, T = 40, G = 46, y0 = Hh - 32, n = w.length, x = (i, m) => W / 2 + (i - (m - 1) / 2) * G - T / 2;
  const layer = document.createElement("div"); layer.className = "anim"; fig.appendChild(layer); $("svgw").style.opacity = .25;
  const mk = (c, tx, ty, o) => { const e = document.createElement("span"); e.className = "at"; e.textContent = c; e.style.transform = `translate(${tx}px,${ty}px)`; e.style.opacity = o; layer.appendChild(e); return e; };
  const tiles = [...w].map((c, i) => ({ c, i, el: mk(c, x(i, n), y0 - T / 2 + 26, 0), used: false }));
  const chain = shown.map(o => { const t = tiles.find(t => t.c === o[0] && !t.used); if (t) { t.used = true; return { o, el: t.el, from: null }; } return { o, el: null, from: tiles.find(t => t.c === o[0]) }; });
  const timers = [], at = (ms, f) => timers.push(setTimeout(f, ms)); ANIM = { timers, layer, cb, drawn: false };
  const showBoard = () => { draw(); ANIM.drawn = true; const s = $("svgw"); s.style.transition = "none"; s.style.opacity = 0; void s.offsetWidth; s.style.transition = ""; s.style.opacity = 1; };
  at(30, () => tiles.forEach(t => { t.el.style.opacity = 1; t.el.style.transform = `translate(${x(t.i, n)}px,${y0 - T / 2}px)`; }));
  if (S.solved) {
    SHOWFULL = true;
    at(700, () => { showBoard(); tiles.forEach(t => { const p = POS[t.c + w.slice(0, t.i).split(t.c).length]; if (p) t.el.style.transform = `translate(${p[0] - T / 2}px,${p[1] - T / 2}px)`; }); });
    at(1300, () => tiles.forEach(t => t.el.style.opacity = 0));
    const g0 = 1700;
    at(g0, () => tiles.forEach(t => { t.el.style.transition = "none"; t.el.style.opacity = 1; void t.el.offsetWidth; t.el.style.transition = ""; }));
    tiles.forEach((t, i) => at(g0 + 40 + i * 90, () => t.el.classList.add("ok", "pop")));
    const gEnd = g0 + 40 + n * 90 + 120;
    at(gEnd, () => { const r = fig.getBoundingClientRect(), p = POS[occ(w)[Math.floor(n / 2)]]; confetti(r.left + (p ? p[0] : r.width / 2), r.top + (p ? p[1] : y0)); $("svgw").style.opacity = .25; });
    at(gEnd + 300, () => { const fr = fig.getBoundingClientRect(), spans = [...$("slots").children];
      tiles.forEach((t, i) => { const s = spans[i]; if (!s) return; const r = s.getBoundingClientRect(); t.el.style.transformOrigin = "0 0"; t.el.style.transform = `translate(${r.left - fr.left}px,${r.top - fr.top}px) scale(${r.width / T},${r.height / T})`; }); });
    at(gEnd + 900, () => { SHOWFULL = false; $("slots").style.visibility = ""; ANIM.drawn = false; finishAnim(); }); return;
  }
  if (!shown.length) {
    at(520, () => { tiles.forEach(t => t.el.classList.add("out")); const c = document.createElement("span"); c.className = "acap"; c.textContent = "None of these letters"; c.style.top = (y0 - T / 2 - 30) + "px"; layer.appendChild(c); requestAnimationFrame(() => c.style.opacity = 1); });
    at(1150, () => { tiles.forEach(t => t.el.style.opacity = 0); layer.querySelectorAll(".acap").forEach(c => c.style.opacity = 0); });
    at(1550, finishAnim); return;
  }
  at(520, () => tiles.forEach(t => { if (!t.used) t.el.classList.add("out"); }));
  at(900, () => tiles.forEach(t => { if (!t.used) { t.el.style.opacity = 0; t.el.style.transform = `translate(${x(t.i, n)}px,${y0 - T / 2 + 30}px)`; } }));
  at(1150, () => chain.forEach(c => { if (!c.el) c.el = mk(c.o[0], x(c.from.i, n), y0 - T / 2, 1); }));
  at(1180, () => chain.forEach((c, i) => { c.el.style.transform = `translate(${x(i, chain.length)}px,${y0 - T / 2}px)`; }));
  at(1850, () => { showBoard(); chain.forEach(c => { const p = POS[c.o]; if (p) c.el.style.transform = `translate(${p[0] - T / 2}px,${p[1] - T / 2}px)`; c.el.style.opacity = 0; }); });
  at(2350, finishAnim);
}
function fieldTotals(F) { const sim = Object.values(F).reduce((a, b) => a + b, 0); return { sim, people: 0, total: sim }; }
function beatPct(n, F) { const t = fieldTotals(F).total; let more = 0; for (const g in F) { if (+g > n) more += F[g]; else if (+g === n) more += F[g] / 2; } return t ? Math.round(100 * more / t) : 0; }   // ties count half
function typicalRange(F) { const t = fieldTotals(F).total, gs = Object.keys(F).map(Number).sort((a, b) => a - b); let c = 0, lo = null, hi = null;
  for (const g of gs) { c += F[g]; if (lo === null && c >= t * 0.2) lo = g; if (hi === null && c >= t * 0.8) hi = g; } return lo === hi ? String(lo) : `${lo}–${hi}`; }
function resultLine(n, F, you) { const b = beatPct(n, F); return b >= 30 ? `Solved in ${n} · ${you ? "you " : ""}beat ${b}% of ${fieldWord(F)}` : `Solved in ${n} · most of ${fieldWord(F)} took ${typicalRange(F)}`; }
function headline(b) { return b >= 90 ? "Top 10%!" : b >= 60 ? "Better than most!" : b >= 30 ? "Nicely done" : "Solved!"; }
function fieldWord(F) { const t = fieldTotals(F); return t.people * 2 > t.total ? "today's players" : "today's benchmark"; }

// ---------- page ----------
const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
function metaLine() {
  $("mNum").textContent = `#${P.no} · ${new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`;
  $("mTag").textContent = P.weekend ? "Weekend" : "";
  $("mTag").hidden = !P.weekend;
  $("mState").textContent = done() ? (S.solved ? "Solved" : "Revealed") : `Guess ${SV.g.length + 1}`;
}
function renderInput() {
  const sl = $("slots"); sl.className = "slots" + (done() ? (S.solved ? " won" : " rev") : "");
  sl.innerHTML = done() ? [...P.word].map(c => `<span>${c}</span>`).join("") : [0, 1, 2, 3, 4, 5].map(i => `<span class="${typed[i] ? "f" : ""}">${typed[i] || ""}</span>`).join("");
  sl.setAttribute("aria-label", done() ? "The word: " + P.word : "Your guess");
}
function renderHint() {
  const left = done() ? 0 : hintsLeft();
  $("hint").hidden = done();
  $("hint").disabled = left <= 0;
  $("hint").textContent = left <= 0 ? (SV.h.length ? "💡 No more hints: the last letter is yours" : "💡 No hints left: the last letter is yours") : `💡 Hint: place a letter (${left} left)`;
  $("starsnow").hidden = done();
  $("starsnow").innerHTML = `Solve now for <b>${LX.starRow(LX.starsFor(SV.h.length)).replace(/<i>★<\/i>/g, "☆")}</b>${left > 0 ? (SV.h.length === 0 ? " · a hint costs a star" : SV.h.length === 1 ? " · one more hint costs a star" : "") : ""}`;
}
function render(board = true) {
  metaLine(); renderInput(); renderHint();
  $("kb").innerHTML = ROWS.map((r, i) => `<div class="kr">${i === 2 ? '<button class="wide" data-k="ENTER" aria-label="Guess">Enter</button>' : ""}${[...r].map(c => `<button data-k="${c}" class="${S.lin.has(c) ? "in" : S.lout.has(c) ? "out" : ""}" aria-label="${c}${S.lin.has(c) ? ", in the word" : S.lout.has(c) ? ", not in the word" : ""}">${c}</button>`).join("")}${i === 2 ? '<button class="wide" data-k="DEL" aria-label="Delete">⌫</button>' : ""}</div>`).join("");
  $("kb").classList.toggle("inert", done());
  $("histBtn").hidden = !SV.g.length; $("histBtn").textContent = `Your guesses (${SV.g.length})`;
  $("list").innerHTML = S.hist.map(h => `<div><b>${h.w}</b><em>${h.chain || "—"}</em><span>${h.lab}</span></div>`).join("");
  if (board) $("bt").textContent = done() ? (S.solved ? "Your thread before the solve" : "Your thread") : "Order so far";
  if (board) document.querySelector(".board").classList.toggle("done", done());
  $("go").hidden = done();
  if (board) draw();
}
function bad(t) { $("msg").innerHTML = `<span class="note">${t}</span>`; LX.shake($("slots")); }
function guess() {
  if (done() || busy) return; const w = typed;
  if (w.length < 6) return bad("Six letters, please.");
  if (!GUESSES.has(w) && w !== P.word) return bad("Not in the word list.");
  if (SV.g.includes(w)) return bad("You've tried that one.");
  const res = apply(S, P.word, w); SV.g.push(w); save(); typed = "";
  const cls = res.lab === "Wasted" ? " w" : "";
  $("msg").innerHTML = `<span class="lab${cls}">${res.lab}${res.bits.length ? ` <span>· ${res.bits.join(" · ")}</span>` : ""}</span>`;
  render(false); busy = !!S.solved; if (S.solved) { $("slots").style.visibility = "hidden"; finish(); }
  animate(w, res.sub, () => { busy = false; if (S.solved) render(); });
}

/* ---------- finishing: stars from hints (shared rule), benchmark line as the note ---------- */
function finish() {
  const n = SV.g.length, hints = SV.h.length;
  LX.finish({
    solved: S.solved, hints, answer: P.word,
    note: S.solved ? `${resultLine(n, P.field, true)}.<br><span style="font-size:12px">Today's benchmark: ${Object.values(P.field).reduce((a, b) => a + b, 0)} simulated runs.</span>` : "",
    emoji: S.solved ? `Solved in ${n} ${n === 1 ? "guess" : "guesses"} · ${hints ? "💡".repeat(hints) : "no hints"}` : "",
    delay: S.solved ? 3600 : 400
  });
}

// ---------- input ----------
function key(k) { finishAnim(); if (done() || busy) return; if (k === "DEL") typed = typed.slice(0, -1); else if (k === "ENTER") return guess(); else if (/^[A-Z]$/.test(k) && typed.length < 6) typed += k; renderInput(); }
$("kb").addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) key(b.dataset.k); });
$("go").addEventListener("click", () => key("ENTER"));
$("hint").addEventListener("click", useHint);
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector(".lx-scrim")) return;
  if (e.key === "Enter" || e.key === "Backspace" || /^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); if (e.target.blur) e.target.blur(); }
  if (e.key === "Enter") key("ENTER"); else if (e.key === "Backspace") key("DEL"); else if (/^[a-zA-Z]$/.test(e.key)) key(e.key.toUpperCase());
});
$("histBtn").onclick = () => { $("list").hidden = !$("list").hidden; };

// ---------- start ----------
LX.setup({
  revealLabel: "Reveal word",
  rules: {
    goal: "Guess the hidden six-letter word.",
    bullets: [
      "Arrows show the order of your letters in the word, never their positions.",
      "Letters that aren't in the word go grey on the keyboard.",
      "Guess as often as you like. A hint places one more letter on the board."
    ],
    example: 'Hidden word <b>PLANET</b>, you guess <b>TEAPOT</b>:<div class="exthread"><i>P</i>→<i>A</i>→<i>E</i>→<i>T</i></div><div style="font-size:13px;color:var(--muted)">P, A, E and T are in the word, in that order. O is out.</div>'
  },
  onGiveUp() { if (done()) return; finishAnim(); SV.r = true; save(); $("msg").innerHTML = ""; render(); finish(); },
  reviewable: true
});
render();
if (!done() && !SV.g.length) $("msg").innerHTML = P.weekend ? `<span class="note"><b>Weekend:</b> a harder word. Take your time.</span>` : `<span class="note">Type any six-letter word to start.</span>`;
let lastW = 0; new ResizeObserver(() => { const w = $("fig").clientWidth; if (w !== lastW) { lastW = w; if (!ANIM) draw(); } }).observe($("fig"));
})();
