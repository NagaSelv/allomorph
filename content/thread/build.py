"""Build Thread's year of words for Allomorph.

Reads the owner-only answer lists from the private Limina repo (thread-game/data) and writes
www/games/thread/data.js with the answers PACKED (XOR + base64, as in the web Thread), because this repo is public.
Never commit the source lists or print the answers.

Allomorph's year is taken from the FAR END of the web Thread's weekday and weekend lists (the web schedule starts
at the front), so the app and the website don't share words for years. Weekends (Sat, Sun) use the harder list.

Usage: python3 build.py [path to limina/thread-game]   (default /home/claude/limina/thread-game)
"""
import base64, json, os, random, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/limina/thread-game"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "www", "games", "thread", "data.js")
N_WD, N_WE = 262, 105          # a year: 52 weeks × 5 weekdays (+2 spare), 52 weekends × 2 (+1 spare)

S = json.load(open(os.path.join(SRC, "data", "schedule.json")))
F = json.load(open(os.path.join(SRC, "data", "field.json")))
L = json.load(open(os.path.join(SRC, "data", "lists.json")))
assert len(S["weekday"]) >= N_WD and len(S["weekend"]) >= N_WE

wd, fwd = S["weekday"][-N_WD:][::-1], F["weekday"][-N_WD:][::-1]
we, fwe = S["weekend"][-N_WE:][::-1], F["weekend"][-N_WE:][::-1]
answers = wd + we
assert all(len(w) == 6 and w.isalpha() for w in answers) and len(set(answers)) == len(answers)

K = [random.Random(20261205 + i).randrange(1, 255) for i in range(13)]
pack = lambda ws: base64.b64encode(bytes(ord(c) ^ K[i % len(K)] for i, c in enumerate("".join(ws).upper()))).decode()
guess = sorted(set(w.upper() for w in L["guess"]) | set(w.upper() for w in answers))

data = dict(k=K, wd=pack(wd), we=pack(we), fwd="|".join(fwd), fwe="|".join(fwe), guess=" ".join(guess))
with open(OUT, "w") as f:
    f.write("// Thread: a year of words for Allomorph, packed (see content/thread/build.py). Do not unpack in public.\n")
    f.write("window.THREAD_DATA = " + json.dumps(data, separators=(",", ":")) + ";\n")
print(f"thread data: {len(wd)} weekday + {len(we)} weekend words, {len(guess)} valid guesses → {os.path.relpath(OUT)}")
