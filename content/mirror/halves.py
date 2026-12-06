"""Given meaningful left halves, find right halves that complete a palindrome (a drafting aid).
For each left half and each middle option, the right half must be the left's letters reversed; it is split into
common words (best splits first). Usage: python3 halves.py < lefts.txt"""
import sys, re, wordfreq
from functools import lru_cache
sys.path.insert(0, "/home/claude/allomorph/content/decode")
from answers import ENABLE
TWO = set("a i an am as at be by do go he if in is it me my no of oh on or so to up us we ma pa ye yo ah ha eh".split())
z = lambda w: wordfreq.zipf_frequency(w, "en")
W = {w for w in ENABLE if z(w) >= 3.0 and len(w) > 1} | TWO
MIDS = ["", "<", "a", "i", "did", "eye", "noon", "level", "sees", "a nun a", "a did a", "i did i", "o", "wow", "deed", "refer"]
@lru_cache(None)
def seg(s):
    """Best splits of s into words: list of (score, words)."""
    if not s: return [(0.0, ())]
    res = []
    for k in range(min(len(s), 12), 0, -1):
        w = s[:k]
        if w in W:
            for sc, rest in seg(s[k:])[:3]:
                res.append((sc + z(w) - 2.2, (w,) + rest))   # fewer, more common words score higher
    res.sort(key=lambda x: -x[0])
    return res[:4]
for line in sys.stdin:
    left = line.strip()
    if not left: continue
    L = re.sub("[^a-z]", "", left.lower())
    shown = []
    for m in MIDS:
        if m == "<": core, right = "", L[:-1][::-1]; mid = ""      # middle letter = left's last letter
        else: core = re.sub("[^a-z]", "", m); right = L[::-1]; mid = m
        for sc, ws in seg(right)[:2]:
            full = L + core + "".join(ws)
            assert full == full[::-1]
            shown.append((sc / max(1, len(ws)), f"{left} {mid + ' ' if mid else ''}{' '.join(ws)}" + ("   [shared middle letter]" if m == "<" else "")))
    shown.sort(key=lambda x: -x[0])
    for sc, s in shown[:3]: print(f"{sc:5.2f}  {s}")
    print()
