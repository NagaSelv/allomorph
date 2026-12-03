/* Lexivorous rule checks: pure logic, no DOM, no state.
   Works in the browser (window.LexRules) and in Node (require("./rules.js")).
   Reusable as-is in a future multiplayer game: pass in the two words and a dictionary Set. */
(function (root) {
  "use strict";

  function counts(s) {
    const m = {};
    for (const c of s) m[c] = (m[c] || 0) + 1;
    return m;
  }

  // Can the word take at least one letter from each side at once?
  // Needs a letter available from the player and a letter available from the opponent.
  // If the only candidates are the same letter, the word must use that letter at least twice.
  function usesBothSides(w, P, O) {
    const letters = Object.keys(w);
    for (const a of letters) {
      if (!P[a]) continue;
      for (const b of letters) {
        if (!O[b]) continue;
        if (a !== b || w[a] >= 2) return true;
      }
    }
    return false;
  }

  /**
   * Check one submitted word against the four rules.
   * @param {string} word      the submission
   * @param {string} player    the player's current word
   * @param {string} opponent  the opponent's word
   * @param {Set<string>} dict lowercase dictionary
   * @returns {{ok: boolean, reasons: {rule: string, msg: string}[]}}
   */
  function checkWord(word, player, opponent, dict) {
    word = String(word).toLowerCase().trim();
    player = player.toLowerCase();
    opponent = opponent.toLowerCase();
    const W = word.toUpperCase();
    const reasons = [];
    if (!/^[a-z]+$/.test(word)) return { ok: false, reasons: [{ rule: "a", msg: "Letters only" }] };

    // a. dictionary
    if (!dict.has(word)) reasons.push({ rule: "a", msg: `${W} isn't in the dictionary` });

    // b. pool letters, respecting counts
    const w = counts(word), P = counts(player), O = counts(opponent);
    let poolOk = true;
    for (const c of Object.keys(w)) {
      const have = (P[c] || 0) + (O[c] || 0);
      if (w[c] > have) {
        poolOk = false;
        reasons.push({ rule: "b", msg: have === 0 ? `There's no ${c.toUpperCase()} in the pool`
          : `Only ${have} ${c.toUpperCase()} in the pool` });
      }
    }

    // c. at least one letter from each side
    if (poolOk) {
      const anyP = Object.keys(w).some(c => P[c]), anyO = Object.keys(w).some(c => O[c]);
      if (!anyO) reasons.push({ rule: "c", msg: "Use at least one of the opponent's letters" });
      else if (!anyP) reasons.push({ rule: "c", msg: "Use at least one of your own letters" });
      else if (!usesBothSides(w, P, O)) reasons.push({ rule: "c", msg: "Use at least one letter from each side" });
    }

    // d. no whole word swallowed unchanged
    if (word.includes(player)) reasons.push({ rule: "d", msg: `It contains your word ${player.toUpperCase()}` });
    if (word.includes(opponent)) reasons.push({ rule: "d", msg: `It contains the opponent's word ${opponent.toUpperCase()}` });

    return { ok: reasons.length === 0, reasons };
  }

  /** Every legal word for a fight, from a word array. Used by the daily generator and the AI. */
  function legalWords(player, opponent, words, dict) {
    player = player.toLowerCase();
    opponent = opponent.toLowerCase();
    const pool = new Int8Array(26);
    for (const c of player + opponent) pool[c.charCodeAt(0) - 97]++;
    const max = player.length + opponent.length;
    const out = [];
    const tmp = new Int8Array(26);
    for (const word of words) {
      if (word.length > max) continue;
      tmp.set(pool);
      let fits = true;
      for (let i = 0; i < word.length; i++) {
        if (--tmp[word.charCodeAt(i) - 97] < 0) { fits = false; break; }
      }
      if (fits && checkWord(word, player, opponent, dict).ok) out.push(word);
    }
    return out;
  }

  /** Fight result. Longer wins; equal length → faster wins; no word → loss. */
  function fightResult(playerWord, playerTime, aiWord, aiTime) {
    if (!playerWord) return "loss";
    if (playerWord.length !== aiWord.length) return playerWord.length > aiWord.length ? "win" : "loss";
    return playerTime < aiTime ? "win" : "loss";
  }

  const api = { counts, checkWord, legalWords, fightResult };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LexRules = api;
})(typeof self !== "undefined" ? self : this);
