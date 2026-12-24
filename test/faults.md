# Faults

Scripts are in test/browser/. Screenshots go to test/browser/out/shots/ (not in git; set TEST_OUT to move them).
Bad: **blocks** (main path stops), **wrong** (misleads or misbehaves), **rough** (untidy).
"Fixed" is written only after a retest.

| # | Bad | State | What I did, what happened, what should happen |
|---|---|---|---|
| 1 | wrong | open | Pressed Listen, then chose another announcement while it played. The new announcement's question opens at once, before it has been heard or read, and focus jumps to it. The play button also says "Listen again" for a sound that was never played. When there is no question, the whole answer board opens instead. The new announcement should start fresh. Cause: in main.js `play-before` calls `ask()` after playback ends without checking the announcement is still the same one, and `playWhich` relabels the button for the old one. (question.mjs, "switch while playing") |
| 2 | wrong | open | The sound could not be fetched (offline, or the file refused). The page shows "Failed to fetch" and still asks the question, though nothing was heard. It should give a plain message and not move on. With a 404 the message is plain, but it moves on as well. offline-listen.png |
| 3 | wrong | open | Raised the treble on Building alarm. The page says "the speech model wrote down nothing at all". result.json shows it wrote "and" (`checks.after.raw`), which our filter threw away as a guess. Say that what it wrote was discarded as a guess. The same sentence is used on the board when the first reading is empty. |
| 4 | wrong | open | Building alarm: "It got worse: 0 words came back and 14 went missing" stands as the result of raising the treble. The lifted announcement was also 5.4 dB quieter before the noise went on (my own measure of original.wav and lifted.wav: 5.43 dB gated), so treble and level changed together. The reason is in a small bullet below. The heading should not put it all down to treble, or this sample should not be the first one. |
| 5 | wrong | open | The introduction to the treble says it moves loudness up "without turning the announcement up". True, but on Building alarm it is turned down by 5.4 dB, which a visitor would not guess from that sentence. Goes with 4. |
| 6 | wrong | open | Building alarm, any answer: "Miss that, and you would avoid the stairs and might take the lifts instead." The recording says to use the staircase, and the model did catch "by the nearest exit staircase", so nothing supports "avoid the stairs". |
| 7 | wrong | open | Ferry, any answer: "you would look in the engine room and miss the life jackets." The engine room is only one of our wrong choices. Nothing in the announcement or the result says a person would go there. |
| 8 | wrong | open | Screen reader: `#sound-state`, `#lift-state` and `#board-note` are not live regions, so "Playing", "Finished playing", "Stopped" and load errors are never announced. The treble verdict is not announced either and focus stays on the button. Announce start, end and errors, but not the running seconds, which change every frame. |
| 9 | wrong | open | The question route hung. After "Read it with the gaps" or Listen nothing tells the visitor a question is coming, for up to 30 seconds. Then the board opens and takes focus. It should say it is waiting and offer to go on. qslow.png |
| 10 | wrong | open | The sample list returned 404. The message is good, but Listen and "Read it with the gaps" still look usable: they throw errors and open an empty white box. They should be disabled. list404.png |
| 11 | rough | open | Phone, 390 wide: the circle for "Sound that was spoken but is lost" is left at the end of one line and its words start the next. The same happens to "No change" under the second strip. Keep each symbol with its words. m-evacuate-stairs-4-full.png |
| 12 | rough | open | The word list reads "wardens., Please, use, the, lifts." Full stops from the sentence sit beside the commas. |
| 13 | rough | open | "It got worse: 0 words came back and 14 went missing." reads oddly; "No words came back" would be plainer. |
| 14 | rough | open | After an answer the page scrolls past the choices to the board, so the marks "The answer" and "Your choice" are off screen on both desktop and phone. q-d-1-wrong.png, q-m-1-wrong.png |

## Checked and sound
- Loudness, from the files (loudness.py): after minus before is -0.02 (Building alarm), 0.00 (Ferry) and 0.00 (Station) LUFS gated; peaks are equal or lower.
- Loudness, captured at the output (sound.mjs), RMS and peak: Building alarm -0.52 and -0.75 dB, Ferry -0.27 and -0.64 dB. Never louder. The page uses one fixed gain for both.
- Counts by hand from result.json: Building alarm lost 8 of 22, then 14 more; second model 14 then 21 of 22. Ferry lost 6 of 24, then 3 more; second model 7 then 14 of 22. The page agrees.
- The "Can I trust this?" figures match evidence/numbers.json. I did not recompute them from the raw data.
- Keyboard: everything is reachable, focus shows, nothing traps, focus moves to the question and to the answer.
- Computed text contrast: lowest 5.84 to 1. axe-core reports no violations. No sideways scrolling at 1366, 390, 320, 200% zoom, 400% zoom or doubled text.
- Files: over 20 seconds, not a sound and empty are refused with a clear message. wav, mp3 and 1 second clips are accepted.

## Not tested yet
- Own recording from pressing the button to the result. One run finished in 9.2 s but the page had reloaded underneath it, so that figure does not count.
- Microphone recording and refusal, silence, noise, stopping, running twice.
