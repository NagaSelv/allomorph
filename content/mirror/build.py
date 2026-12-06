"""Build Mirror's year list from candidates + blank sets (blanks.py output).

Run blanks.py twice first: MAXANS=1 -> blanks1.json, MAXANS=3 -> blanks3.json (about 10 minutes each).
Letter bank: the keys are the missing letters (one per twin pair), plus decoys on Hard (1) and Fiendish (2).
Rule: one answer from Medium up; Easy days may accept up to 3 fills (all accepted, the first is "the" answer).
Levels follow the weekly pattern; scarce levels are filled first. Items are used once.
Outputs www/games/mirror/puzzles.js (text and accepted fills packed) and content/mirror/review.csv (owner-only).
"""
import json, csv, base64, random, re, sys
sys.path.insert(0, ".")
import blanks as B

ROOT = "/home/claude/allomorph"
one = json.load(open("blanks1.json")); three = json.load(open("blanks3.json"))
rng = random.Random(20261206)

def fills(item, bl, decoys="", cap=3):
    """All fills of the blank set that fit the letter bank and whose words are all real, the item's own fill first."""
    from collections import Counter
    toks = B.tokens(item); L = "".join(w for w, _, _ in toks); n = len(L)
    groups = sorted({(min(i, n - 1 - i), max(i, n - 1 - i)) for i in bl})
    bank = Counter(L[i] for i, j in groups) + Counter(decoys)
    got = []
    B.count_fills(L, toks, groups, cap=cap + 1, bank=bank, collect=got)
    out = []
    for asg in got:
        s = list(L)
        for g, (i, j) in enumerate(groups): s[i] = s[j] = asg[g]
        out.append("".join(s))
    out = sorted(set(out), key=lambda s: s != L)
    assert out and out[0] == L, (item, out)
    return out, "".join(L[i] for i, j in groups) + decoys

items = []
for a, b in zip(one, three):
    lv = {k: v for k, v in a["levels"].items() if k != "Easy"}
    dc = {k: a["decoys"][k] for k in lv}
    # Easy prefers a one-answer blank set too (decoys on Easy made many 3-answer sets, often with weak extras like
    # BEN/NEB); a set with up to 3 answers is only the fallback.
    if "Easy" in a["levels"]: lv["Easy"] = a["levels"]["Easy"]; dc["Easy"] = a["decoys"]["Easy"]
    elif "Easy" in b["levels"]: lv["Easy"] = b["levels"]["Easy"]; dc["Easy"] = b["decoys"]["Easy"]
    if lv: items.append({**a, "levels": lv, "decoys": dc})

# Mirror has its own week (decided 6 Dec): one Hard day traded for an Easy one, since hard-blankable content is scarce.
PATTERN = ["Easy", "Easy", "Easy", "Medium", "Medium", "Hard", "Fiendish"]
need = {l: sum(1 for d in range(365) if PATTERN[d % 7] == l) for l in set(PATTERN)}
# Fill as many days as possible: a bipartite matching of items to level slots (augmenting paths),
# trying strong items before weak ones.
order = sorted(range(len(items)), key=lambda i: (items[i]["status"] != "keep", rng.random()))
# When content runs short, spread the shortfall evenly across the levels above Easy (caps in proportion to need).
above = sum(1 for x in items if any(l in x["levels"] for l in ("Medium", "Hard", "Fiendish")))
hard_need = need["Medium"] + need["Hard"] + need["Fiendish"]
cap = dict(need)
if above < hard_need:
    for l in ("Medium", "Hard", "Fiendish"): cap[l] = round(need[l] * above / hard_need)
slots = [(l, k) for l in need for k in range(cap[l])]
by_level = {l: [si for si, (ll, _) in enumerate(slots) if ll == l] for l in need}
owner = {}                                     # slot index -> item
def place(i, seen):
    for lvl in sorted(items[i]["levels"], key=["Fiendish", "Hard", "Medium", "Easy"].index):   # scarce levels first
        for si in by_level[lvl]:
            if si in seen: continue
            seen.add(si)
            if si not in owner or place(owner[si], seen):
                owner[si] = i; return True
    return False
for i in order: place(i, set())
holders = {l: [owner[si] for si in by_level[l] if si in owner] for l in need}
by_level = by_level
pool = {l: holders[l][:] for l in need}
for l in pool: rng.shuffle(pool[l])
short = {l: need[l] - len(pool[l]) for l in need}
print("items:", len(items), "| per level got:", {l: len(pool[l]) for l in pool}, "| short:", short)

KEY = [0x3c, 0xa7, 0x19, 0x6e, 0xd2, 0x44, 0x8b]
pack = lambda s: base64.b64encode(s.encode("utf-8")).decode() if False else base64.b64encode(bytes(b ^ KEY[i % len(KEY)] for i, b in enumerate(s.encode("utf-8")))).decode()
sched = []
for d in range(365):
    lvl = PATTERN[d % 7]
    if not pool[lvl]: continue          # shortfall: the day is left out until more content is written
    sched.append((pool[lvl].pop(), lvl))
# Spacing: a sentence that reuses a word pair's two words (or has its letters) stays at least 45 days from that
# pair's day, so the pair doesn't hand over the sentence. Swap within the same level until clear.
def pair_of(note):
    m = re.search(r"(?:uses pair|same letters as pair) ([A-Z]+)/([A-Z]+)", note or "")
    return f"{m.group(1).lower()} {m.group(2).lower()}" if m else None
def conflicts(order):
    where = {items[i]["item"]: d for d, (i, _) in enumerate(order)}
    bad = []
    for d, (i, lvl) in enumerate(order):
        pr = pair_of(items[i]["note"])
        if pr and pr in where and abs(where[pr] - d) < 45: bad.append(d)
    return bad
for _ in range(200):
    bad = conflicts(sched)
    if not bad: break
    d = bad[0]; lvl = sched[d][1]
    for e in rng.sample(range(len(sched)), len(sched)):
        if e != d and sched[e][1] == lvl:
            sched[d], sched[e] = sched[e], sched[d]
            if len(conflicts(sched)) < len(bad): break
            sched[d], sched[e] = sched[e], sched[d]
print("spacing conflicts left:", len(conflicts(sched)))
days, rows = [], []
for i, lvl in sched:
    x = items[i]
    bl = x["levels"][lvl]; acc, bank = fills(x["item"], set(bl), x["decoys"][lvl])
    if lvl != "Easy": assert len(acc) == 1, (x["item"], acc)
    bank = "".join(rng.sample(bank.upper(), len(bank)))
    days.append({"k": x["type"], "t": pack(x["item"]), "b": bl, "a": [pack(s) for s in acc], "bank": pack(bank), "level": lvl})
    rows.append([len(days), lvl, x["type"], x["item"], len(bl) // 2, bank, " / ".join(acc[1:]), x["status"], x["note"]])
js = ("// Mirror: one puzzle per day. Generated by content/mirror/build.py.\n"
      "// k = pair | palindrome word | sentence; t = the item (packed); b = blank letter positions (twins together);\n"
      "// a = accepted fills as letter strings (packed, first = the item); bank = the letter keys, decoys included (packed);\n// level = weekly difficulty.\n"
      f"window.MIRROR_KEY = {json.dumps(KEY)};\n"
      "window.MIRROR_PUZZLES = [\n" + ",\n".join(json.dumps(x) for x in days) + "\n];\n")
import os; os.makedirs(f"{ROOT}/www/games/mirror", exist_ok=True)
open(f"{ROOT}/www/games/mirror/puzzles.js", "w").write(js)
with open("review.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["no", "level", "type", "item", "blank pairs", "letter bank", "also accepted", "status", "note"]); w.writerows(rows)
print("days written:", len(days))
