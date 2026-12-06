"""Search for palindromic word sequences over common words (a drafting aid for Mirror batches).
Grows the sentence from both ends; an 'overhang' holds letters one side has that the other hasn't matched yet.
Stops when the overhang is itself a palindrome (it becomes the middle). Prints candidates for hand-picking."""
import sys, random, wordfreq
from collections import defaultdict
sys.path.insert(0, "/home/claude/allomorph/content/decode")
from answers import ENABLE
TWO = "a i an am as at be by do go he if in is it me my no of oh on or so to up us we".split()
z = lambda w: wordfreq.zipf_frequency(w, "en")
VOC = [w for w in wordfreq.top_n_list("en", int(sys.argv[1]) if len(sys.argv) > 1 else 3000)
       if w.isalpha() and w.islower() and (w in ENABLE or w in TWO) and (len(w) > 1 or w in ("a", "i"))]
VOC = list(dict.fromkeys(VOC))
fwd_pre, rev_pre = defaultdict(list), defaultdict(list)
for w in VOC:
    for k in range(1, len(w) + 1): fwd_pre[w[:k]].append(w); rev_pre[w[::-1][:k]].append(w)
fwd_set, rev_set = set(VOC), {w[::-1]: w for w in VOC}
ispal = lambda s: s == s[::-1]
out = set()
rng = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
MAXW = int(sys.argv[2]) if len(sys.argv) > 2 else 8
budget = [0]
def dfs(left, right, side, over):
    budget[0] += 1
    if budget[0] > 4_000_000: return
    n = len(left) + len(right)
    if ispal(over) and len(left) >= 1 and len(right) >= 1 and n >= 6:
        out.add(" ".join(left + right[::-1]))
    if n >= MAXW: return
    if side == "L":            # left letters `over` wait for right words (read backwards)
        cands = []
        for k in range(1, len(over) + 1):
            if over[:k][::-1] in fwd_set: cands.append((over[:k][::-1], "L", over[k:]))
        for w in rev_pre.get(over, []):
            r = w[::-1]
            if len(r) > len(over): cands.append((w, "R", r[len(over):]))
        rng.shuffle(cands)
        for w, s, o in cands[:6]: dfs(left, right + [w], s if o else "L", o)
    else:                      # right letters (in reading order from the middle) wait for left words
        cands = []
        for k in range(1, len(over) + 1):
            if over[:k] in fwd_set: cands.append((over[:k], "R", over[k:]))
        for w in fwd_pre.get(over, []):
            if len(w) > len(over): cands.append((w, "L", w[len(over):]))
        rng.shuffle(cands)
        for w, s, o in cands[:6]: dfs(left + [w], right, s if o else "R", o)
starts = VOC[:]
rng.shuffle(starts)
for w in starts:
    if budget[0] > 4_000_000: break
    dfs([w], [], "L", w)
for s in sorted(out, key=lambda s: -sum(z(x) for x in s.split()) / len(s.split())):
    print(s)
