"""Owner-only review page for Mirror's year: each day drawn as in the game (blanks, letter bank, level),
answer behind a tap, and flags to mark days to swap. Writes /home/claude/review/mirror-review.html (not in git)."""
import json, re, base64, csv, html, os
ROOT = "/home/claude/allomorph"
src = open(f"{ROOT}/www/games/mirror/puzzles.js").read()
KEY = json.loads(re.search(r"MIRROR_KEY = (\[.*?\]);", src).group(1))
days = json.loads(re.search(r"MIRROR_PUZZLES = (\[.*\]);", src, re.S).group(1))
unpack = lambda s: bytes(b ^ KEY[i % len(KEY)] for i, b in enumerate(base64.b64decode(s))).decode()
rows = list(csv.DictReader(open(f"{ROOT}/content/mirror/review.csv")))
out = []
for n, (d, r) in enumerate(zip(days, rows), 1):
    out.append({"n": n, "level": d["level"], "kind": d["k"], "text": unpack(d["t"]), "b": d["b"],
                "bank": unpack(d["bank"]).upper(), "acc": [unpack(a).upper() for a in d["a"]],
                "status": r["status"], "note": r["note"]})
data = json.dumps(out)
page = open(f"{ROOT}/content/mirror/review_template.html").read().replace("/*DATA*/[]", data)
os.makedirs("/home/claude/review", exist_ok=True)
open("/home/claude/review/mirror-review.html", "w").write(page)
print(len(out), "days")
