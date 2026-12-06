"""Append a batch of cases (a Python list in a file) to cases.json, then rebuild. Usage: python3 add.py batch.py"""
import json, sys
E = lambda w: f"Etymonline, “{w}”"
def C(word,pos,level,era,route,orig,roots,meaning,journey,fact,stmt,ans,expl,src=None,batch=None):
    return dict(word=word,pos=pos,level=level,era=era,route=route,originalSense=orig,roots=roots,meaning=meaning,journey=journey,fact=fact,myth=dict(statement=stmt,answer=ans,explanation=expl),source=src or E(word.lower()),batch=batch)
ns = {"C": C, "E": E}
exec(open(sys.argv[1]).read(), ns)
BATCH = ns["BATCH"]; new = ns["NEW"]
for k in new: k["batch"] = BATCH
cases = json.load(open("cases.json"))
have = {k["word"] for k in cases}
added = [k for k in new if k["word"] not in have]
cases += added
json.dump(cases, open("cases.json", "w"), ensure_ascii=False, indent=1)
print("added", len(added), "-> total", len(cases), "| skipped dupes:", [k["word"] for k in new if k["word"] in have])
