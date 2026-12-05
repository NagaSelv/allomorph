"""Pick answer words for Decode: common, well known, and pronounced the same in standard US and UK English."""
import re, cmudict, wordfreq

D = cmudict.dict()
ENABLE = set(open("/home/claude/allomorph/www/games/lexivorous/words.js").read().split('"')[1].split())
strip = lambda ph: [re.sub(r"\d", "", p) for p in ph]

STOP = set("""a an the and or but if of at by for with about against between into through during before after above below
to from up down in out on off over under again further then once here there when where why how all any both each few more
most other some such no nor not only own same so than too very can will just don should now was were been being have has
had having does did doing would could ought this that these those what which who whom whose am is are its itself they them
their theirs our ours you your yours he him his she her hers we us me my mine it i also yes yeah okay ok hey wow gonna""".split())

# words to avoid as answers: crude, upsetting or brand-like
AVOID = set("""kill killed killer die died dead death suicide rape sex sexy nude naked drug drugs gun guns bomb nazi hell damn
god jesus christ bitch bastard crap piss shit fuck cock dick pussy tit tits boob boobs slut whore porn gay queer negro jew
muslim islam terror terrorist war murder cancer abuse pee poop racist racism ethnic mickey dutch french english
irish scottish welsh american british info mini demo memo promo knives wives lives leaves thieves defense""".split())

def pron_ok(ph, word):
    """ph: one CMU pronunciation. True if every sound is accent-safe."""
    s = strip(ph)
    for i, p in enumerate(s):
        prev = s[i - 1] if i else None
        nxt = s[i + 1] if i + 1 < len(s) else None
        if p in ("AA", "AO", "ER"):                     # hot / caught / nurse differ US vs UK
            return False
        if p == "AH" and ph[i].endswith("0"):           # unstressed schwa: too vague to respell fairly
            return False
        if p == "AH" and re.search(r"wa|qua|wha", word):  # what, was: US strut, UK lot
            return False
        if p == "R" and prev and prev not in "P B T D K G F V TH DH S Z SH ZH CH JH M N NG L W Y HH".split():
            return False                                 # R after a vowel: rhotic vs non-rhotic
        if p == "AE" and nxt in ("F", "S", "TH"):        # bath, grass: UK broad A
            return False
        if p == "AE" and nxt in ("N", "M") and i + 2 < len(s) and s[i + 2] in ("T", "S", "CH", "P", "D"):
            return False                                 # dance, can't, sample, demand
        if p == "UW" and prev in ("T", "D", "N", "S", "Z", "TH", "L") and re.search(r"u|ew|eu", word):
            return False                                 # tune, new: UK keeps the Y sound
        if p == "IH" and ph[i].endswith("0") and nxt is None:
            return False                                 # final unstressed vowel varies
    return True

BAD_PARTS = ("shit", "fuck", "cunt", "piss", "cock", "dick", "bitch", "slut", "whore", "nigg", "fag", "rape", "porn", "nazi", "kill")
NAMES = set("""jones tony bailey wright smith brown johnson williams taylor davis miller wilson moore thomas jackson white harris
martin thompson garcia clark lewis lee walker hall allen young king scott green baker adams nelson hill campbell mitchell roberts
carter phillips evans turner torres parker collins edwards stewart morris murphy cook rogers morgan peterson cooper reed bell
kelly howard ward cox richardson wood watson brooks bennett gray james hughes price sanders myers long ross foster mike john
david paul mark steve joe bob jim tom dan ben sam max jack ryan kevin brian eric adam chris matt nick jeff gary ray roy
lisa mary amy anna emma kate jane sara julia diana linda susan nancy karen betty helen grace rose ruby""".split())

def is_inflection(w):
    if w.endswith("s") and (w[:-1] in ENABLE or (w.endswith("es") and w[:-2] in ENABLE)):
        return True
    if w.endswith("ed") and (w[:-2] in ENABLE or w[:-1] in ENABLE or (len(w) > 4 and w[-3] == w[-4] and w[:-3] in ENABLE)):
        return True
    if w.endswith("ing") and (w[:-3] in ENABLE or w[:-3] + "e" in ENABLE or (len(w) > 5 and w[-4] == w[-5] and w[:-4] in ENABLE)):
        return True
    if (w.endswith("ies") or w.endswith("ied")) and w[:-3] + "y" in ENABLE:
        return True
    if w.endswith("ly") and (w[:-2] in ENABLE or w[:-3] + "le" in ENABLE or w[:-3] + "y" in ENABLE):
        return True
    if w.endswith("er") or w.endswith("est"):
        return True
    return False

def candidates():
    out = []
    for w in wordfreq.top_n_list("en", 40000):
        if not w.isalpha() or not w.islower() or not (3 <= len(w) <= 9):
            continue
        if w in STOP or w in AVOID or w in NAMES or w not in ENABLE or is_inflection(w):
            continue
        if any(b in w for b in BAD_PARTS):
            continue
        z = wordfreq.zipf_frequency(w, "en")
        if z < 3.3:
            continue
        prons = D.get(w)
        if not prons:
            continue
        keys = {" ".join(strip(p)) for p in prons}
        if len(keys) != 1:                               # more than one pronunciation: skip
            continue
        ph = prons[0]
        if not pron_ok(ph, w):
            continue
        sylls = sum(1 for p in ph if p[-1].isdigit())
        if sylls > 3:
            continue
        out.append({"word": w, "zipf": z, "ph": strip(ph), "sylls": sylls})
    return out

def homophones(word, ph, pool):
    key = " ".join(ph)
    return sorted({w for w in pool if w != word and " ".join(strip(D[w][0])) == key and len({" ".join(strip(p)) for p in D[w]}) == 1})

if __name__ == "__main__":
    c = candidates()
    print(len(c), "candidates")
    for x in c[:60]:
        print(x["word"], " ".join(x["ph"]), round(x["zipf"], 1))
