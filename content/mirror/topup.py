import json, random, os, sys
os.environ["MAXANS"] = "1"
sys.path.insert(0, ".")
import blanks as B
rng = random.Random(7)
d = json.load(open("blanks1.json"))
added = 0
for x in d:
    if x["status"] == "cut" or x["type"] == "palindrome word": continue
    for lvl in ("Medium", "Hard", "Fiendish"):
        if lvl in x["levels"]: continue
        got = B.try_level(x["item"], lvl, rng, tries=250)
        if got:
            x["levels"][lvl] = got[0]; x.setdefault("answers", {})[lvl] = got[2]; x.setdefault("decoys", {})[lvl] = got[3]; added += 1
json.dump(d, open("blanks1.json", "w"))
print("added level options:", added)
