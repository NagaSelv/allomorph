"""Mirror: choose blanks for each candidate so the puzzle has exactly one fair answer.

Rules (agreed 5 Dec):
- The puzzle is shown as letters with blanks. A word pair is shown as COMMON ⇄ MIRROR; a sentence as itself.
- Blanks come in twin sets: letter i and letter n-1-i are always hidden together (one unknown, two places).
- Exactly one fill made of real words. Rival fills only count if every word they change is a fairly common word
  (zipf >= 2.0) or a two-letter word, so obscure dictionary entries (GIEN) don't block good puzzles.
- Names and other non-dictionary words are never blanked.
- Level = share of letters hidden: Easy ~1/3, Medium ~1/2, Hard ~2/3, Fiendish ~4/5 (never all of it).
"""
import csv, re, random, sys
from functools import lru_cache
sys.path.insert(0, "/home/claude/allomorph/content/decode")
from answers import ENABLE
import wordfreq

TWO = set("a i an am as at be by do go he hi if in is it me my no of oh on or so to up us we ma pa ye yo ah ha eh o".split())
CONTRACT = {"im": "i'm", "dont": "don't", "wont": "won't", "tis": "'tis"}
z = lambda w: wordfreq.zipf_frequency(w, "en")
RIVAL = {w for w in ENABLE if z(w) >= 2.0} | TWO
BYLEN, IDX = {}, {}
for w in RIVAL:
    BYLEN.setdefault(len(w), set()).add(w)
    for i, ch in enumerate(w): IDX.setdefault((len(w), i, ch), set()).add(w)
def matching(length, fixed):
    """Words of this length with the given fixed letters {pos: ch}."""
    sets = sorted((IDX.get((length, i, ch), set()) for i, ch in fixed.items()), key=len)
    if not sets: return BYLEN.get(length, set())
    out = set(sets[0])
    for t in sets[1:]: out &= t
    return out
MAXANS = int(__import__("os").environ.get("MAXANS", "1"))
# Letter bank (6 Dec): the keys are the missing letters (one per twin pair) plus decoys on harder days, and a fill must
# fit the bank. Shares hidden stay where they were before the bank (a step up cost ~25 puzzles and made it harder again).
LEVELS = {"Easy": (0.20, 0.70), "Medium": (0.42, 0.56), "Hard": (0.56, 0.70), "Fiendish": (0.70, 0.86)}
# Decoys at every level (6 Dec): Easy 2, Medium 2, Hard 3, Fiendish 3. They are "tempting" letters where possible:
# letters that would make one of the words real on its own (BU__ ⇄ __UB: T, for BUST), so a decoy is never an
# obvious throwaway. Random common letters only fill in when there are too few tempting ones.
DECOYS = {"Easy": 2, "Medium": 2, "Hard": 3, "Fiendish": 3}
MIN_GROUPS = {"Easy": 2, "Medium": 3, "Hard": 3, "Fiendish": 4}
DECOY_POOL = "EEEAAIIOOUTTNNSSRRLLDDHCMPGBYWFK"

def tokens(item):
    """Words as (letters, start, blankable) over the item's letter string."""
    out, pos = [], 0
    for i, m in enumerate(re.finditer(r"[A-Za-z][A-Za-z'.]*", item)):
        raw = m.group(); w = re.sub("[^a-z]", "", raw.lower())
        if not w: continue
        name = raw[0].isupper() and i > 0 and raw.lower() not in ("i", "i'm") and not item[:m.start()].rstrip().endswith(("?", "!", "."))
        if raw in ("NASA", "UFO", "U.S.", "E.T.", "Mr.", "Dr."): name = True
        ok = not name and (w in ENABLE or w in TWO or w in CONTRACT)
        out.append((w, pos, ok)); pos += len(w)
    return out

def count_fills(L, toks, groups, cap=2, bank=None, collect=None):
    """Count assignments of one letter per twin group so every word touching a blank is in RIVAL (answer's own words allowed)."""
    gid = {}
    for g, (i, j) in enumerate(groups): gid[i] = g; gid[j] = g
    words = []
    for w, s, _ in toks:
        idx = list(range(s, s + len(w)))
        if not any(i in gid for i in idx): continue
        pat = [(gid.get(i), L[i]) for i in idx]
        cands = matching(len(w), {k: f for k, (g, f) in enumerate(pat) if g is None}) | {w}
        good = []
        for c in cands:
            bind, ok = {}, True
            for ch, (g, fixed) in zip(c, pat):
                if g is None:
                    if ch != fixed: ok = False; break
                elif bind.setdefault(g, ch) != ch: ok = False; break
            if ok: good.append(bind)
        words.append((good, {g for g, _ in pat if g is not None}))
    # dynamic ordering + forward checking; a node budget treats very open puzzles as not unique (reject)
    from collections import Counter
    found, nodes = 0, 0
    def fits(asg):
        # The bank is a set of distinct letters and tiles can be reused (6 Dec), so a fill only has to use bank letters.
        if bank is None: return True
        return all(ch in bank for ch in asg.values())
    def rec(rest, asg):
        nonlocal found, nodes
        nodes += 1
        if found >= cap or nodes > 20000: return
        if not rest:
            found += 1
            if collect is not None: collect.append(dict(asg))
            return
        live = []
        for good, gs in rest:
            g2 = [b for b in good if all(asg.get(g, ch) == ch for g, ch in b.items()) and fits({**asg, **b})]
            if not g2: return
            live.append((g2, gs))
        live.sort(key=lambda x: len(x[0]))
        (first, _), others = live[0], live[1:]
        for b in first:
            rec(others, {**asg, **b})
            if found >= cap or nodes > 20000: return
    rec(words, {})
    return found if nodes <= 20000 else cap

def tempting(L, toks, chosen, k, rng):
    """k decoy letters, preferring ones that make a single word real (ignoring the twin link to the other side)."""
    from collections import Counter
    blank = {i for g in chosen for i in g}
    pull = Counter()
    for w, s, ok in toks:
        idx = [i for i in range(s, s + len(w)) if i in blank]
        if not idx: continue
        fixed = {i - s: L[i] for i in range(s, s + len(w)) if i not in blank}
        for c in matching(len(w), fixed):
            if c == w: continue
            for i in idx:
                ch = c[i - s]
                if ch != L[i]: pull[ch] += 1
    answer = {L[i] for i, j in chosen}
    pool = [ch for ch, _ in pull.most_common(10) if ch not in answer]
    rng.shuffle(pool)
    out = pool[:k]
    spare = [c for c in dict.fromkeys(DECOY_POOL) if c not in answer and c not in out]
    rng.shuffle(spare)
    while len(out) < k: out.append(spare.pop())
    return "".join(out)

def try_level(item, lvl, rng, tries=150):
    toks = tokens(item)
    L = "".join(w for w, _, _ in toks); n = len(L)
    blankable = set()
    for w, s, ok in toks:
        if ok: blankable |= set(range(s, s + len(w)))
    groups = sorted({(min(i, n - 1 - i), max(i, n - 1 - i)) for i in blankable if (n - 1 - i) in blankable and i != n - 1 - i})
    if not groups: return None
    lo, hi = LEVELS[lvl]
    best = None
    for t in range(tries):
        # mostly whole words (with their twins); some scattered letters
        rng.shuffle(groups)
        chosen, hidden = [], 0
        order = groups[:]
        if rng.random() < 0.6:
            w, s, ok = rng.choice([x for x in toks if x[2]])
            word_groups = [g for g in groups if s <= g[0] < s + len(w) or s <= g[1] < s + len(w)]
            order = word_groups + [g for g in groups if g not in word_groups]
        for g in order:
            if hidden / n >= lo and len(chosen) >= MIN_GROUPS[lvl]: break
            chosen.append(g); hidden += 2
        frac = hidden / n
        if not (lo <= frac <= hi) or hidden >= n or len(chosen) < MIN_GROUPS[lvl]: continue
        from collections import Counter
        decoys = tempting(L, toks, chosen, DECOYS[lvl], rng)
        bank = {L[i] for i, j in chosen} | set(decoys)
        k = count_fills(L, toks, chosen, cap=MAXANS + 1, bank=bank)
        if 1 <= k <= MAXANS:
            return sorted(i for g in chosen for i in g), round(frac, 2), k, decoys
    return None

if __name__ == "__main__":
    rng = random.Random(7)
    rows = [r for r in csv.DictReader(open("/home/claude/allomorph/content/mirror/candidates.csv")) if r["status"] != "cut"]
    res = []
    for r in rows:
        item = f'{r["item"].lower()} {r["mirror"].lower()}' if r["type"] == "pair" else r["item"]
        feas = {}
        for lvl in LEVELS:
            got = try_level(item, lvl, rng, tries=60)
            if got: feas[lvl] = got
        res.append((r, item, feas))
    import json
    json.dump([{"type": r["type"], "status": r["status"], "item": item, "note": r["note"],
                "levels": {k: v[0] for k, v in f.items()}, "answers": {k: v[2] for k, v in f.items()}, "decoys": {k: v[3] for k, v in f.items()}} for r, item, f in res],
              open("/home/claude/allomorph/content/mirror/blanks.json", "w"))
    from collections import Counter
    for t in ["pair", "palindrome word", "sentence"]:
        sub = [x for x in res if x[0]["type"] == t]
        ok = [x for x in sub if x[2]]
        c = Counter(l for x in ok for l in x[2])
        print(f"{t:16} {len(ok):3}/{len(sub):3} usable | keep usable {sum(1 for x in ok if x[0]['status']=='keep'):3} | by level {dict(c)}")
    ok = [x for x in res if x[2]]
    print("TOTAL usable", len(ok), "| keep only", sum(1 for x in ok if x[0]["status"] == "keep"))
