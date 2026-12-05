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
