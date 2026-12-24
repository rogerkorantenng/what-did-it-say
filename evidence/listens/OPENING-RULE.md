# Which announcement opens the page

Written and committed before any paired listen was run.

**Why.** A reader pointed out that added noise alone makes a speech model lose words, and that we never showed how many. So every clip is now heard twice in the same noise: once with typical young hearing, once with the page's default hearing loss (worse than three in four people over 70).

**Clips.** The 26 whose must-act words were already listed, and committed, before this rule: the 24 in `evidence/question/cases-heldout.json`, plus evacuate-stairs and ferry-lifejackets with the `keys` in `evidence/question/cases-real.json`.

**Listens.** 20 pairs a clip, seeds 1 to 20. In a pair both listens share the recording, the volume, the room noise and the seed. Only the hearing setting differs. The page's own Whisper judges both, from 16-bit sound as the page plays it.

**Young hearing** means 0 dB of hearing loss at every frequency, which is the usual reference for young adults. It is a reference line, not a measured person.

**A clip can open the page only if all of these hold:**
1. *Rarely collapses.* At most 2 of the 20 listens in each setting keep one word or none.
2. *Something to ask about.* At least one must-act word is kept in 16 or more of the 20 young-hearing listens and lost in 10 or more of the 20 hearing-loss listens. A question must be able to rest on it.

**Score.** For each pair, the share of words kept with young hearing minus the share kept with the loss. The clip's score is the median of its 20 pairs. The highest score opens the page, the next eligible one from a different recording place is second. Ties go to the larger mean, then to the order in `media/SOURCES.json`.

If no clip passes, that is the result, and it goes to the lead before anything is changed.

**Which pair is shown.** As before: sort the 20 hearing-loss listens by words lost, take the lower of the two middle counts, and show the first seed that has it. The young-hearing listen shown is the one from the same pair, whatever it looks like.

**What was already known.** The hearing-loss listens of evacuate-stairs, ferry-lifejackets, ferry-docking, ferry-crew and flight-connecting had been run and seen (`*.json` in this folder). Evacuate-stairs collapsed in 9 of 20, so it was already clear that condition 1 would rule it out. Another reader had run young against old hearing with the second speech model: 98% against 61% of words kept on evacuate-stairs, 79% against 74% on ferry-lifejackets. No young-hearing listen had been run with Whisper.

---

## Result, added after the run

26 clips, 20 pairs each; every count is in `opening.json`, made by `scripts/opening-clip.mjs`.

- **Opens the page:** ferry2-belongings. **Second:** evacuate-emergency.
- 25 of the 26 clips had a median gap above zero. The other one, grandcentral-track20, lost every word either way.
- 4 clips met both conditions: ferry2-belongings, ferry-docking, ferry-lifejackets and evacuate-emergency. 19 were ruled out because the model caught almost nothing in more than 2 of 20 listens, evacuate-stairs among them (9 of 20). The other 3 had no must-act word that met condition 2. The clips with the largest gaps are among the 19, so the two on the page are milder than most.

**A mistake in the script, corrected after the result was seen.** The rule asks for a second clip from a different place. The script first compared recording pages, and two people had recorded the Staten Island Ferry, so it named ferry-docking. It now compares places. The first clip did not change.
