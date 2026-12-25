# What Did It Say?

An announcement on a ferry is said once, over the engines, and then it is gone. This page lets someone who hears well find out what that is like when some of the words do not arrive, and then shows the same message written down.

Try it: https://what-did-it-say.vercel.app

1. **Listen.** A real Staten Island Ferry safety message plays through an approximate simulation of hearing loss, in the noise of a busy place. "Read instead" goes through the same steps without sound, and asks you to type your answer.
2. **Answer.** "What were you told not to leave on the ferry?"
3. **See what was lost.** The wording appears on the water: "At no time are you allowed to leave any personal belongings unattended on the ferry." The words a speech model lost lie under the surface, with what it wrote in their place: "warnings" for "belongings", "a ten-minute lockdown" for "the ferry".
4. **Hear it with young hearing.** The same announcement plays in the same noise, and the words rise.
5. **See it written down.** A short sign you can change or print, with the full wording under it. The page names the lost words that are not on the sign, and asks you to check a number or a “not” that is missing or was never said.

"Another announcement" goes through ten, and nine of them have a question. "All 27" lists every announcement from our tests.

### Check my announcement

For whoever makes the announcement, at a station, a school, a clinic or on a ferry. Type it or record it, or tap one of four examples: three we wrote ourselves, and a real one from Grand Central.

1. The words most at risk are marked at once, from how often each was lost when we played 528 announcement sentences through the simulation. If you record it, the marks are what was lost from your own voice.
2. Claude Haiku writes a clearer script and a short sign. Code compares both with your wording: numbers, times, names, places, conditions and every "do not". If a script would lose one, you do not get the script, and the page says what was wrong. Code also writes "I repeat", word for word.
3. You leave with the script to read out and the sign to show full screen or print, both yours to change.
4. The page counts the facts that got through in your wording, in the clearer script, and on the sign. On your own announcement that count comes first: record your wording, then the script, and compare.

## Your own recording

You can also record or upload an announcement of your own. You confirm the wording first, and the recording never leaves your device.

## Run it

Needs Node 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. The prepared announcements work straight away, with no key and no model download.

To run the built version: `npm run build`, then `npm start`.

**Live questions.** The question and the sign for your own announcement are written by Claude Haiku through `POST /api/question`, and the clearer script through `POST /api/reword`. Set `ANTHROPIC_API_KEY` in the server's environment to turn that on. The prepared announcements use replies that Haiku wrote earlier. They come with the page, so nothing is sent for them. Without a key, your own announcement still gets the word check, without a question.

**Speech models offline.** Your own clips need a speech model, about 80 MB, which the browser downloads the first time and then keeps. If the connection drops, the download carries on from where it stopped. To serve local copies while developing, set `WP_MODELS` to a folder holding `base/`, and `VITE_MODEL_BASE=/models/`.

## How it works

1. The recording is played at 65 dB, with noise in the shape of the voice added 6 dB below it.
2. Sound that would be too soft for the chosen hearing profile is covered with noise. The profiles are real hearing tests from NHANES, a US health survey.
3. Whisper listens twice in the same noise: once with typical young hearing, once with the hearing loss. Its words are matched against the words that were said.
4. Claude Haiku reads the announcement and the lost words, then writes one question and one short sign. Code checks that every number, time and name on the sign was in the announcement.
5. Code names the lost words that are not on the sign. It also asks for a second look when a number, a time or a “not” differs, when an opposite is turned round, such as “on” for “off”, or when the sign lets people off something. It compares words, not meaning, so read the sign against the full wording under it.

All sound work runs in the browser. Recordings never leave the device; only the words are sent to write the question.

## Models

| Model | Job | Where it runs |
|---|---|---|
| Whisper base.en (OpenAI), 8-bit | Listens, and marks lost words | Browser |
| Conformer-CTC (NVIDIA NeMo), 8-bit | Second opinion in our tests | Node |
| Claude Haiku 5.5 (Anthropic) | Writes the question, the clearer script and the sign | Server |
| Kokoro 82M (hexgrad) | Reads the ready examples aloud | Our tests |

## How it was tested

- **Against people.** We compared Whisper with 15 people with hearing loss on 313 recordings of sentences in noise, already processed by hearing aids. The listener also missed 74 in 100 of the words Whisper missed, and 19 in 100 of the words it caught.
- **Noise, or hearing loss?** We played 27 real announcements to Whisper 20 times each way, always in the same noise. In this simulation the speech model caught 71 in 100 words with typical young hearing and 30 in 100 with the hearing loss. That is 41 more of every 100 words lost to the model than with the noise alone, with a likely range of 31 to 51. A second speech model heard the same sounds and caught 56 and 40. Both lost more with the hearing loss on every one of the 27.
- **The announcements were not hand-picked.** Rules written beforehand chose the one that opens the page and the others you can answer. For the newest eight, Haiku was asked once about each of 14 announcements, a separate check compared every question and sign with the words really said, and only those that passed went in, unedited.
- **The clearer script, on 30 announcements it had not seen.** 27 got a script, 2 were turned down by the check and 1 was read as having nothing to act on. A separate reader (another AI model, shown neither the code nor its verdict) found that 25 of the 27 kept every fact, short of our mark of 95 in 100, and one said an instruction again without its "if", where the mark was none. What it found went into the check. The same computer voice read both wordings, with noise as loud as the voice and the simulated hearing loss. Whisper caught 34 of every 100 facts before and 49 after (likely range of the gain 8 to 23). The second speech model caught 22 and 29 (1 to 13). With Whisper 19 did better, 2 the same and 6 worse; with the second model 13, 6 and 8. So the page shows both counts where it has them and lets you keep your own words. An earlier version, on 30 others, gained less and lost more facts; both results are in the evidence notes.
- **Messages as people type them.** We wrote none of these ourselves: another AI model wrote 40 everyday messages of 25 to 70 words, with a key of their facts. On the first 20, 12 got a script and 8 a short sign, and the reader found one script and three signs unsafe. We changed the check and used the other 20: 15 got a script and 13 a short sign, no fact people must act on was lost from any of them, and one message had a script and sign that called "number twelve" a bus, which nobody had said. Our marks were 18, 16 and no unsafe ones. The messages, marks and replies are in [evidence/typed/](evidence/typed/RULE.md).
- **With people.** Nine people, four of them with hearing difficulties, took our five-minute [listening test](https://five-minute-listening.vercel.app/?p=try): hear six announcements, type what you catch. It is a separate page from the app.
- **Rules first.** Each test's rules and pass mark were committed before it ran.

Methods, full results and notes are in [evidence/](evidence/README.md). Unit tests: `npm test`.

This is an approximate simulation, not a hearing test or medical advice. The misheard words are a speech model's.

## What brings the key words back

We compared four other ways of giving the same 27 announcements, with 20 listens by each speech model to the louder and the slower versions. For "said twice", a word counts if either of two listens caught it. These are the key words caught in every 100, with the simulated hearing loss and the same background noise. Key words are the ones a listener must act on, listed for each announcement before the test.

| The announcement | Whisper | Second model (Conformer) |
|---|---|---|
| As it is | 26 | 32 |
| Louder: the voice up 6 dB | 52 | 48 |
| Slower: at 80% of its speed | 26 | 32 |
| Said twice | 34 | 38 |
| Louder and said twice | 57 | 52 |

By the rule we set beforehand, louder helped, with or without saying it twice. Slowing the recording down made no clear difference. Saying it twice gained 7 words in 100 with Whisper, under the 10 the rule asks for. Speech models did the listening, not people. "Slower" is a computer stretching the recording, not a person speaking slowly.

The rule and the ranges are in [evidence/help/RULE.md](evidence/help/RULE.md), and the results for every announcement in [evidence/help/result.json](evidence/help/result.json).

## Credits and licences

The code is under the [MIT licence](LICENSE). The recordings, photo, fonts and speech models keep their own licences, listed in [CREDITS.md](CREDITS.md).
