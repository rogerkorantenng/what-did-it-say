# What Did It Say? (first planned as "Which Platform?")

Hear an announcement roughly as someone with hearing loss might. Act on it. Then see which words went missing, lift the treble, and let a second speech model check whether they came back.

## What we may claim
- Allowed: "In 313 recordings of sentences in noise, heard by 15 people with hearing loss who wore hearing aids, when Whisper missed a word the listener missed it 74% of the time; when Whisper got it, 19%." Always with that context. Never as a rate for station announcements.
- Allowed: Whisper followed the listeners' scores about as closely as HASPI and STOI, two standard measures, in our own set-up of them. Not "better than".
- Allowed: what happened to the clip on screen.
- Not allowed: any count of people; any general claim for the lift, until evidence/REAL-LIFT.md says so; any claim that a person with hearing loss has checked it; "hearing test", "diagnosis".
- The hearing simulation is approximate, and the page says so beside the play button.

## Screens (one page)
1. **Listen.** One announcement, one big play control. "Listen as it might be heard" and, equal in size, "Read it with the gaps".
2. **Act.** One question about it with platform-sign answers (e.g. 5, 9, 15, 50). The visitor picks.
3. **Reveal.** The full announcement on an enamel board. Lost words are marked by shape and text, with what the model heard instead. Press a word to hear just that part, before and after.
4. **Lift the treble.** Same loudness, before and after. Words that came back, words still lost, words newly lost. The second model's verdict beside it. If it did not help, say so.
5. **Your own.** Record, or drop a file. Runs in the browser; the sound never leaves the device. Settings visible: hearing, room noise.
6. **How far to trust this.** The evidence, its limits, sources, models.

## Files and owners
| Files | Owner |
|---|---|
| src/engine/, src/worker.js, test/engine*, scripts/precompute.mjs | Engine helper |
| media/ (recordings, SOURCES.json, licences) | Recordings helper |
| api/, server/, src/question.js, test/question*, evidence/question/ | Question helper (Haiku) |
| evidence/ except evidence/question/ | Evidence helper |
| index.html, src/ui/, src/main.js, src/styles.css, package.json, README, PLAN | Lead |
| test/faults.md and browser tests in test/browser/ | Tester, once a version runs |

## Contracts
Engine, all audio is mono Float32Array at 16 kHz:
- `decode(blobOrArrayBuffer) -> Promise<Float32Array>`; max 20 s
- `hear(samples, {hearing, room, seed}) -> Float32Array`: room noise, then the approximate hearing loss. This exact sound is what the visitor plays and what the models get.
- `lift(samples) -> Float32Array`: +12 dB above 2 kHz sloping from 1 kHz, matched to the same K-weighted loudness, peak never above the original's peak
- `align(refWords, heardWords) -> [{word, lost, heardAs}]`; digits and number words count as equal
- `analyse(samples, {hearing, room, transcript?}, onStage) -> Result`
- Result: `{transcript, words:[{word,start,end, before:{lost,heardAs}, after:{lost,heardAs}, second:{before:{lost,heardAs}, after:{lost,heardAs}}}], heard:{before,after}, second:{before,after}, settings, seconds}`
- hearing: `typical60s | typical70s | quarter70s` (real NHANES profiles). room: `quiet | busy | packed`. Defaults quarter70s, busy.
- Samples: `public/samples/<id>/{original,lifted,before,after}.wav|mp3`, `result.json` (same Result), made by scripts/precompute.mjs from the same engine code.
Question, `POST /api/question {transcript, words} -> {question, choices[2..4], answer, ifMissed, sign, source:"live"|"saved"}`. Code checks the answer and every fact on the sign against the transcript.

## Order
1. Models measured in the browser; recordings found; pass mark for the lift on real recordings written before any result.
2. Engine and question route. Page built against the contract at the same time.
3. Precompute samples, join, browser tester.
4. Fix, phone, keyboard, reduced motion, README.
