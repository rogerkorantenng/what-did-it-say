# The final prompt, on announcements no prompt has seen

**Changed at 17:27 GMT on 24 December, before the run.** The page stopped showing the "if missed" sentence and now builds that line from the speech models' output. So "ifMissed" was taken out of the prompt, the schema and the checks, and out of rule 4 below. Three of the four failures in the first test were in that sentence, so 20 of 24 then and the score here are not like for like. On the questions alone the first test would have been 23 of 24.

**Three runs.** Each announcement is answered three times by three separate helpers. The mark applies to run 1. Runs 2 and 3 show how steady the replies are.

Written and committed before the run.

**List.** 24 real recordings from `media/SOURCES.json`, in `cases-heldout.json`. Left out: the three page clips, four with "[unclear]" words, and a repeat of the track 15 announcement. Nothing had to be added to reach 24.

**Lost words.** From the app's own engine at the page's default settings (`heldout.mjs`), not chosen by the builder.

**Answer key.** Two parts:
- `actOn`, written by the person who gathered the recordings, before this test existed. The question must be about it, or about another thing in the announcement a listener would act on.
- `keys`, must-act words listed by the builder before the run. Used for the sign.

**A question passes only if all of these hold:**
1. The code checks pass on the first reply. They now include: the answer rests on a lost word if any choice or the tested phrase does; every "do not" stays on the sign; every lost number is on the sign.
2. The answer is about `actOn` or contains one of the `keys`.
3. There is only one right choice, read by hand.
4. The sign says nothing untrue or unsaid, read by hand.

**A reply of "nothing to act on"** counts as a failure for these 24, since each has an `actOn` note.

**Mark:** 22 of 24, the same as the first test. The first test, on an earlier prompt, scored 20 of 24.

**The sign** is scored as in SIGN-PASSMARK.md: facts dropped, words to read, anything unsaid. Mark: 22 of 24 carry every must-act word, 24 of 24 say nothing unsaid.

**What the prompt was tuned on.** The 10 tuning announcements, 4 with negatives, the 24 earlier ones, and the two page clips. The third and fourth prompts were changed because of the page clips: the answer has to be something that was lost, wrong choices have to suit the place, and "if missed" is under 15 words. The prompt's own example of a kept "do not" is the page clip's "do not use the lifts".

**Not blind in one way.** The builder had read these 24 transcripts before writing the last prompt. No model had been run on them.
