# Held-out result: the question and the sign both missed their marks

24 real recordings, three runs of Claude Haiku 5.5, first replies only. The rules are in HELDOUT.md, committed before the run. Every raw reply is in `raw/heldout-run*.json`. All 72 replies arrived; none was lost to the network.

## The question

| | Passed | Mark |
|---|---|---|
| First test, earlier prompt, 24 written announcements | 20 of 24 | 22 |
| **Held-out run 1 (the one the mark applies to)** | **16 of 24** | 22 |
| Held-out run 2 | 19 of 24 | |
| Held-out run 3 | 19 of 24 | |

The two tests are not like for like. The first used short written announcements with made-up lost words, and also judged an "if missed" sentence that has since been removed. The recordings are longer, and the engine lost every word of 9 of them.

Failures in run 1:
- evacuate-emergency, emergency-over: Haiku said there was nothing to act on. It said so in all three runs.
- ferry2-help: answer "Crew members on station" is not what was said ("crew members that are on station"). Caught by the code.
- starflyte-bins: answer "Sorting your items" is not on the sign. Caught by the code.
- stena-assembly: the sign ended "if not already in one", and the code took "one" for a number. A false alarm in the check. The question was fine.
- ferry-emergency: "Listen for announcements" and "Wait for announcements" could both be right.
- stena-blasts: "7 or more" and "5 or more" overlap.
- starflyte-gangway: the sign said the gangways "move unexpectedly". The announcement said they "can".

Run 2: the same two with no question; both Grand Central signs left out the first stop (caught by the code); stena-blasts overlapped again.
Run 3: the same two with no question; ferry-docking and starflyte-bins used words that were not said (caught); stena-assembly's false alarm again. The scorer also flagged grandcentral-track15, taking the wrong choice "5" as said because of "5:14"; read by hand, that question is fine and it counts as a pass. Without that, run 3 is 18.

The code caught 3, 2 and 3 replies in the three runs. The route would ask once more for those. That retry was not tested here.

## The sign

| | Run 1 | Run 2 | Run 3 | Mark |
|---|---|---|---|---|
| Carries every must-act word, by code | **18 of 24** | 17 | 18 | 22 |
| The same, read by hand, allowing other words for the same fact | 19 | 17 | 19 | |
| No sign at all (nothing to act on) | 2 | 2 | 2 | |
| Must-act words dropped, of 103 | 4 | 6 | 4 | |
| Signs that say something unsaid | 1 of 22 | 0 | 0 | 0 |
| Words to read on the sign | 10.9 | 10.5 | 10.8 | |
| Words to read in the full transcript | 17.6 | 17.6 | 17.6 | |

**Dropped.**
- Run 1: ferry-docking "during docking"; starflyte-seated "until the vessel is safely alongside"; starflyte-bins "waste". The code also counted ferry2-help "assistance", which the sign gave as "help".
- Run 2: "Harrison first stop"; "Stamford first stop"; ferry-docking "during docking"; starflyte-bins "waste"; stena-blasts "signal", so the sign no longer says what the blasts are. The code also counted ferry-docking "stop", which the sign gave as "stopped".
- Run 3: ferry-docking "during docking"; starflyte-bins "waste"; stena-blasts "signal". The code also counted "system", from "public address".

**Added.** Run 1, starflyte-gangway: "they move unexpectedly" for "they can move unexpectedly".

**Negatives.** Kept every time: 12 of 12 signs across the four announcements that say no (bicycles, belongings, smoking, people in the lift). "Stay off" was kept in 6 of 6.

**Against the full transcript.** The transcript drops nothing. The sign is about 7 words shorter, roughly 40%, and in each run some signs lose a fact. Two announcements, one of them "There is an emergency situation in the building", get no sign. So the sign should not stand alone: the full transcript belongs beside it.

**Steadiness.** The same answer in all three runs for 14 of 24 announcements, and the same sign word for word for 7 of 24. Most of the changes to signs are wording only.

## A check added after the test, prompted by a page clip

It does not change any score above. On the ferry page clip, "jackets" came through and only one choice said "jackets", so a listener could pick "Life jackets" without the lost word. The new check rejects a question when a word of the answer came through and no other choice has it.

| Held-out replies | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Questions asked | 22 | 22 | 22 |
| Rejected by the new check | 5 | 5 | 6 |
| Of those, had passed every other code check | 4 | 5 | 5 |

That is 16 of 66. Four announcements fail in all three runs: ferry-crew ("crew members"), ferry2-belongings ("personal"), flight-connecting ("airport") and stena-assembly ("station"). It can be too strict: in run 1 it rejected ferry-docking because "off" came through. Run `later-rule.mjs` for the list.

## Limits
- Replies came from Haiku 5.5 helper agents given the production prompt with six announcements to a file. That is not the API: no enforced schema, and different surrounding instructions.
- The hand reading was done by the person who wrote the prompt.
- Lost words are a snapshot of the engine at the time. The engine has changed since.
