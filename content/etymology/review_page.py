"""Owner-only review page for Etymology Detective: each day as players see it (free context and original sense),
hints and answer behind taps, flags kept per word. Writes /home/claude/review/etymology-review.html (not in git)."""
import json, csv, os
ROOT = "/home/claude/allomorph"
cases = {k["word"]: k for k in json.load(open(f"{ROOT}/content/etymology/cases.json"))}
rows = list(csv.DictReader(open(f"{ROOT}/content/etymology/review.csv")))
data = [dict(n=int(r["no"]), **cases[r["word"]]) for r in rows]
page = open(f"{ROOT}/content/etymology/review_template.html").read().replace("/*DATA*/[]", json.dumps(data, ensure_ascii=False))
os.makedirs("/home/claude/review", exist_ok=True)
open("/home/claude/review/etymology-review.html", "w").write(page)
print(len(data), "days")
