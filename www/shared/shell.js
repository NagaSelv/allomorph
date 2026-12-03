/* Linguistica app shell, loaded at the end of every game page.
   - adds a back arrow to the game's header (returns to Today)
   - pads the page for the iPhone notch / home bar
   - watches the game and, when today's play is finished, records stars for the Today screen
   Games stay self-contained prototypes; each one only needs the two tags that load this file and fonts.css. */
(function () {
  "use strict";

  var id = (location.pathname.match(/games\/([^/]+)\//) || [])[1] || "";
  var d = new Date();
  var DAY = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  var DAY_KEY = "lx-day-" + DAY;

  function readDay() { try { return JSON.parse(localStorage.getItem(DAY_KEY)) || {}; } catch (e) { return {}; } }
  function writeDay(o) { try { localStorage.setItem(DAY_KEY, JSON.stringify(o)); } catch (e) {} }

  /* ---------- look: safe areas + back arrow ---------- */
  var css = document.createElement("style");
  css.textContent =
    "body{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}" +
    ".lx-left{display:flex;align-items:center;gap:2px;min-width:0}" +
    ".lx-back{width:36px;height:36px;margin-left:-10px;border:none;border-radius:50%;background:transparent;display:grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
    ".lx-back:active{background:var(--line)}" +
    ".lx-back svg{width:22px;height:22px;stroke:var(--ink);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".lx-done{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translate(-50%,120px);transition:transform .35s ease;" +
    "background:var(--ink);color:var(--paper);border:none;border-radius:99px;padding:12px 20px;font:600 14px var(--sans);z-index:50;cursor:pointer}" +
    ".lx-done.show{transform:translate(-50%,0)}";
  document.head.appendChild(css);

  function goHome() { location.href = "../../index.html"; }

  var brand = document.querySelector("header .brand");
  if (brand) {
    var wrap = document.createElement("div");
    wrap.className = "lx-left";
    var back = document.createElement("button");
    back.className = "lx-back";
    back.setAttribute("aria-label", "Back to today's puzzles");
    back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
    back.onclick = goHome;
    brand.parentNode.insertBefore(wrap, brand);
    wrap.appendChild(back);
    wrap.appendChild(brand);
  }

  /* ---------- reading each prototype's own state ----------
     Each check returns null while the game is in progress, or {stars, max} once today's play is over.
     These read the prototypes' globals; when a game is refined, update its line here (or call LX.done()). */
  function g(name) { try { return (0, eval)(name); } catch (e) { return undefined; } }

  function sampleSet(listName) {                       // games that currently play a short set of sample puzzles
    var list = g(listName), res = g("results");
    if (!list || !res) return null;
    var done = res.filter(Boolean);
    if (done.length < list.length) return null;
    return { stars: done.reduce(function (s, r) { return s + (r.stars || 0); }, 0), max: list.length * 3 };
  }
  function byGuesses(n, won) { return { stars: !won ? 0 : n <= 2 ? 3 : n <= 4 ? 2 : 1, max: 3 }; }  // provisional

  var CHECKS = {
    "decode": function () {
      var st = g("st"); if (!st || (st.status !== "won" && st.status !== "lost")) return null;
      return byGuesses(st.guesses.length, st.status === "won");
    },
    "orbitle": function () {
      var gs = g("guesses"), solved = g("solved"); if (!gs || !solved || !solved()) return null;
      return byGuesses(gs.length, true);
    },
    "limina": function () {
      var gs = g("guesses"), over = g("over"), won = g("won"); if (!gs || !over || !over()) return null;
      return byGuesses(gs.length, won());
    },
    "lexivorous": function () {
      var st = g("st"); if (!st || !st.done) return null;
      var wins = st.results.filter(function (r) { return r.result === "win"; }).length;
      return { stars: wins, max: 6 };
    },
    "mirror-words": function () { return sampleSet("PUZZLES"); },
    "word-domino": function () { return sampleSet("PUZZLES"); },
    "literal-lens": function () { return sampleSet("PUZZLES"); },
    "etymology-detective": function () { return sampleSet("CASES"); },
    "tip-of-the-slung": function () { return sampleSet("PUZZLES"); },
    "double-take": function () { return sampleSet("PUZZLES"); }
  };

  var pill;
  function done(r) {
    var day = readDay();
    if (!day[id]) { day[id] = { stars: r.stars, max: r.max, at: Date.now() }; writeDay(day); }
    if (!pill) {
      pill = document.createElement("button");
      pill.className = "lx-done";
      pill.textContent = "Back to today's puzzles";
      pill.onclick = goHome;
      document.body.appendChild(pill);
      setTimeout(function () { pill.classList.add("show"); }, 1200);
    }
  }

  window.LX = { day: DAY, game: id, done: done, home: goHome };

  var day0 = readDay();
  if (!day0[id + ":opened"]) { day0[id + ":opened"] = true; writeDay(day0); }

  var check = CHECKS[id];
  if (check) {
    var timer = setInterval(function () {
      var r = null; try { r = check(); } catch (e) {}
      if (r) { clearInterval(timer); done(r); }
    }, 700);
  }
})();
