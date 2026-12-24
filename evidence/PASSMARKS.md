# Rules set before the tests

Each rule below was written and committed before its test was run. Rules are never edited after a result. Anything learned later is added at the bottom as a dated note.

## A. Is the browser's Whisper as good as the one we tested?
Written 2026-12-24T16:41:59Z. No output from the browser version had been seen.

**Known already.** Whisper base.en through faster-whisper gave a correlation of 0.773 with the share of words each listener got, on 313 clips from 15 listeners with hearing loss. When it missed a word, the listener missed it 75% of the time. When it got the word, 19%.

**Test.** The same 313 clips, same better-ear choice, same conversion to 16 kHz, same peak level (0.9), same word scoring. Only the speech model changes: the 8-bit ONNX copy through @huggingface/transformers in Node, greedy, no timestamps. If the app's engine later turns out to call Whisper with other settings, the clips are run again with the app's settings and those numbers are the ones quoted.

**Verdict.**
- SAME: correlation within 0.03 of 0.773, the 95% interval of the paired difference (resampling listeners) stays inside -0.06 to +0.06, and both percentages are within 5 points of the old ones.
- USABLE BUT DIFFERENT: not SAME, but correlation at least 0.70 and the two percentages are at least 40 points apart.
- FAIL: anything else. The page then may not quote either version as support for what it shows.
- In every case the page quotes the browser version's numbers, not the old ones.

**Intervals.** 95%, 10,000 resamples. For the two percentages: whole listeners. For correlations: clips, and separately whole listeners.

**Lead over HASPI and STOI.** Browser correlation minus theirs (better ear by the larger score, from the saved g1 files), paired on the same resamples.
- The page may say "more closely than" for a measure only if the interval is above 0 both by clips and by listeners. If only one is above 0, or neither, it may say "about as closely as", provided the difference is at least -0.05.

## B. Should lost words be graded instead of yes/no?
Written 2026-12-24T16:41:59Z, before any graded output.

**Test.** Same 313 clips and same browser Whisper. Each clip is heard three times, each time with a different draw of added noise shaped like that clip's own spectrum. A word's grade is how many of the three listens lost it, 0 to 3. Added noise is 15, 10 or 5 dB below the clip. For each held-out listener the level is chosen on the other 14 (highest area under the curve), so no listener picks their own setting.

**Compared with** the plain yes/no from one listen without added noise, and from one listen with it (first draw). The stronger of the two is the bar.

**Worth 3 times the wait only if all of these hold:**
1. Area under the curve for "the listener missed this word" rises by at least 0.03, with a listener-resampled 95% interval above 0.
2. Squared error of the predicted chance of a miss (Brier score, rates learned on the other 14 listeners) falls by at least 5%, interval above 0.
3. The share missed by listeners rises at every step from grade 0 to grade 3, with at least 100 words in each grade.

If any fails, the app keeps yes/no. Extra, not deciding: one plain listen plus two noisy ones, and each noise level by itself.

## C. Does the treble lift help on real recordings?
Written 2026-12-24T16:41:59Z. At this time media/clips/ did not exist, src/engine/ was empty, and no real announcement had been tested.

**Clips.** Everything listed in media/SOURCES.json, except by these rules, applied without listening to any model:
- no written words, fewer than 4 words, or not English;
- longer than the app's 20 second limit or shorter than 1 second;
- a duplicate of the same audio;
- licence missing or not allowing this use.
Nothing is excluded for sounding bad. The clip list, words and a SHA-256 of each file are frozen and committed before the first run. If a transcript is later found wrong, the main result still uses the frozen one and a corrected result is shown beside it.

**Main test.** Hearing quarter70s, room busy (the app's defaults). The app's own engine code makes every sound and lines up the words. Judge: the second model (NeMo Conformer). Eight noise draws per clip, seeds 1 to 8, the same draws for every version. Score of a clip: share of its words kept, averaged over the draws. Main number: lifted minus original, averaged over clips.

**Equal loudness, checked separately from the engine.** K-weighted level is measured with our own filter code, and with ffmpeg as a second opinion, where speech meets the room noise. If the engine resets the level inside hear(), it is measured after that. The room noise must be identical in both versions. The lifted version may not be more than 0.2 dB louder than the original. If it is louder on any clip, the main result is not a verdict until the engine is corrected and the test is run again; both runs are published. If it is quieter, it is tested as shipped and reported.

**"You only turned it up."**
- Flat control: the original scaled to exactly the lifted version's K-weighted loudness. This should be the original itself. If the level needed differs by more than 0.1 dB on any clip, lifted minus this control is reported beside the main number.
- Exploratory: the original made 6 dB louder, no treble change, same room noise. Reported whatever it shows. If it does as well as the lift, the page must say that turning it up works too.

**Intervals.** 95%, 10,000 resamples, by clip and by source. "Source" is the recording or uploader the clips came from.

**Verdict.**
- TOO FEW TO TELL: fewer than 12 clips or fewer than 6 sources. Results are described, no general claim either way.
- PASS: gain at least +5 points of words kept, and both intervals above 0.
- SMALL HELP: both intervals above 0, gain under +5. The page may say it helps a little, with the number.
- MAKES IT WORSE: both intervals below 0.
- FAIL: not one of the above, and both intervals end below +5.
- NOT SETTLED: everything else.

**What the page may say.** PASS: "On N real announcements, in our simulation, a second speech model caught X more words in every 100 after the lift; it got worse on M of them." Never that it helps people, because no person judged it. FAIL, NOT SETTLED or TOO FEW: no general claim; only what happened to the clip on screen. MAKES IT WORSE: the page says so and the lift is not offered as a remedy by default.

**Always reported.** Every clip that got worse, words newly lost, and the other eight combinations of hearing and room. Whisper's result at the defaults, marked as the same model that does the marking. A second count of kept words by separate code (jiwer), to check the engine's own word matching.
- Newly lost, for a clip: a word the original kept in at least 6 of 8 draws and the lifted version kept in at most 2 of 8. Won back is the reverse.

**Weak recordings.** Decided by measurement on the original file:
- Low bandwidth: no third-octave band centred at 4 kHz or above is within 40 dB of the strongest band.
- Already noisy: the 90th percentile of 20 ms frame levels is less than 20 dB above the 10th percentile.
We expect the lift to do worse on these. Groups are compared in words only if each side has at least 5 clips; otherwise listed clip by clip.
We also report, without excluding anything, the result on clips where the second model reads at least 60% of the words in the untouched recording. If it cannot read the original, it cannot judge the lift.

## Dated notes
**2026-12-24T16:53:51Z, before any output from the browser Whisper.** The project's ONNX runtime (1.30.0) is still downloading. Tests A and B start on runtime 1.24.3 with the same model files. Test A is then run again in full on the project's own version, and that second run decides A and supplies the quoted numbers. If more than 1% of word verdicts differ between the two runtimes, B is run again as well.

**2026-12-24T17:09:34Z, after test A.** The deciding run used the project's WebAssembly runtime (onnxruntime-web 1.31.0-dev, not the native 1.30.0 expected above, which the project dropped). Verdict: USABLE BUT DIFFERENT. The two runtimes disagreed on 2.2% of words, so test B runs on WebAssembly from the start. The native run of B was stopped part-way and its output was not looked at beyond checking that it ran.

**2026-12-24T17:16Z, test A, before the run it describes.** The app's engine now exists. It uses the same model files as the deciding run, but adds a token limit and filters for looped and invented text. As the rule says, the clips are run again through the engine's own `loadWhisper`, and those numbers replace the quoted ones. If more than 1% of word verdicts change, B uses the engine's version too.

**2026-12-24T17:16Z, test C, before any run of the test.**
- *Already seen.* The lead ran four of these clips once each at the default settings while building the app: the lift was worse on ferry-lifejackets and evacuate-stairs, slightly better on ferry-docking, and no use on grandcentral-track15. The lead also saw that the peak limit makes the lifted evacuate-stairs 5.4 dB quieter. These rules were written before that, and the lift has not been changed since. No clip is left out because of it.
- *Unknown words.* A clip whose words contain "[unclear]" does not have its words written down, so the "no written words" rule leaves it out: grandcentral-track112, flight-seatback, flight-check-seat, baltimore-boarding.
- *Second hearing.* grandcentral-track15-repeat is the same announcement played again on the same recording. It is treated as a duplicate and left out.
- *Source.* The rule said "the recording or uploader". Both are worked out. If they lead to different verdicts, the less favourable one stands.
- *Words.* Most of the written words came from a Whisper model and nobody has listened to check them. That favours words Whisper can hear, and clips clear enough for it to write down. The list is frozen as it is. Corrected words, if they come, give a second result beside this one.
- *Judge.* The app names two sizes of the Conformer: src/engine/models.js ships the small one (27,419,471 bytes) and that is the main judge. The larger one (67,632,742 bytes), which judged the earlier synthetic tests, is run as well and reported, but does not decide.
- *Level check, done after the freeze and before any model heard a clip.* The rule allows the lifted copy to be at most 0.2 dB louder. On our meter, which averages the whole clip, stena-blasts is 0.255 dB louder. ffmpeg, which skips the pauses as the loudness standard says and as the engine does, shows 0.0. So one clip breaks the rule as written, by 0.055 dB. The engine follows the standard and is not changed. Instead a PASS or SMALL HELP counts only if it also holds with stena-blasts left out, and also against the flat control, which is set to exactly the lifted copy's level. On most other clips the peak limit makes the lifted copy quieter, by up to 5.5 dB.
- *Weak recordings.* No clip is low bandwidth by our rule. 23 of 27 count as already noisy and 4 do not, so that comparison is listed clip by clip.
- *Peak limit.* The lifted copy is tested as shipped, even where the peak limit makes it quieter. The flat control then shows what the change in tone did apart from the drop in level.

**2026-12-24T17:30Z, test C, after the main result (MAKES IT WORSE, -11.9 points) and before the extra run described here.** The verdict stands whatever this run shows. It asks why the earlier tests on synthetic speech favoured the lift. Same clips, draws, settings and judge, three more versions:
- the lift matched in loudness with no peak limit: was the peak limit the problem?
- the lift matched in plain RMS, as in the synthetic tests, which is louder to the ear;
- the original with no treble change, turned up to the same K-weighted level as that RMS-matched lift: is any gain there only loudness?
These clips have now been seen. Any new lift chosen from this needs new clips before the page can make a claim for it.

**2026-12-24T17:45Z, runs stopped early.** The treble lift was taken off the app's main path after its verdict, and the computer was needed for the paired listens in D. Stopped, to save time and not because of anything seen in them:
- Test C, Whisper as judge at the default settings: 689 of 918 listens done. Not scored, and nothing is concluded from them.
- Test C, larger Conformer; the other eight combinations of hearing and room; the extra run on peak limit, tone and loudness: not started. So C covers one setting and one judge. The rules said the rest would always be reported, and it is not.
- Test B: 160 of 2,817 listens done. Not scored. B has no result, so its rule stands as if it had failed: no claim that graded counts match listeners better than yes/no.

## D. How much is lost to the noise, and how much does the simulated hearing loss add?
Written 2026-12-24T17:46Z, before any paired listen with young hearing had been seen by the author of this rule.

**Already known.** Another reader ran one such comparison with the second model: 56% of words kept over 27 clips with no hearing loss, 39% with it. The hearing-loss listens of five clips existed before this rule; the author had seen part of one (ferry-crew).

**Data.** For each clip, 20 pairs of listens, seeds 1 to 20, judged by the page's Whisper. In a pair the recording, volume, room noise and seed are the same. Only the hearing setting differs: `young` (0 dB of loss at every frequency) or `quarter70s`. Also one listen by the same Whisper to the untouched recording, to show what the model misses with nothing added.

**Clips.** Those in `real-lift/frozen.json` that have all 20 pairs and the same words as that file. Any other is named, with the reason. None is left out for its result.

**Score.** A clip's score is the share of its words kept, averaged over its 20 listens. Clips count equally. Every word counts, including small joining words.
- *Lost before anything is added* = 100% minus words kept in the untouched recording.
- *Taken by the noise* = kept untouched minus kept with young hearing.
- *Added by the hearing loss* = kept with young hearing minus kept with the loss.

The three add up to all the words lost. The split depends on this order, noise first. The hearing loss on its own in a quiet room is not measured here.

**Ranges.** 95%, 10,000 resamples, by recording (the one quoted) and by uploader. Clips from one recording move together.

**What may be said.**
- "The simulated hearing loss takes X more of every 100 words than the noise alone": only if the added loss is above 0 in both ranges. X is the average, quoted with its range by recording.
- "Most of the loss comes from the noise": only if noise minus hearing loss is above 0 in both ranges. "Most of it comes from the hearing loss": only if it is below 0 in both. Otherwise the two are described with their numbers and neither is called the larger.
- If the added loss is not above 0 in both ranges, the page must not say that its gaps show the effect of hearing loss.
- For one clip: "hearing loss made the difference here" only if the added loss is at least 10 points and the 95% range over its 20 pairs is above 0.
- For one word: "lost to the hearing loss" only if it was kept in at least 15 of 20 young-hearing listens and lost in at least 15 of 20 with the loss. "Lost to the noise" only if it was lost in at least 15 of 20 in both.
- Under 12 clips or under 6 recordings: described clip by clip, nothing general.
- Always: this is a simulation judged by a speech model. It is not a measurement of people, young or old.

**Checks.** The scoring is written separately from the app's. Kept words are also counted again by other code (jiwer) from the raw text. If the two counts differ by more than 2 points on any of the averages, nothing is quoted until the reason is known and written here.

**2026-12-24T19:10Z, test D, after the result.** All 27 clips had 20 pairs and none was left out. pa-test was run last, at the author's request, because it was missing from the lead's list. The added loss is 41.3 points and passes in both ranges. The rules also allow "most of the loss comes from the hearing loss", but the second model's figures, known before the test, point to a smaller difference (17 points), so we advise against that sentence. After seeing the result we also counted the listens where Whisper returned nothing: 198 of 540 with the loss, 16 of 540 without. That count was not planned and decides nothing.
