// Candidate Duel days: a 4-letter + 5-letter pair whose longest common combined word is 6-7 letters.
// Rules as in the game: dictionary word, only letters from the two words (each once), at least one from each word.
// Output: candidates.json [{a, b, par, answers}]   Usage: node candidates.js [count]
const vm = require("vm"), fs = require("fs"), path = require("path");
const G = path.join(__dirname, "..", "..", "www", "games", "duel");
const ctx = {}; vm.createContext(ctx);
for (const f of ["words.js", "rules.js"]) vm.runInContext(fs.readFileSync(path.join(G, f), "utf8").replace(/^const /gm, "var "), ctx);
vm.runInContext(fs.readFileSync(path.join(G, "daily.js"), "utf8"), ctx);
const R = ctx.LexRules, D = ctx.LexDaily, split = x => x.split ? x.split(" ") : x;
const words = split(ctx.LEX_WORDS), dict = new Set(words), common = [...ctx.LEX_COMMON].filter(w => w.length >= 6 && w.length <= 9);
const fours = split(ctx.LEX_OPP[4]), fives = split(ctx.LEX_OPP[5]);
const legal = (a, b) => common.filter(w => R.checkWord(w, a, b, dict).reasons.filter(x => x.rule !== "d").length === 0);
const want = +(process.argv[2] || 3000), out = [], seen = new Set(), rand = D.rng(20261205);
for (let t = 0; out.length < want && t < want * 60; t++) {
  const a = fours[Math.floor(rand() * fours.length)], b = fives[Math.floor(rand() * fives.length)];
  if (seen.has(a + b)) continue; seen.add(a + b);
  const L = legal(a, b); if (!L.length) continue;
  const par = Math.max(...L.map(w => w.length)); if (par < 6 || par > 7) continue;
  out.push({ a, b, par, answers: L.filter(w => w.length === par) });
}
fs.writeFileSync(path.join(__dirname, "candidates.json"), JSON.stringify(out));
console.log("candidates:", out.length);
