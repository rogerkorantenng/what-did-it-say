# Faults

Scripts are in test/browser/. Screenshots go to test/browser/out/shots/ (not in git; set TEST_OUT to move them).
Bad: **blocks** (main path stops), **wrong** (misleads or misbehaves), **rough** (untidy).
"Fixed" is written only after a retest.

| # | Bad | State | What I did, what happened, what should happen |
|---|---|---|---|
| 1 | wrong | fixed, retested on the build of 0504d34 | Pressed Listen, then chose another announcement while it played. The new announcement's question opens at once, before it has been heard or read, and focus jumps to it. The play button also says "Listen again" for a sound that was never played. When there is no question, the whole answer board opens instead. The new announcement should start fresh. Cause: in main.js `play-before` calls `ask()` after playback ends without checking the announcement is still the same one, and `playWhich` relabels the button for the old one. (question.mjs, "switch while playing") |
| 2 | wrong | fixed, retested on the build of 0504d34 | The sound could not be fetched (offline, or the file refused). The page shows "Failed to fetch" and still asks the question, though nothing was heard. It should give a plain message and not move on. With a 404 the message is plain, but it moves on as well. offline-listen.png |
| 3 | wrong | fixed, retested on the build of 0504d34 | Raised the treble on Building alarm. The page says "the speech model wrote down nothing at all". result.json shows it wrote "and" (`checks.after.raw`), which our filter threw away as a guess. Say that what it wrote was discarded as a guess. The same sentence is used on the board when the first reading is empty. |
| 4 | wrong | fixed, retested on the build of 0504d34 | Building alarm: "It got worse: 0 words came back and 14 went missing" stands as the result of raising the treble. The lifted announcement was also 5.4 dB quieter before the noise went on (my own measure of original.wav and lifted.wav: 5.43 dB gated), so treble and level changed together. The reason is in a small bullet below. The heading should not put it all down to treble, or this sample should not be the first one. |
| 5 | wrong | fixed, retested on the build of 0504d34 | The introduction to the treble says it moves loudness up "without turning the announcement up". True, but on Building alarm it is turned down by 5.4 dB, which a visitor would not guess from that sentence. Goes with 4. |
| 6 | wrong | fixed, retested on the build of 0504d34 | Building alarm, any answer: "Miss that, and you would avoid the stairs and might take the lifts instead." The recording says to use the staircase, and the model did catch "by the nearest exit staircase", so nothing supports "avoid the stairs". |
| 7 | wrong | fixed, retested on the build of 0504d34 | Ferry, any answer: "you would look in the engine room and miss the life jackets." The engine room is only one of our wrong choices. Nothing in the announcement or the result says a person would go there. |
| 8 | wrong | fixed, retested on the build of 0504d34 | Screen reader: `#sound-state`, `#lift-state` and `#board-note` are not live regions, so "Playing", "Finished playing", "Stopped" and load errors are never announced. The treble verdict is not announced either and focus stays on the button. Announce start, end and errors, but not the running seconds, which change every frame. |
| 9 | wrong | fixed, retested on the build of 0504d34 | The question route hung. After "Read it with the gaps" or Listen nothing tells the visitor a question is coming, for up to 30 seconds. Then the board opens and takes focus. It should say it is waiting and offer to go on. qslow.png |
| 10 | wrong | fixed, retested on the build of 0504d34 | The sample list returned 404. The message is good, but Listen and "Read it with the gaps" still look usable: they throw errors and open an empty white box. They should be disabled. list404.png |
| 11 | rough | fixed, retested on the build of 0504d34 | Phone, 390 wide: the circle for "Sound that was spoken but is lost" is left at the end of one line and its words start the next. The same happens to "No change" under the second strip. Keep each symbol with its words. m-evacuate-stairs-4-full.png |
| 12 | rough | fixed, retested on the build of 0504d34 | The word list reads "wardens., Please, use, the, lifts." Full stops from the sentence sit beside the commas. |
| 13 | rough | fixed, retested on the build of 0504d34 | "It got worse: 0 words came back and 14 went missing." reads oddly; "No words came back" would be plainer. |
| 14 | rough | accepted by the lead: the heading repeats the answer and the choice | After an answer the page scrolls past the choices to the board, so the marks "The answer" and "Your choice" are off screen on both desktop and phone. q-d-1-wrong.png, q-m-1-wrong.png |
| 15 | wrong | fixed, retested 24 Dec on 5195: the second press cancels (doubleclick.mjs, 0 to 400 ms) | Pressed Listen twice quickly, before the sound had loaded. The sound plays while the button says "Listen again" and the question opens over it. It happens every time with 0 or 20 ms between presses, and not at 60 ms or more, with the sound served from this machine. The window is the time the sound takes to load, so it should be longer on a real connection. The second press should cancel, or be ignored. (doubleclick.mjs) |
| 16 | wrong | fixed, retested 24 Dec on 5195: the warning now sits with the boards | Own clip: typed words that do not match the recording. The page says "Here is what was said." above the wrong words and "It lost 8 of 9 words". The warning "The typed words and the recording do not seem to match" is only inside the closed treble part. It belongs beside the board. |
| 17 | wrong | fixed, retested 24 Dec on 5195: focus goes to Stop, then back to the button after an error or a stop | Own clip by keyboard: pressing "Find the lost words" disables that button, so focus drops to the top of the page while the models run, and stays there after an error such as silence. Move focus to Stop, then back to the button after an error or a stop. |
| 18 | rough | fixed in 38d5b5e: nothing can play while the microphone records | "Record again": while the new recording runs, "Find the lost words" still works on the old one, and Listen can be played into the microphone. Disable the first and stop playback when recording starts. |
| 19 | rough | fixed, retested 24 Dec on 5195 | "Stopped." after pressing Stop is shown in the red error style, as if something had failed. |
| 20 | rough | closed: the text is gone | "Can I trust this?" calls clips "noticeably quieter". The file counts clips quieter by more than half a decibel, and nobody judged whether that is noticeable. Say "more than half a decibel quieter". |
| 21 | rough | open: a visitor's clip still gets one listen; the page says so | The same recording gives very different results. The Building alarm file, uploaded with its words typed, loses 21 of 22 words; the page's own copy loses 10. Over eight noise draws it lost 4 to 21 (seeds.sh). The page does say one listen can come out differently, but a visitor's own clip gets one draw and no count. Running a few draws would be fairer. |
| 22 | wrong | fixed in 38d5b5e, retested with own-swap.mjs | Own clip: chose ten.wav, pressed "Read my recording", then chose one.wav while it was being read. The wording box fills with the first clip's words over the second clip's sound. Confirming judged 1 second of sound against 22 words. Choosing a new clip should cancel the reading, or the old answer should be dropped. The same swap during the second step shows results for the old clip while the form names the new one. (own-swap.mjs) |
| 23 | wrong | fixed in 38d5b5e, retested: -20.1 LUFS for Listen and both boards | Own clip: the two boards do not match in loudness. Captured at the output: hearing loss and Listen -24.0 LUFS, young hearing -20.3. The opening clips are fine. Likely cause: levelFor measures the clip at 16 kHz, including hiss near 8 kHz that the browser then removes when it plays it. The opening clips are measured after they have been resampled. (sound2.mjs, ebur.sh) |
| 24 | wrong | fixed in 38d5b5e and e5d9921 | Own clip in a quiet place: the page says "The noise alone cost 2 words. The simulated hearing loss cost 2 more." No noise is added in "Quiet", so noise cannot be blamed. noiseAlone() needs a wording for the quiet setting. The young board's "same place, same noise" has the same problem. (own-swap.mjs, last part) |
| 25 | rough | open: goes to the new look, where one button plays each version | Played Listen, then pressed "Hear this one" on the hearing-loss board while it played. The sound stops instead of starting on that board, because both share one sound. The button said it would play. Pressing again works. |
| 26 | rough | fixed in 38d5b5e, retested with own-swap.mjs | After results, choosing a second own clip leaves the first clip's answer, boards and sign on the page until the new wording is confirmed, with nothing to say they belong to the old clip. |
| 27 | rough | fixed in 38d5b5e, retested with own-swap.mjs | A file chosen while recording is dropped without a word: the form goes on counting and then shows "Your recording". Record can also be pressed while a clip is being read; the wording box for the old clip then opens and takes focus in the middle of the recording. |
| 28 | rough | accepted by the lead: words keep their natural level inside a sentence | Single words differ in loudness by more than 1 dB. On the opening clips they come out between -18.8 and -25.4 LUFS, because each keeps its natural level within the sentence. None is startling. Listed because the aim was 1 dB for every version. |
| 29 | rough | fixed in 38d5b5e | "Always in the same noise" ("Can I trust this?") and "with fresh noise every time" (under the boards) read as a contradiction. Both are true: the noise is the same within a pair and new for each pair. Also, "the same recording at the same volume" describes the simulation, but the page now plays both versions at matched loudness and does not say so. |
| 30 | rough | fixed in 38d5b5e | Building alarm: "the middle result was 2 of 14 words lost with the hearing loss and 0 without it". The medians are 2.5 and 0.5; the page takes the lower of the two middle listens. Say "about". |

## Checked and sound: the two-board page, 24 Dec, on 5195

- Loudness at the output (sound2.mjs, ebur.sh). The player brings each version to -20 LUFS with its peak at or below 0.9. Opening clips: Listen, hearing loss and young hearing all come out between -20.1 and -20.3 LUFS, with the highest true peak at -2.6 dBFS (0.74). Own clip: see fault 23; the highest true peak was -1.8 dBFS (0.81).
- Before that change the player used one fixed gain for all versions, and the hearing-loss version came out 7.5 to 7.6 dB (RMS) above the young one. The 20 dB gap I first reported was measured in the files. Much of it was hiss above 7 kHz that the browser mostly removes.
- Main path, both clips: Listen, reading with the gaps, every answer, "I couldn't tell", both boards, every word on both boards, and the editable sign with its marks (emptied, full wording, 600 letter limit). The Building alarm has no question and shows the whole announcement with no error.
- Pressing Listen twice, 0 to 400 ms apart: the button always matches the sound.
- Switching clips while Listen plays, at the question, and while a board plays: the new clip starts fresh and silent.
- Own clip: read, correct, confirm, results, then a second clip and back to an opening clip. Empty wording is refused. Wrong wording gives a warning beside the boards. Silence gives a clear message. Noise with no speech asks for the words. Stop works in both steps, and a new run afterwards finishes.
- Nothing was sent before the wording was confirmed, in any run. Afterwards there was one request a clip, to /api/question, with the words and no sound.
- Numbers (numbers.mjs): the noise and hearing-loss figures were averaged again from the 27 clips in evidence/noise-or-hearing/result.json: 71, 30, 41, and the range 31 to 51. 72 had come from rounding 71.5, itself rounded from 71.48; it was corrected in 3394411. The second model's figures, the listener figures, the lost-word counts, the counts over 20 listens and the pair shown all agree with their files.

## Checked and sound: the earlier page, build of 0504d34

These lines describe the page with the treble control and the one-gain player, both since replaced.
- Loudness, from the files (loudness.py): after minus before is -0.02 (Building alarm), 0.00 (Ferry) and 0.00 (Station) LUFS gated; peaks are equal or lower.
- Loudness, captured at the output (sound.mjs), RMS and peak: Building alarm -0.52 and -0.75 dB, Ferry -0.27 and -0.64 dB. Never louder. The page then used one fixed gain for both.
- Counts by hand from result.json as it was in 0504d34: Building alarm lost 10 of 22, then 12 more. Ferry lost 6 of 24, then 4 more. The page agrees. The "20 listens" counts agree with evidence/listens/.
- The "Can I trust this?" figures match evidence/numbers.json. I did not recompute them from the raw data.
- Keyboard: everything is reachable, focus shows, nothing traps, focus moves to the question and to the answer.
- Computed text contrast: lowest 5.84 to 1. axe-core reports no violations. No sideways scrolling at 1366, 390, 320, 200% zoom, 400% zoom or doubled text.
- Files: over 20 seconds, not a sound and empty are refused with a clear message. wav, mp3 and 1 second clips are accepted.

- Own recording, frozen build of 0504d34, models served from this machine, page crossOriginIsolated true, 4 threads, 22 cores. A 10 second clip, from pressing the button to the result:

  | Run | First | Second | Third |
  |---|---|---|---|
  | A | 14.7 s | 11.8 s | 11.7 s |
  | B | 18.2 s | 14.2 s | not run |
  | C, machine load about 20 to 29 | 20.8 s | 16.6 s | 15.0 s |

  The first run includes loading the models from this machine, not the 107 MB download. In run C's third run the two listens through the simulation took 9 of the 15 seconds.
- Microphone: recording works, and stops by itself at 19.5 seconds. A 5 second recording took 12.7 s to a result. Refusal, silence, noise, no sound, empty and over 20 seconds each give a clear message. Stop works during the download, and a new run after it finishes.
- Privacy: across the own-clip runs, the only non-GET requests were to /api/question, and they held words, not sound.

## Not tested
- The real 107 MB download, a slow or dropped connection part way through it, and Stop while the models are listening.
- Firefox, Safari and a real phone. A real microphone: recording used Chromium's fake device, and refusal was a browser with no device.
- A real screen reader. I read the page's announcements and roles, not the spoken result.
- Questions written live by Claude Haiku; only saved ones were seen.
- The range 31 to 51, and the listener figures, were compared with their result files, not worked out again from raw data.
- The new look, which is still being built.
