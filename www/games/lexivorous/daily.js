/* Lexivorous daily generator: deterministic from a numeric seed. Pure logic. */
(function (root) {
  "use strict";
  const R = typeof module !== "undefined" && module.exports ? require("./rules.js") : root.LexRules;

  function rng(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const LENGTHS = [3, 3, 4, 4, 5, 5];

  /** How strong the AI is: it matches your current length (at least 4 letters),
      but always stays short of the longest possible word. */
  function aiLength(maxLen, playerLen) { return Math.min(maxLen - 1, Math.max(4, playerLen)); }

  /** Pick a word, preferring common ones so answers look natural. */
  function pickWord(list, common, rand) {
    const c = list.filter(w => common.has(w));
    const from = c.length ? c : list;
    return from[Math.floor(rand() * from.length)];
  }

  /**
   * @param {number} seed
   * @param {{words: string[], dict: Set<string>, common: Set<string>, starters: string[], opponents: {3:string[],4:string[],5:string[]}}} lex
   */
  function makeDaily(seed, lex) {
    const rand = rng(seed);
    const start = lex.starters[Math.floor(rand() * lex.starters.length)];
    let player = start;           // the simulated player, assumed to win each fight with AI length + 1
    const used = new Set([start]);
    const fights = [];
    for (const len of LENGTHS) {
      let fight = null;
      for (let tries = 0; tries < 200 && !fight; tries++) {
        const list = lex.opponents[len];
        const opp = list[Math.floor(rand() * list.length)];
        if (used.has(opp)) continue;
        const legal = R.legalWords(player, opp, lex.words, lex.dict);
        if (!legal.length) continue;
        const maxLen = Math.max(...legal.map(w => w.length));
        let aiLen = aiLength(maxLen, player.length);
        while (aiLen >= 3 && !legal.some(w => w.length === aiLen)) aiLen--;   // AI needs a real word
        if (aiLen < Math.max(3, player.length)) continue;           // beating it must mean growing
        const longer = legal.filter(w => w.length > aiLen);           // winnability check
        if (!longer.length) continue;
        const aiWord = pickWord(legal.filter(w => w.length === aiLen), lex.common, rand);
        const nextLen = Math.min(...longer.map(w => w.length));
        const ref = pickWord(longer.filter(w => w.length === nextLen), lex.common, rand);
        fight = { opponent: opp, aiLen, aiWord, aiTime: 18 + Math.floor(rand() * 25), refPlayer: player, refWin: ref, best: maxLen };
      }
      if (!fight) throw new Error("Could not generate a winnable fight");
      used.add(fight.opponent);
      fights.push(fight);
      player = fight.refWin;
    }
    return { start, fights };
  }

  /** At fight time, the AI plays a word of its planned length from the actual pool
      (or the longest it can find below that), chosen deterministically. */
  function aiPlay(player, fight, lex, seed) {
    const legal = R.legalWords(player, fight.opponent, lex.words, lex.dict);
    if (!legal.length) return null;
    const lens = legal.map(w => w.length).filter(l => l <= fight.aiLen);
    if (!lens.length) return null;
    const L = Math.max(...lens);
    return pickWord(legal.filter(w => w.length === L), lex.common, rng(seed));
  }

  const api = { makeDaily, aiPlay, rng };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LexDaily = api;
})(typeof self !== "undefined" ? self : this);
