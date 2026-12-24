# What would bring the key words back?

Written and committed on 24 December 2026 before any listen for this test was run.

**Question.** What could a station or a ferry do with the announcement it already has, so that more of the words people must act on are caught with hearing loss, in the same busy place?

**What can be tested honestly from one recording**

| Option | How it is made |
|---|---|
| As it is | The recording at 65 dB, room noise 6 dB below it. The listens already saved for the noise test (`../listens/paired`, `../noise-or-hearing/second.jsonl`) |
| Louder | The voice 6 dB louder, 71 dB. The room noise stays where it was |
| Slower | The same recording played at 80% of its speed with the pitch kept (ffmpeg `atempo=0.8`), at the same average level, with room noise 6 dB below it |
| Said twice | Two listens to the recording in different noise. A word counts as caught if either listen caught it |
| Louder and said twice | The same, with the louder listens |

A shorter wording, a clearer speaker or a different voice needs a new recording, so none of them is tested. "Slower" is a computer stretching the sound, not a person speaking slowly.

**Clips.** All 27 in `../real-lift/frozen.json`. None may be left out for its result.

**Hearing and place.** The page's defaults: worse than three in four people over 70, busy.

**Listens.** 20 for each clip and option, seeds 1 to 20. "Said twice" uses every one of the 190 pairs of the 20 listens, so it needs no new ones.

**Judges.** The page's Whisper, and the smaller Conformer as a second model. Same sounds for both.

**Key words.** The must-act words listed for each clip before this test: `keys` in `../question/cases-heldout.json`, and in `../question/cases-real.json` for evacuate-stairs, ferry-lifejackets and pa-test. They are matched to the wording by the code in `scripts/opening-clip.mjs`.

**Score.** The share of a clip's key words caught, averaged over its listens. Clips count equally. The change is the option minus "as it is". All words are reported as well, but only key words decide.

**What counts as helping, over all the clips.** All of these:
1. at least 10 more of every 100 key words caught, by Whisper;
2. the 95% range of that change is above 0, resampling by recording and by uploader, 10,000 times;
3. with the second model the change is also above 0, and so is its range by recording.

If 1 and 2 hold and 3 does not, we say "helped one of the two speech models". If the change is below 0 with both ranges below 0, we say it made things worse. Anything else is "no clear change". The numbers are given in every case.

**For one clip.** "Helped here" if Whisper caught at least 10 more of every 100 key words and the 95% range over its listens is above 0. "Worse here" is the mirror of that. Otherwise "no clear change here".

**Peaks and loudness.** In the test no version is turned down to hold its peak, because that is what spoiled the treble test. So "louder" assumes a loudspeaker with 6 dB to spare. For a visitor, every version is played at the same safe loudness (-20 LUFS, peak 0.9 at most), so "louder" is heard as the background dropping away.

**What was already known.** In the treble test, 6 dB more level gave the second model about 15 more words in 100. That was exploratory, and it is why this level was chosen. "Said twice" cannot score below "as it is", because a second chance never removes a word. That is why rule 1 asks for 10 points and not just any gain. Nothing was known about the slower version.

**Always say:** a speech model listened to a simulation. No people took part.

Status, 24 December 2026: this test is still running. Its result will be added here when all 27 announcements have been heard.
