/* Word Domino engine: pure logic (valid-sentence lists, move graph, par, hints).
   Works in the browser (window.Domino) and in Node. */
(function (root) {
  "use strict";
  const key = ws => ws.join(" ");

  /* ---------- Puzzle data: rules are generators of every accepted sentence ---------- */
  const PUZZLES = [
    {
      level: "Easy",
      start: "the dog barks",
      target: "the two dogs barked loudly",
      bank: ["two", "dog", "dogs", "bark", "barks", "barked", "loudly"],
      rules() {
        const out = [];
        for (const the of [true, false]) for (const two of [false, true])
        for (const noun of ["dog", "dogs"]) for (const verb of ["bark", "barks", "barked"])
        for (const loud of ["", "before", "after"]) {
          if (two && noun !== "dogs") continue;                        // TWO needs DOGS
          if (noun === "dog" && verb === "bark") continue;             // DOG can't take BARK
          if (noun === "dogs" && verb === "barks") continue;           // DOGS can't take BARKS
          if (!the && noun === "dog") continue;                        // a singular noun needs THE
          const w = [];
          if (the) w.push("the"); if (two) w.push("two"); w.push(noun);
          if (loud === "before") w.push("loudly"); w.push(verb); if (loud === "after") w.push("loudly");
          out.push(w);
        }
        return out;
      },
      trap: "Swapping DOG for DOGS first breaks agreement (“The dogs barks”), and so does changing the verb to BARK first. Moving the verb to the past tense first works with both: “barked” agrees with DOG and DOGS."
    },
    {
      level: "Medium",
      start: "a cat sat",
      target: "an old dog ran away",
      bank: ["a", "an", "the", "old", "big", "cat", "dog", "sat", "ran", "away"],
      rules() {
        const out = [];
        for (const art of ["a", "an", "the"]) for (const adjs of [[], ["old"], ["big"], ["big", "old"]])
        for (const noun of ["cat", "dog"]) for (const verb of ["sat", "ran"]) for (const away of [false, true]) {
          if (away && verb !== "ran") continue;                        // AWAY only after RAN
          const next = adjs[0] || noun;
          const vowel = /^[aeiou]/.test(next);
          if (art === "a" && vowel) continue;                          // A before a consonant sound
          if (art === "an" && !vowel) continue;                        // AN before a vowel sound
          const w = [art, ...adjs, noun, verb]; if (away) w.push("away");
          out.push(w);
        }
        return out;
      },
      trap: "“A old” and “an dog” both break the a/an rule, so you can't add OLD while the article is A, and you can't switch to AN until OLD is there. The detour runs through THE, which works before any word."
    },
    {
      level: "Hard",
      start: "she is happy",
      target: "they were very sad today",
      bank: ["she", "he", "they", "we", "is", "are", "was", "were", "seems", "seemed", "happy", "sad", "very", "today"],
      rules() {
        const out = [];
        const verbs = { she: ["is", "was", "seems", "seemed"], he: ["is", "was", "seems", "seemed"],
                        they: ["are", "were", "seemed"], we: ["are", "were", "seemed"] };
        for (const subj of Object.keys(verbs)) for (const verb of verbs[subj])
        for (const very of [false, true]) for (const adj of ["happy", "sad"]) for (const today of ["", "start", "end"]) {
          const w = [];
          if (today === "start") w.push("today");
          w.push(subj, verb); if (very) w.push("very"); w.push(adj);
          if (today === "end") w.push("today");
          out.push(w);
        }
        return out;
      },
      trap: "“They is” and “She were” both fail, so you can't change the subject or the verb on its own. SEEMED agrees with both SHE and THEY, so it's the bridge between them."
    }
  ];

  /* ---------- Moves ---------- */
  function neighbours(words, bank) {
    const out = [];
    for (let i = 0; i < words.length; i++) {
      for (const b of bank) if (b !== words[i]) {
        const w = words.slice(); w[i] = b; out.push({ w, kind: "swap", i, from: words[i], to: b });
      }
      const r = words.slice(); r.splice(i, 1); out.push({ w: r, kind: "remove", i, word: words[i] });
    }
    for (let g = 0; g <= words.length; g++) for (const b of bank) {
      const w = words.slice(); w.splice(g, 0, b); out.push({ w, kind: "add", i: g, word: b });
    }
    return out;
  }

  /* ---------- Build a puzzle: valid set, distance-to-target for every valid sentence ---------- */
  function build(p) {
    const valid = new Map();
    for (const w of p.rules()) valid.set(key(w), w);
    const start = p.start.split(" "), target = p.target.split(" ");
    if (!valid.has(key(start)) || !valid.has(key(target))) throw new Error("Start or target is not in the valid list");
    // Graph over valid sentences, then BFS backwards from the target.
    const rev = new Map([...valid.keys()].map(k => [k, []]));
    for (const [k, w] of valid) for (const n of neighbours(w, p.bank)) {
      const nk = key(n.w); if (valid.has(nk)) rev.get(nk).push(k);
    }
    const dist = new Map([[key(target), 0]]), q = [key(target)];
    while (q.length) { const k = q.shift(); for (const pk of rev.get(k)) if (!dist.has(pk)) { dist.set(pk, dist.get(k) + 1); q.push(pk); } }
    const par = dist.get(key(start));
    if (par == null) throw new Error("Target unreachable");
    return { ...p, valid, dist, par, startW: start, targetW: target };
  }

  /** The next sentence on a par route from here (null if at target or stuck). */
  function nextStep(bp, words) {
    const d = bp.dist.get(key(words)); if (!d) return null;
    for (const n of neighbours(words, bp.bank)) if (bp.dist.get(key(n.w)) === d - 1) return n;
    return null;
  }
  function parRoute(bp) {
    const steps = []; let w = bp.startW, n;
    while ((n = nextStep(bp, w))) { steps.push(n); w = n.w; }
    return steps;
  }
  function stars(moves, par) { const o = moves - par; return o <= 0 ? 3 : o === 1 ? 2 : o === 2 ? 1 : 0; }

  const api = { PUZZLES, build, neighbours, nextStep, parRoute, stars, key };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Domino = api;
})(typeof self !== "undefined" ? self : this);
