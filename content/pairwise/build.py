"""Build a year of Pairwise puzzles.

Each day: a common six-letter word split into three pairs (PL AN ET) plus five decoy pairs.
Decoys are checked so that no other six-letter word in the dictionary can be made from any
three of the eight pairs, so each day has exactly one answer.
Level: answer familiarity sets Easy/Medium/Hard/Fiendish (weekly pattern); the decoy set is then
picked to match, with more "traps" (pair-pairs that start real words) on harder days.
Outputs: www/games/pairwise/puzzles.js (answers packed) and content/pairwise/review.csv (OWNER-ONLY).
"""
import sys, random, base64, csv, itertools, json
sys.path.insert(0, "/home/claude/allomorph/content/decode")
import wordfreq
from answers import ENABLE, STOP, AVOID, NAMES, BAD_PARTS, is_inflection

ROOT = "/home/claude/allomorph"
rng = random.Random(20261101)
SIX = {w for w in ENABLE if len(w) == 6}
z = lambda w: wordfreq.zipf_frequency(w, "en")
EXTRA_AVOID = set("""killer murder sexual nudity orgasm heroin erotic badass breast virgin escort psycho autism latino
felony prison insane stupid filthy mosque church jewish israel gotten learnt burnt dreamt spelt
apollo sierra capita jordan graham alaska gloria burton oxford batman python aurora victor madame danish marina
london boston dallas denver austin sydney berlin israel mexico canada russia france greece poland turkey sweden norway
toyota nissan google amazon disney itunes yahoo iphone adidas fedora linux oracle kindle nvidia tesla hilton
warsaw johnny joseph panama geneva german arabic soviet afghan manila guinea cyprus surrey stella vagina ghetto whilst amidst amongst cocaine rapist hitler stalin taliban jihadi weapon pistol bullet ransom""".split())
def variant(w):
    # skip words spelled differently in US and UK English
    for a, b in (("our", "or"), ("or", "our"), ("ise", "ize"), ("ize", "ise"), ("re", "er"), ("er", "re"), ("ll", "l")):
        if w.endswith(a) and w[: -len(a)] + b in ENABLE and w[: -len(a)] + b != w: return True
    return False

def ok_answer(w):
    if w in STOP or w in AVOID or w in NAMES or w in EXTRA_AVOID or is_inflection(w) or variant(w): return False
    if any(b in w for b in BAD_PARTS): return False
    ps = [w[0:2], w[2:4], w[4:6]]
    return len(set(ps)) == 3

common6 = [w for w in wordfreq.top_n_list("en", 60000) if len(w) == 6 and w.isalpha() and w.islower() and w in SIX]
answers = [w for w in common6 if z(w) >= 3.2 and ok_answer(w)]
# "trap" prefixes: first four letters of fairly common six-letter words
PREF4 = {w[:4] for w in common6 if z(w) >= 2.5}
# decoy pool: even-position pairs of common six-letter words
pool = sorted({w[i:i+2] for w in common6 if z(w) >= 3.0 for i in (0, 2, 4)})
print(len(answers), "answer candidates;", len(pool), "decoy pairs")

def extra_words(pairs, ans):
    hits = []
    for a, b, c in itertools.permutations(pairs, 3):
        w = a + b + c
        if w != ans and w in SIX: hits.append(w)
    return hits

def traps(pairs, ans):
    n = 0
    for a, b in itertools.permutations(pairs, 2):
        if (a + b) in PREF4 and (a + b) != ans[:4] and not ans.startswith(a + b): n += 1
    return n

def decoy_sets(ans, tries=60):
    own = [ans[0:2], ans[2:4], ans[4:6]]
    out = []
    for _ in range(tries * 6):
        d = rng.sample(pool, 5)
        if set(d) & set(own) or len(set(d)) < 5: continue
        pairs = own + d
        if extra_words(pairs, ans): continue
        out.append((traps(pairs, ans), d))
        if len(out) >= tries: break
    return out

# pick 365 answers: spread over familiarity; no near-duplicates sharing the first four letters
rng.shuffle(answers)
seen4, chosen = set(), []
for w in sorted(answers, key=lambda w: -z(w)):
    pass
pick = []
for w in answers:
    if w[:4] in seen4: continue
    seen4.add(w[:4]); pick.append(w)
pick = pick[:900]
# choose 365 with a mix of familiarity (top band weighted)
pick.sort(key=lambda w: -z(w))
pick = pick[:520]
rng.shuffle(pick)

PATTERN = ["Easy", "Easy", "Medium", "Medium", "Hard", "Hard", "Fiendish"]
need = {k: 0 for k in set(PATTERN)}
for d in range(365): need[PATTERN[d % 7]] += 1

scored = []
for w in pick:
    ds = decoy_sets(w)
    if len(ds) < 10: continue
    scored.append((z(w), w, ds))
    if len(scored) >= 365: break
assert len(scored) == 365, len(scored)
scored.sort(key=lambda t: -t[0])          # most familiar first
buckets, i = {}, 0
for lvl in ["Easy", "Medium", "Hard", "Fiendish"]:
    buckets[lvl] = scored[i:i + need[lvl]]; i += need[lvl]
    rng.shuffle(buckets[lvl])

def choose_decoys(lvl, ds):
    ds = sorted(ds, key=lambda t: t[0])
    q = {"Easy": 0.0, "Medium": 0.4, "Hard": 0.75, "Fiendish": 1.0}[lvl]
    return ds[min(len(ds) - 1, int(q * (len(ds) - 1)))]

KEY = [0x5a, 0x13, 0xc7, 0x2e, 0x91, 0x48]
pack = lambda s: base64.b64encode(bytes(ord(c) ^ KEY[i % len(KEY)] for i, c in enumerate(s))).decode()
days, rows = [], []
for d in range(365):
    lvl = PATTERN[d % 7]
    zz, w, ds = buckets[lvl].pop()
    t, dec = choose_decoys(lvl, ds)
    pairs = [w[0:2], w[2:4], w[4:6]] + dec
    rng.shuffle(pairs)
    days.append({"p": [p.upper() for p in pairs], "a": pack(w), "level": lvl})
    rows.append([d + 1, lvl, w, f"{zz:.2f}", t, " ".join(p.upper() for p in pairs)])

js = ("// Pairwise: one puzzle per day for a year. Generated by content/pairwise/build.py.\n"
      "// p = the eight pairs in display order; a = the answer, packed; level = weekly difficulty.\n"
      f"window.PAIRWISE_KEY = {json.dumps(KEY)};\n"
      "window.PAIRWISE_PUZZLES = [\n" + ",\n".join(json.dumps(x) for x in days) + "\n];\n")
import os; os.makedirs(f"{ROOT}/www/games/pairwise", exist_ok=True)
open(f"{ROOT}/www/games/pairwise/puzzles.js", "w").write(js)
with open(f"{ROOT}/content/pairwise/review.csv", "w", newline="") as f:
    cw = csv.writer(f); cw.writerow(["day", "level", "answer", "zipf", "traps", "pairs"]); cw.writerows(rows)
from collections import Counter
for lvl in ["Easy", "Medium", "Hard", "Fiendish"]:
    r = [x for x in rows if x[1] == lvl]
    print(lvl, len(r), "zipf %.2f-%.2f" % (min(float(x[3]) for x in r), max(float(x[3]) for x in r)),
          "traps avg %.1f" % (sum(x[4] for x in r) / len(r)))
