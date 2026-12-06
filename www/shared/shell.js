/* Allomorph shared kit. Loaded in the <head> of every game page, before the game's own script.

   What every game gets from here, so all ten look and behave the same:
   - header: back arrow (left), "?" rules button and "Give up" (right)
   - rules popup: shown automatically the first time a game is opened, reopened with "?"
   - one puzzle a day: LX.num (puzzle number), LX.pick(list) (today's item)
   - results card: stars 0–3, the answer, a titbit, Share, Back to today
   - saved state per day (LX.state), so a game can resume where the player left off
   - helpers: LX.norm (answer matching), LX.shake, LX.toast

   A game calls:
     LX.setup({ rules:{goal, bullets:[…], example:"<html>", stars:["3 stars if…","2 if…","1 if…"]},
                onGiveUp: fn,            // the Reveal button: show the answer, then call LX.finish({solved:false,…})
                revealLabel: "Reveal word",  // or "Reveal answer" for phrase and sentence games
                reviewable: true })      // the game restores its finished board, so the card can be closed
     LX.finish({ solved, hints, answer, note, titbit, emoji })   // once, when today's puzzle is over

   Scoring is the same in every game and is worked out here, from hints alone:
     solved with no hints = 3 stars · one hint = 2 · two or more = 1 · answer revealed (or not played) = 0.
   Every game has hints, and they always stop before giving away the whole answer,
   so 1 star still means the player did some of the work.
   (Games not yet moved to hints still pass stars directly.)
*/
(function () {
  "use strict";

  /* ---------- day and puzzle number ---------- */
  var L = (window.ALLOMORPH_CONFIG && window.ALLOMORPH_CONFIG.LAUNCH) || [2026, 11, 1];
  var EPOCH = new Date(L[0], L[1], L[2]);                  // puzzle #1 (set in shared/config.js)
  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var DAY = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
  var NUM = Math.round((today - EPOCH) / 86400000) + 1;
  var id = (location.pathname.match(/games\/([^/]+)\//) || [])[1] || "";
  var DAY_KEY = "lx-day-" + DAY;

  /* Preview links (?preview or a game's own test params such as ?level=Hard) play in memory only,
     so trying a puzzle never touches today's saved state or results. */
  var Q = new URLSearchParams(location.search);
  var PREVIEW = Q.has("preview") || Q.has("level") || Q.has("case");
  var MEM = {};
  function load(k, d) {
    if (PREVIEW) return k in MEM ? JSON.parse(MEM[k]) : d;
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  }
  function save(k, v) { if (PREVIEW) { MEM[k] = JSON.stringify(v); return; } try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var cfg = { rules: null, onGiveUp: null, reviewable: false, revealLabel: "Reveal answer" };
  var name = "";
  var result = load(DAY_KEY, {})[id] || null;

  /* ---------- styles (shared by every game) ---------- */
  var css = document.createElement("style");
  css.textContent = [
    ":root{--lx-brass:#B08D57}@media (prefers-color-scheme:dark){:root{--lx-brass:#C9A66B}}",
    "body{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}",
    "header .lx-left{display:flex;align-items:center;gap:2px;min-width:0}",
    "header .lx-right{display:flex;align-items:center;gap:2px}",
    ".lx-ic{width:38px;height:38px;border:none;border-radius:50%;background:transparent;display:grid;place-items:center;cursor:pointer;color:var(--ink);-webkit-tap-highlight-color:transparent}",
    ".lx-ic:active{background:var(--line)}",
    ".lx-ic svg{width:21px;height:21px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}",
    ".lx-back{margin-left:-10px}.lx-back svg{width:23px;height:23px;stroke-width:2}",
    ".lx-gu{border:1.5px solid var(--line);background:none;border-radius:99px;font:600 13px var(--sans);color:var(--ink);padding:7px 12px;margin-right:4px;cursor:pointer;white-space:nowrap}",
    ".lx-gu:active{background:var(--line)}",
    ".lx-gu[hidden]{display:none}",
    /* sheets */
    ".lx-scrim{position:fixed;inset:0;background:rgba(10,10,8,.45);display:none;align-items:flex-end;justify-content:center;z-index:100}",
    ".lx-scrim.open{display:flex}",
    ".lx-sheet{position:relative;background:var(--card);color:var(--ink);width:100%;max-width:460px;border-radius:22px 22px 0 0;padding:24px 22px calc(26px + env(safe-area-inset-bottom));max-height:90vh;overflow:auto;animation:lxUp .3s cubic-bezier(.2,.8,.2,1);font-family:var(--sans)}",
    "@media (min-width:600px){.lx-scrim{align-items:center}.lx-sheet{border-radius:22px;padding-bottom:26px}}",
    "@keyframes lxUp{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}",
    ".lx-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border:none;border-radius:50%;background:none;font-size:24px;line-height:1;color:var(--muted);cursor:pointer}",
    ".lx-kicker{font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}",
    ".lx-sheet h2{font-family:var(--serif);font-weight:700;font-size:26px;letter-spacing:-.01em;margin:4px 0 10px;line-height:1.1}",
    ".lx-goal{font-size:16px;line-height:1.5;margin:0 0 12px}",
    ".lx-rules ul{margin:0 0 14px;padding-left:20px}.lx-rules li{font-size:15px;line-height:1.5;margin:5px 0}",
    ".lx-ex{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:0 0 14px;font-size:15px;line-height:1.5}",
    ".lx-ex .lx-kicker{display:block;margin-bottom:6px;font-size:11px}",
    ".lx-starrules{border-top:1px solid var(--line);padding-top:12px;display:grid;gap:5px;font-size:14px;line-height:1.4}",
    ".lx-starrules div{display:flex;gap:10px}.lx-starrules b{font-weight:400;color:var(--lx-brass);letter-spacing:1px;flex:0 0 46px}",
    ".lx-btn{display:block;width:100%;border:none;border-radius:14px;padding:15px;font:600 16px var(--sans);background:var(--ink);color:var(--paper);cursor:pointer;margin-top:16px}",
    ".lx-btn.alt{background:transparent;color:var(--ink);border:1.5px solid var(--line);margin-top:10px}",
    /* results */
    ".lx-res{text-align:center}",
    ".lx-stars{font-size:44px;letter-spacing:6px;color:var(--lx-brass);margin:8px 0 2px;line-height:1}",
    ".lx-stars i{font-style:normal;color:var(--line)}",
    ".lx-verdict{font-family:var(--serif);font-weight:700;font-size:26px;margin:6px 0 16px}",
    ".lx-answer{border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:14px 0;margin-bottom:14px}",
    ".lx-answer .v{font-family:var(--serif);font-weight:600;font-size:28px;line-height:1.15;margin-top:4px;overflow-wrap:anywhere}",
    ".lx-answer .n{font-size:14px;color:var(--muted);margin-top:6px;line-height:1.45}",
    ".lx-sheet mark{background:none;color:var(--accent);font-weight:600}",
    ".lx-tit{text-align:left;background:var(--paper);border-radius:14px;padding:14px 16px;font-size:15px;line-height:1.5}",
    ".lx-tit .lx-kicker{display:block;margin-bottom:4px;font-size:11px}",
    ".lx-row{display:flex;gap:10px}.lx-row .lx-btn{flex:1}",
    /* confirm, toast, shake */
    ".lx-confirm p{font-size:15px;line-height:1.5;margin:0}",
    ".lx-toast{position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);background:var(--ink);color:var(--paper);padding:9px 16px;border-radius:99px;font:500 14px var(--sans);opacity:0;pointer-events:none;transition:opacity .25s;z-index:200;white-space:nowrap}",
    ".lx-toast.show{opacity:1}",
    "@keyframes lxShake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-7px)}40%,60%{transform:translateX(7px)}}",
    ".lx-shake{animation:lxShake .42s}",
    ".lx-doneview{text-align:center;padding:48px 0 20px}",
    ".lx-doneview .lx-stars{font-size:36px}",
    ".lx-doneview .v{font-family:var(--serif);font-weight:700;font-size:34px;line-height:1.15;margin:10px 0 4px;overflow-wrap:anywhere}",
    ".lx-doneview .lx-btn{max-width:260px;margin:22px auto 0}",
    "@media (prefers-reduced-motion:reduce){.lx-sheet,.lx-shake{animation:none}}"
  ].join("\n");
  document.head.appendChild(css);

  /* ---------- small helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function home() { location.href = "../../index.html"; }
  function starsFor(hints) { return hints <= 0 ? 3 : hints === 1 ? 2 : 1; }
  function starRow(n) { var s = ""; for (var i = 0; i < 3; i++) s += i < n ? "★" : "<i>★</i>"; return s; }
  var VERDICT = ["Not this time", "Just made it", "Solved", "Brilliant"];

  var toastEl, toastT;
  function toast(msg, ms) {
    if (!toastEl) { toastEl = el("div", "lx-toast"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("show"); }, ms || 1600);
  }
  function shake(node) { if (!node) return; node.classList.remove("lx-shake"); void node.offsetWidth; node.classList.add("lx-shake"); }
  function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms || 12); } catch (e) {} }

  /* Answer matching shared by every game: case, accents, punctuation, spacing, curly quotes, a leading article. */
  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, " ")
      .replace(/^(the|a|an) /, "").replace(/\s+/g, " ").trim();
  }

  /* ---------- sheets ---------- */
  var openSheet = null;
  function sheet(inner, opts) {
    closeSheet();
    opts = opts || {};
    var scrim = el("div", "lx-scrim open");
    var box = el("div", "lx-sheet" + (opts.cls ? " " + opts.cls : ""));
    if (opts.closable !== false) {
      var x = el("button", "lx-x", "×"); x.setAttribute("aria-label", "Close");
      x.onclick = closeSheet; box.appendChild(x);
      scrim.addEventListener("click", function (e) { if (e.target === scrim) closeSheet(); });
    }
    box.insertAdjacentHTML("beforeend", inner);
    scrim.appendChild(box); document.body.appendChild(scrim);
    openSheet = { scrim: scrim, onClose: opts.onClose };
    return box;
  }
  function closeSheet() {
    if (!openSheet) return;
    var s = openSheet; openSheet = null;
    s.scrim.remove(); if (s.onClose) s.onClose();
  }

  function showRules() {
    var r = cfg.rules; if (!r) return;
    var html = '<div class="lx-rules"><div class="lx-kicker">How to play</div><h2>' + esc(name) + "</h2>" +
      '<p class="lx-goal">' + r.goal + "</p>" +
      (r.bullets && r.bullets.length ? "<ul>" + r.bullets.map(function (b) { return "<li>" + b + "</li>"; }).join("") + "</ul>" : "") +
      (r.example ? '<div class="lx-ex"><span class="lx-kicker">Example</span>' + r.example + "</div>" : "") +
      '<div class="lx-starrules">' + (r.stars || ["solved with no hints", "solved with one hint", "solved with two or more hints"]).map(function (t, i) { return "<div><b>" + "★".repeat(3 - i) + "</b><span>" + t + "</span></div>"; }).join("") +
      "<div><b style=\"color:var(--muted)\">0</b><span>" + (r.zero || "you revealed the answer") + "</span></div></div>" +
      (r.hints ? '<p style="font-size:13px;color:var(--muted);margin:10px 0 0;line-height:1.45">' + r.hints + "</p>" : "") +
      '<button class="lx-btn" data-go>' + (load("lx-seen-" + id, false) ? "Back to the puzzle" : "Play") + "</button></div>";
    var box = sheet(html);
    box.querySelector("[data-go]").onclick = closeSheet;
    save("lx-seen-" + id, true);
  }

  function confirmGiveUp() {
    var box = sheet('<div class="lx-confirm"><h2>' + esc(cfg.revealLabel) + '?</h2><p>You\'ll see today\'s answer, and this puzzle scores no stars.</p>' +
      '<div class="lx-row"><button class="lx-btn alt" data-no>Keep playing</button><button class="lx-btn" data-yes>' + esc(cfg.revealLabel) + '</button></div></div>');
    box.querySelector("[data-no]").onclick = closeSheet;
    box.querySelector("[data-yes]").onclick = function () { closeSheet(); if (cfg.onGiveUp) cfg.onGiveUp(); };
  }

  function shareText(r) {
    var t = "Allomorph #" + NUM + " · " + name + " " + "★".repeat(r.stars) + "☆".repeat(3 - r.stars);
    if (r.emoji) t += "\n" + r.emoji;
    return t;
  }
  function share(r) {
    var text = shareText(r);
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    try { navigator.clipboard.writeText(text).then(function () { toast("Copied to clipboard"); }, function () { toast("Couldn't copy"); }); }
    catch (e) { toast("Couldn't copy"); }
  }

  function showResult() {
    var r = result; if (!r) return;
    var html = '<div class="lx-res"><div class="lx-kicker">' + esc(name) + " · #" + NUM + "</div>" +
      '<div class="lx-stars" aria-label="' + r.stars + ' of 3 stars">' + starRow(r.stars) + "</div>" +
      '<div class="lx-verdict">' + VERDICT[r.stars] + "</div>" +
      (r.answer ? '<div class="lx-answer"><div class="lx-kicker">' + (r.answerLabel || "Today's answer") + '</div><div class="v">' + esc(r.answer) + "</div>" +
        (r.note ? '<div class="n">' + r.note + "</div>" : "") + "</div>" : "") +
      (r.titbit ? '<div class="lx-tit"><span class="lx-kicker">Did you know?</span>' + r.titbit + "</div>" : "") +
      '<div class="lx-row" style="margin-top:6px"><button class="lx-btn alt" data-share>Share</button><button class="lx-btn" data-home>Today\'s puzzles</button></div></div>';
    var box = sheet(html, { closable: !!cfg.reviewable });
    box.querySelector("[data-share]").onclick = function () { share(r); };
    box.querySelector("[data-home]").onclick = home;
  }

  /* ---------- header: back · name … ? · Give up ---------- */
  var gu;
  function buildHeader() {
    var header = document.querySelector("header");
    var brand = header && header.querySelector(".brand");
    if (!brand) return;
    name = (brand.cloneNode(true).childNodes.length ? Array.prototype.filter.call(brand.childNodes, function (n) { return n.nodeType === 3; }).map(function (n) { return n.textContent; }).join("").trim() : "") || document.title.replace(/^.*·\s*/, "");
    Array.prototype.slice.call(header.children).forEach(function (c) { if (c !== brand) c.remove(); });
    var left = el("div", "lx-left");
    var back = el("button", "lx-ic lx-back", '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>');
    back.setAttribute("aria-label", "Back to today's puzzles"); back.onclick = home;
    header.insertBefore(left, brand); left.appendChild(back); left.appendChild(brand);
    var right = el("div", "lx-right");
    gu = el("button", "lx-gu", esc(cfg.revealLabel)); gu.onclick = confirmGiveUp; gu.hidden = true;
    var help = el("button", "lx-ic", '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6V14M12 17.2v.1"/></svg>');
    help.setAttribute("aria-label", "How to play"); help.onclick = showRules;
    right.appendChild(gu); right.appendChild(help);
    header.appendChild(right);
  }
  function refreshGiveUp() { if (gu) { gu.textContent = cfg.revealLabel; gu.hidden = !cfg.onGiveUp || !!result; } }

  var ready = false;
  function start() {
    if (ready) return; ready = true;
    buildHeader(); refreshGiveUp();
    var day = load(DAY_KEY, {});
    if (!day[id + ":opened"]) { day[id + ":opened"] = true; save(DAY_KEY, day); }
    if (result) setTimeout(showResult, 250);
    else if (cfg.rules && !load("lx-seen-" + id, false)) setTimeout(showRules, 250);
  }

  /* ---------- public API ---------- */
  window.LX = {
    day: DAY, num: NUM, game: id, preview: PREVIEW,
    get result() { return result; },
    starsFor: starsFor, starRow: starRow,
    pick: function (list) { return list[((NUM - 1) % list.length + list.length) % list.length]; },
    setup: function (o) { for (var k in o) cfg[k] = o[k]; if (ready) refreshGiveUp(); },
    finish: function (r) {
      if (result) return;
      if (r.stars == null) r.stars = r.solved ? starsFor(r.hints | 0) : 0;
      r.stars = Math.max(0, Math.min(3, r.stars | 0));
      result = { stars: r.stars, max: 3, answer: r.answer, answerLabel: r.answerLabel, note: r.note, titbit: r.titbit, emoji: r.emoji, at: Date.now() };
      var day = load(DAY_KEY, {}); day[id] = result; save(DAY_KEY, day);
      refreshGiveUp();
      buzz(r.stars ? 20 : 8);
      setTimeout(showResult, r.delay == null ? 1100 : r.delay);
    },
    showResult: showResult, showRules: showRules,
    /* Refresh the wording of today's saved result (answer, note, titbit), e.g. after a content fix.
       Stars and the solved state never change. If the results card is open, it is redrawn. */
    refreshResult: function (r) {
      if (!result) return;
      ["answer", "answerLabel", "note", "titbit"].forEach(function (k) { if (r[k] !== undefined) result[k] = r[k]; });
      var day = load(DAY_KEY, {}); day[id] = result; save(DAY_KEY, day);
      if (openSheet && document.querySelector(".lx-res")) showResult();
    },
    /* A standard "done for today" view, for games that don't rebuild their finished board. */
    doneView: function (node) {
      var r = result; if (!r || !node) return;
      node.innerHTML = '<div class="lx-doneview"><div class="lx-kicker">Today\'s puzzle is done</div>' +
        '<div class="lx-stars">' + starRow(r.stars) + '</div>' +
        (r.answer ? '<div class="v">' + esc(r.answer) + '</div>' : '') +
        '<button class="lx-btn" data-see>See results</button></div>';
      node.querySelector("[data-see]").onclick = showResult;
    },
    state: {
      get: function (d) { return load("lx-state-" + id + "-" + DAY, d == null ? null : d); },
      set: function (v) { save("lx-state-" + id + "-" + DAY, v); }
    },
    norm: norm, shake: shake, toast: toast, buzz: buzz, esc: esc, home: home, close: closeSheet
  };

  /* In the iOS/Android app: the keyboard slides over the page (capacitor.config.json: Keyboard resize "none",
     Android adjustNothing), and here we drop the iOS bar above it and stop the page scrolling to the text box. */
  try {
    var KB = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Keyboard;
    if (KB) {
      KB.setAccessoryBarVisible && KB.setAccessoryBarVisible({ isVisible: false }).catch(function () {});
      KB.setScroll && KB.setScroll({ isDisabled: true }).catch(function () {});
    }
  } catch (e) {}

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
