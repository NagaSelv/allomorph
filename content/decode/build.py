"""Build a year of Decode puzzles.

python3 build.py  →  puzzles.json (all data), ../../www/games/decode/puzzles.js (for the game), review.csv

Each day's level follows a weekly pattern (Easy, Easy, Medium, Medium, Hard, Hard, Fiendish), so a launch on a
Monday gives easy Mondays and Tuesdays and a fiendish Sunday.
Every puzzle is checked: the units' sounds must add up to exactly the answer's pronunciation, and every
reference word must contain its sound (check_bank.py).
"""
import json, random, re, csv, cmudict, wordfreq
from collections import Counter
from bank import BANK, PLAIN, SOUNDS, CMU
import answers as A

N = 365
PATTERN = ["Easy", "Easy", "Medium", "Medium", "Hard", "Hard", "Fiendish"]
TARGET = {"Easy": 1.1, "Medium": 1.5, "Hard": 1.9, "Fiendish": 2.3}   # mean difficulty of the spellings used
rng = random.Random(20261201)
D = cmudict.dict()

# irregular past forms and other answers that make poor puzzles
SKIP = set("""found made said came took gave told felt kept left meant sent spent built lost paid sold brought caught taught
fought bought held stood understood become became wrote ate saw knew grew threw drew flew shook woke chose spoke broke froze
stole rode drove rose fell won hung led fed bled fled met shot lit hid bit slid spun dug stuck struck sung rung swung""".split())

def merge(ph):
    """Y followed by UW becomes the single YOO sound; AW (cow) gets its bank key."""
    out, i = [], 0
    while i < len(ph):
        if ph[i] == "Y" and i + 1 < len(ph) and ph[i + 1] == "UW":
            out.append("YUW"); i += 2
        elif ph[i] == "AW":
            out.append("AWD"); i += 1
        else:
            out.append(ph[i]); i += 1
    return out

def lcs(a, b):
    m = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a)):
        for j in range(len(b)):
            m[i + 1][j + 1] = m[i][j] + 1 if a[i] == b[j] else max(m[i][j + 1], m[i + 1][j])
    return m[-1][-1]

def options(key):
    opts = [(l, r, d, n) for (l, r, d, n) in BANK.get(key, [])]
    if not opts:
        l, r = PLAIN[key]; opts = [(l, r, 0, "")]
    return opts

REAL = {w for w in A.ENABLE if wordfreq.zipf_frequency(w, "en") >= 2.0}
use = Counter()          # how often each spelling has been used this year

def respell(word, keys, level):
    best = None
    for _ in range(400):
        units = [rng.choice(options(k)) for k in keys]
        enc = "".join(u[0] for u in units)
        if len(enc) > 14:
            continue
        overlap = lcs(enc, word.upper()) / len(word)
        mean = sum(u[2] for u in units) / len(units)
        score = 0
        score += max(0, overlap - 0.34) * 40                    # most letters must change
        score += 25 if enc == word.upper() else 0
        score += 25 if enc.lower() in REAL else 0               # a respelling must not itself be a real word
        score += abs(mean - TARGET[level]) * 6                  # match the day's level
        score += sum(use[(k, u[0], u[1])] for k, u in zip(keys, units)) * 0.22   # spread spellings across the year
        score += sum(1 for u in units if u[2] == 0) * 3         # plain spellings only when needed
        score += sum(10 for k, u in zip(keys, units) if use[(k, u[0], u[1])] >= 30 and len(options(k)) >= 4)  # cap any one trick
        score += 2 * (len(units) - len({u[1] for u in units}))  # no reference word twice in one puzzle
        if best is None or score < best[0]:
            best = (score, units, overlap, mean)
    return best

def level_for(c):
    n, s = len(c["word"]), c["sylls"]
    if n <= 4 and s == 1: return "Easy"
    if n <= 5 and s <= 2: return "Medium"
    if n <= 6: return "Hard"
    return "Fiendish"

def main():
    cands = [c for c in A.candidates() if c["word"] not in SKIP]
    # homophone index over every common dictionary word
    index = {}
    for w in A.ENABLE:
        if w in D and wordfreq.zipf_frequency(w, "en") >= 2.5:
            prons = {" ".join(A.strip(p)) for p in D[w]}
            for p in prons: index.setdefault(p, set()).add(w)

    by_level = {L: [] for L in TARGET}
    for c in sorted(cands, key=lambda c: -c["zipf"]):
        by_level[level_for(c)].append(c)
    need = Counter(PATTERN[i % 7] for i in range(N))
    pools = {}
    print({L: len(v) for L, v in by_level.items()})
    for L in TARGET:
        pool = by_level[L][: int(need[L] * 2.2)]         # the most common words of that level, with some slack
        rng.shuffle(pool)
        pools[L] = pool

    puzzles, seen_enc = [], set()
    for i in range(N):
        L = PATTERN[i % 7]
        while True:
            if not pools[L]:                             # level ran dry: borrow the longest words of the level below
                below = {"Fiendish": "Hard", "Hard": "Medium", "Medium": "Easy"}[L]
                pools[L] = sorted(pools[below], key=lambda c: len(c["word"]))[-5:]
                pools[below] = [c for c in pools[below] if c not in pools[L]]
            c = pools[L].pop()
            keys = merge(c["ph"])
            best = respell(c["word"], keys, L)
            if not best: continue                       # too long to respell in 14 letters
            score, units, overlap, mean = best
            enc = "".join(u[0] for u in units)
            if overlap <= 0.5 and enc.lower() not in REAL and enc not in seen_enc and not any(u[2] == 0 for u in units[:1]):
                break
        seen_enc.add(enc)
        for k, u in zip(keys, units): use[(k, u[0], u[1])] += 1
        # check: the units' sounds are exactly the answer's pronunciation
        sounds = [s for k in keys for s in CMU[k]]
        assert sounds == c["ph"], (c["word"], sounds, c["ph"])
        accept = sorted(w.upper() for w in index.get(" ".join(c["ph"]), ()) if w != c["word"])
        puzzles.append({
            "n": i + 1, "level": L, "enc": enc, "answer": c["word"].upper(),
            **({"accept": accept} if accept else {}),
            "units": [{"e": u[0], "s": SOUNDS[k][0], "ipa": SOUNDS[k][1], "ref": u[1], **({"note": u[3]} if u[3] else {})}
                      for k, u in zip(keys, units)],
            "_check": {"overlap": round(overlap, 2), "difficulty": round(mean, 2), "zipf": round(c["zipf"], 1)},
        })

    json.dump(puzzles, open("puzzles.json", "w"), indent=1, ensure_ascii=False)
    game = [{k: v for k, v in p.items() if not k.startswith("_") and k != "n"} for p in puzzles]
    with open("/home/claude/allomorph/www/games/decode/puzzles.js", "w") as f:
        f.write("// Decode: one puzzle per day for a year. Generated by content/decode/build.py; edit puzzles there.\n")
        f.write("window.DECODE_PUZZLES = [\n" + ",\n".join(json.dumps(p, ensure_ascii=False) for p in game) + "\n];\n")
    with open("review.csv", "w", newline="") as f:
        wr = csv.writer(f)
        wr.writerow(["#", "Level", "Respelled", "Answer", "Also accepted", "How it works"])
        for p in puzzles:
            wr.writerow([p["n"], p["level"], p["enc"], p["answer"], ", ".join(p.get("accept", [])),
                         " · ".join(f"{u['e']} = {u['s']} ({u['ref'].replace('[', '').replace(']', '')})" for u in p["units"])])
    print("puzzles:", len(puzzles), Counter(p["level"] for p in puzzles))
    print("spellings used:", len(use), "of", sum(len(v) for v in BANK.values()))
    print("plain spellings used:", sum(1 for p in puzzles for u in p["units"] if (u["e"], u["ref"]) in {(l, r) for l, r in PLAIN.values()}))
    print("most used:", [(f"{l}={k}({r})", n) for (k, l, r), n in use.most_common(12)])
    print("mean overlap:", round(sum(p["_check"]["overlap"] for p in puzzles) / N, 2))

if __name__ == "__main__":
    main()
