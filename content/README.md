# Puzzle content

Each game needs a year of puzzles (365, one per day) before launch. Content lives here as generator scripts plus
their output; the game reads a generated `puzzles.js`.

## Decode (`content/decode/`)

- `bank.py`: hand-written bank of unusual English spellings for each sound, each with a real reference word.
  Only sounds that are the same in standard US and UK English.
- `check_bank.py`: checks every bank entry against the CMU Pronouncing Dictionary.
- `answers.py`: picks common answer words whose pronunciation doesn't differ between US and UK English
  (no R after a vowel, no bath/trap, hot/caught or tune/toon differences, no schwa), and leaves out
  plurals, past forms, -ly words, names and crude words.
- `build.py`: respells each answer sound by sound and writes `puzzles.json` (with check data),
  `www/games/decode/puzzles.js` and `review.csv`. Each puzzle is checked: the sounds of its units must add up to
  exactly the answer's pronunciation. Homophones are accepted (WEEK or WEAK).

Levels follow a weekly pattern from puzzle #1: Easy, Easy, Medium, Medium, Hard, Hard, Fiendish.
If puzzle #1 falls on a Monday, Sundays are fiendish.

Run: `pip install cmudict wordfreq`, then `cd content/decode && python3 build.py`.
To change a puzzle by hand, edit `puzzles.js` after the final build. A rebuild overwrites it.

## Thread (`content/thread/`)

- `build.py` reads the owner-only answer lists from the private Limina repo (`thread-game/data`) and writes
  `www/games/thread/data.js` with the answers packed (XOR + base64), as the web Thread does. This repo is public,
  so the plain lists never come here.
- The app's year comes from the far end of the web Thread's weekday and weekend lists, so the app and the website
  don't share words for years. Weekends (Sat, Sun) use the harder list. Each word carries its 100 simulated runs
  (the "today's benchmark" line on the results card).

## Duel (`content/duel/`)

- `candidates.js` (node): 3,000 candidate pairs (4-letter + 5-letter word) with their target length and answers,
  using the game's rules.
- `build.py`: scores each day's difficulty, picks 365 days and lays them out on the weekly pattern
  (Easy, Easy, Medium, Medium, Hard, Hard, Fiendish).
  - **Score:** 7-letter target +1.2; one answer +1.0, two answers +0.5; plus 0.8 per point the easiest
    answer's word frequency (zipf) is below 4.5.
  - **Filters:** no source word repeats within 45 days; no crude words or abbreviations; the easiest answer
    has zipf ≥ 2.8.
  - **Writes:** `www/games/duel/puzzles.js` (the two words and the level; the game works out the answers) and
    `review.csv` (with answers).
