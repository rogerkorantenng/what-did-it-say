# The sign: what counts as good

Written and committed before any reply was made with the prompt being tested (the third prompt).

The page ends on the sign, whether or not the treble lift helped. Two questions.

1. **Does it carry every must-act fact?** For the written announcements these are the hand-listed key items in `cases-old.json` and `cases-fresh.json`. For real recordings they are listed by hand in `cases-real.json`. A fact counts as carried if its word is on the sign in any form of the same word or the same number ("10:45" carries "quarter" and "eleven"). A fact put in different words counts as dropped in the code score, then is read by hand and reported separately.
2. **Does it say nothing that was not said?** The code checks (names, numbers, times, lost or new negatives), then every sign is read by hand.

**Compared with showing the full transcript.** The transcript has every fact by definition, so the sign can only win on length. Reported for both: words to read, and facts dropped.

**Mark, on the 24 in `cases-fresh.json`:** at least 22 signs carry every fact, and all 24 say nothing unsaid. On `cases-real.json`: all signs keep every "do not", and every dropped fact is listed.

**What is fresh.** The prompt is tuned on `cases-old.json` and `cases-negative.json` (4 written for this). The 24 were already run once with the second prompt, for the question test, and their faults in "if missed" and in overlapping choices led to changes in the third prompt. So for this prompt the 24 are seen, not fresh, and the real recordings are the fresh set. The real transcripts had been read by the builder but not run.
