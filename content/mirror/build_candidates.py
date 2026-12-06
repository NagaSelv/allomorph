"""Mirror: candidate list (word pairs, palindrome words, palindrome sentences) with a count against 365.
Status: keep = good as is; maybe = usable but weak (obscure mirror, a name, long or odd); cut = shown for the record.
A two-word phrase made of a pair (DRAB BARD) counts once: it's either a pair day or a sentence day."""
import re, csv, sys
sys.path.insert(0, "/home/claude/allomorph/content/decode")
from answers import ENABLE

# 1. Word pairs: the curated 147 (claude/mirror-words-pairs.md) plus later additions. common/mirror.
OLD = """STRESSED/DESSERTS REWARD/DRAWER DENIM/MINED LIVED/DEVIL PARTS/STRAP SNAPS/SPANS STOPS/SPOTS AVID/DIVA BATS/STAB DEER/REED
DRAW/WARD EDIT/TIDE FLOW/WOLF KEEP/PEEK LAID/DIAL LIVE/EVIL MAPS/SPAM MART/TRAM MOOD/DOOM NUTS/STUN PART/TRAP POOL/LOOP RAIL/LIAR
ROOM/MOOR SLAP/PALS SNAP/PANS SPOT/TOPS STAR/RATS STEP/PETS STOP/POTS SWAP/PAWS TAPS/SPAT TIPS/SPIT TOOL/LOOT ARE/ERA BAD/DAB
BAT/TAB BUD/DUB BUS/SUB BUT/TUB DOC/COD DON/NOD GAL/LAG GOD/DOG GUM/MUG GUT/TUG LAP/PAL LEG/GEL MAD/DAM MID/DIM NOT/TON NOW/WON
PAN/NAP PAR/RAP PIN/NIP RAM/MAR RAT/TAR TAP/PAT TEN/NET TIP/PIT TOP/POT WAR/RAW WAS/SAW WED/DEW DELIVER/REVILED DIAPER/REPAID
SPACER/RECAPS LACED/DECAL LEVER/REVEL LOOPS/SPOOL POOLS/SLOOP RECAP/PACER REGAL/LAGER REPEL/LEPER SLEEP/PEELS SMART/TRAMS
STINK/KNITS STRAW/WARTS TIMER/REMIT TUBER/REBUT AGAR/RAGA BARD/DRAB BRAG/GARB BUNS/SNUB DEEP/PEED DOOR/ROOD DUAL/LAUD EMIR/RIME
GALS/SLAG GOLF/FLOG GUNS/SNUG KEEL/LEEK OGRE/ERGO PINS/SNIP PLUG/GULP RAPS/SPAR REEL/LEER SCAM/MACS SEEP/PEES SMUG/GUMS SORE/EROS
SPAN/NAPS SPAS/SAPS SPIN/NIPS TARP/PRAT TIME/EMIT TONS/SNOT TROT/TORT TUBA/ABUT BAG/GAB BAN/NAB BIN/NIB BOG/GOB GAS/SAG LEE/EEL
MAY/YAM PAY/YAP RUB/BUR SUP/PUS TIN/NIT WAY/YAW NAMETAG/GATEMAN ANIMAL/LAMINA DENIER/REINED REDRAW/WARDER RETOOL/LOOTER
SPOOLS/SLOOPS SPOONS/SNOOPS STEELS/SLEETS TENNER/RENNET DEBUT/TUBED PORTS/STROP SLEEK/KEELS SPEED/DEEPS SPINS/SNIPS STOOL/LOOTS
TARPS/SPRAT BULB/BLUB KNOB/BONK MEET/TEEM SLIM/MILS STEW/WETS SWOT/TOWS TANG/GNAT TINS/SNIT YARD/DRAY GOT/TOG""".split()
ADDED = """KNOW/WONK DRAWS/SWARD SPORTS/STROPS TIMED/DEMIT SECRET/TERCES FACED/DECAF IRON/NORI FIRES/SERIF PUPILS/SLIPUP
HOOP/POOH RAJA/AJAR OHM/MHO DEEM/MEED LAIR/RIAL SWAM/MAWS GRUB/BURG JAR/RAJ DUO/OUD LAD/DAL ROT/TOR BUN/NUB MAC/CAM""".split()
CUT_PAIRS = {"DEEP/PEED", "SEEP/PEES", "SUP/PUS", "TARP/PRAT", "GALS/SLAG", "SCAM/MACS", "SPAS/SAPS", "GUNS/SNUG", "SLIM/MILS", "TUBER/REBUT", "SPACER/RECAPS"}
MAYBE_PAIRS = {"SWOT/TOWS", "TENNER/RENNET", "DENIER/REINED", "STEELS/SLEETS", "AGAR/RAGA", "EMIR/RIME", "OHM/MHO", "DUO/OUD",
               "RUB/BUR", "LEE/EEL", "GOT/TOG", "SECRET/TERCES", "RAJA/AJAR", "TONS/SNOT", "LAD/DAL", "MAC/CAM", "STOOL/LOOTS", "DEEM/MEED", "LAIR/RIAL"}

# 2. Palindrome words (clueable, everyday or nearly)
PAL_KEEP = "LEVEL RADAR REFER CIVIC NOON DEED MADAM ROTOR KAYAK TENET SOLOS STATS SAGAS REDDER DEIFIED ROTATOR PEEP TOOT EYE EWE WOW NUN PUP GAG BIB TOT GIG SEES EVE".split()
PAL_MAYBE = "KOOK POP DAD".split()

# 3. Sentences: (text, status, note)
S = [[x.strip() for x in l.split("|")] for l in """A man, a plan, a canal: Panama! | keep | classic (Leigh Mercer)
Never odd or even. | keep | classic
Was it a car or a cat I saw? | keep | classic
Step on no pets. | keep | classic
No lemon, no melon. | keep | classic
Madam, I'm Adam. | keep | classic
Able was I ere I saw Elba. | keep | classic (Napoleon)
A Santa at NASA. | keep |
Taco cat. | keep |
Do geese see God? | keep |
Rise to vote, sir. | keep |
Don't nod. | keep |
Mr. Owl ate my metal worm. | keep |
Go hang a salami, I'm a lasagna hog. | keep |
Was it a rat I saw? | keep |
Eva, can I see bees in a cave? | keep |
Yo, banana boy! | keep |
Too hot to hoot. | keep |
Top spot. | keep |
Stack cats. | keep |
Live not on evil. | keep |
Borrow or rob? | keep |
We panic in a pew. | keep |
Won't lovers revolt now? | keep |
Ma is a nun, as I am. | keep |
Nurses run. | keep |
Red roses run no risk, sir, on Nurse's order. | keep |
Some men interpret nine memos. | keep |
Senile felines. | keep |
Never a foot too far, even. | keep |
A nut for a jar of tuna. | keep |
Sit on a potato pan, Otis. | keep |
Cigar? Toss it in a can, it is so tragic. | keep |
Wonton? Not now. | keep |
Rats live on no evil star. | keep |
Niagara, O roar again! | keep |
Name now one man. | keep |
Now I won. | keep |
Oh, cameras are macho. | keep |
Pa's a sap. | maybe | thin
Put it up. | keep |
Race fast, safe car. | keep |
So many dynamos! | keep |
UFO tofu. | keep |
We few. | maybe | thin
Wet stew. | keep |
Yawn a more Roman way. | keep |
Ten animals I slam in a net. | keep |
No trace; not one carton. | keep |
Drawn onward. | keep |
Naomi, did I moan? | keep |
Oozy rat in a sanitary zoo. | keep |
Mr. Alarm. | maybe | thin
Reviled did I live, said I, as evil I did deliver. | maybe | long
Seven eves. | keep |
Stressed? No tips? Spit on desserts! | keep |
Rise, sir. | maybe | thin
No, it is opposition. | keep |
Ana, nab a banana. | keep |
Gold log. | keep |
Lager, sir, is regal. | keep |
Sir, I demand, I am a maid named Iris. | keep |
Was it a bar or a bat I saw? | maybe | close to the car/cat one
Draw, O coward! | keep |
Pots nonstop. | keep |
Mirror rim. | keep |
Top step's pup's pet spot. | keep |
Evil olive. | keep |
Lion oil. | keep |
Ned, I am a maiden. | keep |
Do nine men interpret? Nine men, I nod. | keep |
A dog! A panic in a pagoda! | keep |
Dr. Awkward. | keep |
Air an aria. | keep |
No mists or frost, Simon. | keep |
Sore was I ere I saw Eros. | keep |
Too bad I hid a boot. | keep |
Dee saw a seed. | maybe | name
Yreka Bakery. | maybe | place name
Was it a bat I saw? | maybe | close to the rat one
Put Eliot's toilet up. | maybe |
Was it Eliot's toilet I saw? | keep |
Yo! Bottoms up, U.S. Motto, boy! | keep |
Live on, Time; emit no evil. | keep |
Did I draw Della too tall, Edward? I did? | keep |
Ma has a ham. | keep |
I prefer pi. | keep |
Lid off a daffodil. | keep |
Flee to me, remote elf. | keep |
Pull a bat! I hit a ball up. | keep |
Doc, note: I dissent. A fast never prevents a fatness. I diet on cod. | maybe | long
Gateman sees name, garageman sees name tag. | keep |
Zeus was deified, saw Suez. | keep |
Dog as a devil deified, lived as a god. | keep |
Emil asleep, Hannah peels a lime. | keep |
Delia saw I was ailed. | maybe | name
Dennis sinned. | keep |
Kayak salad, Alaska yak. | maybe |
'Tis Ivan on a visit. | keep |
Golf? No sir, prefer prison flog. | maybe |
Party trap. | keep |
Won't I panic in a pit now? | keep |
Now, sir, a war is won! | keep |
No sir, away! A papaya war is on! | keep |
Too far, Edna, we wander afoot. | keep |
Wo, Nemo, toss a lasso to me now! | keep |
Laminated E.T. animal. | keep |
Evade me, Dave. | keep |
Lion in oil. | keep | new
Not a banana baton. | keep |
Neil, an alien. | keep |
Mad? Am I, madam? | keep |
Draw pupil's lip upward. | keep |
Ward nurses run draw. | maybe | new; odd
Pull up if I pull up. | keep |
Did Hannah see bees? Hannah did. | keep |
Was it a can on a cat I saw? | maybe | new; close to the car/cat one
Lived on decaf, faced no devil. | keep | new
Did I do, O God, did I as I said I'd do? Good, I did. | keep |
Name no one man. | keep |
Yo, Bozo boy! | keep |
Revered now I live on. O did I do no evil, I wonder, ever? | maybe | long
Ah, Satan sees Natasha. | cut |
Nate bit a Tibetan. | cut |
Stop, Syrian, I start at rats in airy spots. | cut |
Cain, a maniac. | cut |
Desserts, sis? Stressed! | keep | new, batch 1
Lived as a devil. | keep | new, batch 1
Reward a drawer. | keep | new, batch 1
Rail at a liar. | keep | new, batch 1
Sad? I'm Midas. | keep | new, batch 1
Drab as a bard. | keep | new, batch 1
Avid as a diva. | keep | new, batch 1
Ten tons? Not net. | keep | new, batch 1
Name me, man. | keep | new, batch 1
No, we won. | keep | new, batch 1
Not a ton. | keep | new, batch 1
Net a ten! | keep | new, batch 1
Did I? I did. | keep | new, batch 1
Snack cans. | keep | new, batch 1
Gnu dung. | keep | new, batch 1
Evil is a name of a foeman, as I live. | keep | new, batch 1
Dog? A god! | keep | new, batch 1
Spit on no tips. | keep | new, batch 1
Regal as a lager. | keep | new, batch 1
Stop on no pots. | keep | new, batch 1
Step, pets! | maybe | new, batch 1
Live on, no evil. | maybe | new, batch 1
Draw a ward. | maybe | new, batch 1
Doom? A mood. | maybe | new, batch 1
Pupils? I slip up. | maybe | new, batch 1
Keep a peek. | maybe | new, batch 1
Tug at a gut. | maybe | new, batch 1
Yo, boy! | maybe | new, batch 1
Diaper? I repaid. | maybe | new, batch 1
Put up. | maybe | new, batch 1
Golf? I flog. | maybe | new, batch 1
Rat's a star. | maybe | new, batch 1
Spot on? No, tops. | maybe | new, batch 1
No, it never propagates if I set a gap or prevention. | keep | batch 2
Are we not drawn onward to new era? | keep | batch 2
Go deliver a dare, vile dog! | keep | batch 2
Ma is as selfless as I am. | keep | batch 2
Too far away, no mere clay or royal ceremony, a war afoot. | keep | batch 2
Drab as a fool, aloof as a bard. | keep | batch 2
Evil is a deed as I live. | keep | batch 2
Doom an evil deed, liven a mood. | keep | batch 2
Live was I ere I saw evil. | keep | batch 2
Now saw ye no mosses or foam, or aroma of roses, so money was won. | keep | batch 2
Live on evasions? No, I save no evil. | keep | batch 2
A dog, a plan, a canal: pagoda. | keep | batch 2
No, it can assess an action. | keep | batch 2
Do good's deeds live on? No, evil's deeds do, O God. | keep | batch 2
Now I see bees I won. | keep | batch 2
Draw no dray a yard onward. | keep | batch 2
Nurse, save rare vases, run! | keep | batch 2
Live, O devil, revel ever, live, do evil! | keep | batch 2
Evil did I dwell; lewd I did live. | keep | batch 2
No sir, panic is a basic in a prison. | keep | batch 2
Stressed was I ere I saw desserts. | keep | batch 2
Spot no pets; step on tops. | keep | batch 2
Stop! No pets step on pots! | keep | batch 2
Live on, devil; lived no evil. | keep | batch 2
Live not on evil, madam, live not on evil. | maybe | batch 2; close to "Live not on evil"
I, madam, I made radio! So I dared! Am I mad? Am I? | maybe | batch 2; long
Evil rats on no star live. | maybe | batch 2; close to "Rats live on no evil star"
Animal loots foliated detail of stool lamina. | maybe | batch 2; odd
Regal was I ere I saw lager. | maybe | batch 2; silly
Desserts, I desire not, so long no lost one rise distressed. | maybe | batch 2; long, odd
Eel fodder, stack cats, red do flee. | maybe | batch 2; odd
Pull up! Tip it! Pull up! | maybe | batch 2; new
Do not start at rats to nod. | keep | batch 3; new
Red root put up to order. | keep | batch 3
Oh, who was it I saw, oh who? | keep | batch 3
A Santa lived as a devil at NASA. | keep | batch 3
No, it's a bar of gold, a bad log for a bastion. | keep | batch 3
Live dirt up a sidetrack carted is a putrid evil. | keep | batch 3
Now, sir, a war is never even, sir, a war is won. | keep | batch 3
Deer frisk, sir, freed. | keep | batch 3
No garden, one dragon. | keep | batch 3
Tuna roll or a nut. | keep | batch 3
Evil, a sin, is alive. | keep | batch 3; new
Did I live? Evil I did. | keep | batch 3; new
Now ere we nine were won. | keep | batch 3; new
Pull up, pup! Pull up! | keep | batch 3; new
God! A red nugget! A fat egg under a dog! | keep | batch 3
Egad, a base tone denotes a bad age. | keep | batch 3
If I had a hifi. | keep | batch 3
In a regal age ran I. | keep | batch 3
No word, no bond, row on. | keep | batch 3
On a clover, if alive, erupts a vast pure evil; a fire volcano. | keep | batch 3
Rats gnash teeth sang star. | keep | batch 3
Trade ye no mere moneyed art. | keep | batch 3
Campus motto: Bottoms up, Mac. | keep | batch 3
Top step on no pet spot. | maybe | batch 3; new; close to "Step on no pets"
Some men I nod do nine memos. | maybe | batch 3; new; grammar shaky
Satan, oscillate my metallic sonatas. | maybe | batch 3; odd
Llama mall. | maybe | batch 3; short
Tell a ballet. | maybe | batch 3; short
Now I stop pots; I won. | maybe | batch 3; new; weak
Live on, tide; edit no evil. | maybe | batch 3; new; weak
Too far! A foot! | maybe | batch 3; new; short
Tango? No, gnat. | maybe | batch 3; short, for Easy days
Race car. | maybe | batch 3; short, for Easy days
Was it a vat I saw? | maybe | batch 3; short, for Easy days
Stop! Pots! | maybe | batch 3; short, for Easy days
No, sir, a war is on. | maybe | batch 3; short, for Easy days
Ten? Net! | maybe | batch 3; short, for Easy days""".splitlines()]

def letters(s): return re.sub("[^a-z]", "", s.lower())
rows = []
pairs_all = OLD + [p for p in ADDED if p not in OLD]
pair_letters = {}
for p in pairs_all:
    c, m = p.split("/")
    assert c.lower()[::-1] == m.lower(), p
    st = "cut" if p in CUT_PAIRS else "maybe" if p in MAYBE_PAIRS else "keep"
    if not (c.lower() in ENABLE and m.lower() in ENABLE): print("not in dictionary:", p)
    pair_letters[(c + m).lower()] = p
    rows.append(["pair", c, m, st, ""])
for w in PAL_KEEP + PAL_MAYBE:
    assert w.lower() == w.lower()[::-1] and w.lower() in ENABLE, w
    rows.append(["palindrome word", w, w, "keep" if w in PAL_KEEP else "maybe", ""])
seen = set()
for t, st, *note in S:
    L = letters(t); assert L == L[::-1], t
    if L in seen: continue
    seen.add(L)
    note = note[0] if note else ""
    for pk in pair_letters.values():
        c_, m_ = (x.lower() for x in pk.split("/"))
        ws = re.findall("[a-z]+", t.lower())
        if c_ in ws and m_ in ws and len(c_) > 3: note = (note + "; " if note else "") + f"uses pair {pk}: space them apart"
    if L in pair_letters:
        note = (note + "; " if note else "") + f"same letters as pair {pair_letters[L]}: count once"
    rows.append(["sentence", t, "", st, note])
with open("/home/claude/allomorph/content/mirror/candidates.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["type", "item", "mirror", "status", "note"]); w.writerows(rows)
from collections import Counter
c = Counter((r[0], r[3]) for r in rows)
dup = sum(1 for r in rows if r[0] == "sentence" and "count once" in r[4] and r[3] != "cut")
for t in ["pair", "palindrome word", "sentence"]:
    print(f"{t:16} keep {c[(t,'keep')]:3}  maybe {c[(t,'maybe')]:3}  cut {c[(t,'cut')]:3}")
keep = sum(v for (t, s), v in c.items() if s == "keep"); maybe = sum(v for (t, s), v in c.items() if s == "maybe")
print("overlaps counted twice:", dup)
print("TOTAL keep", keep, "| keep+maybe", keep + maybe, "| minus overlaps ~", keep + maybe - dup)
