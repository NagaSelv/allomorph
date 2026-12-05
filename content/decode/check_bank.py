"""Check every bank entry: the reference word exists in CMUdict, its bracketed letters are in the word,
and its pronunciation contains the sound. Prints anything doubtful."""
import re, cmudict
from bank import BANK, PLAIN, CMU, SOUNDS

D = cmudict.dict()
strip = lambda ph: [re.sub(r"\d", "", p) for p in ph]

def check(key, letters, ref):
    word = ref.replace("[", "").replace("]", "").lower()
    m = re.search(r"\[([^\]]+)\]", ref)
    probs = []
    if not m or m.group(1).upper() != letters:
        probs.append(f"bracket {m.group(1) if m else None} != {letters}")
    prons = D.get(word)
    if not prons:
        return probs + [f"{word} not in CMUdict"]
    need = CMU[key]
    ok = any(" ".join(need) in " ".join(strip(p)) for p in prons)
    if not ok:
        probs.append(f"{word} {[' '.join(strip(p)) for p in prons]} lacks {' '.join(need)}")
    return probs

bad = 0
for key, entries in BANK.items():
    assert key in SOUNDS, key
    for letters, ref, diff, note in entries:
        for p in check(key, letters, ref):
            bad += 1; print(f"{key:4} {letters:5} {ref:16} {p}")
for key, (letters, ref) in PLAIN.items():
    for p in check(key, letters, ref):
        bad += 1; print(f"PLAIN {key:4} {letters:5} {ref:16} {p}")
print("entries:", sum(len(v) for v in BANK.values()), "problems:", bad)
