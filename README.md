# What Did It Say?

A ferry announcement says "At no time are you allowed to leave any personal belongings unattended on the ferry." In a busy place, with typical young hearing, a speech model catches nearly all of it. With a simulated hearing loss, in the same noise, it writes "leave any personal warnings on a ten-minute lockdown."

This page lets you hear a real announcement roughly as someone with hearing loss might, and asks you to act on it. Then it puts two listeners side by side, in the same place and the same noise, and shows which words each one lost. It ends with the announcement written down: a short sign you can edit, with the full wording under it. The page names the lost words that are not on the sign, and asks you to check any number or “not” that is missing. All 27 announcements from our tests can be explored too.

You can also record or upload an announcement of your own. You confirm the wording first, and the recording never leaves your device.

## Run it

Needs Node 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. The prepared announcements work straight away, with no key and no model download.

To run the built version: `npm run build`, then `npm start`.

**Live questions.** The question and the sign for your own announcement are written by Claude Haiku through `POST /api/question`. Set `ANTHROPIC_API_KEY` in the server's environment to turn that on. The prepared announcements always use saved replies that Haiku wrote earlier. Without a key, your own announcement still gets the word check, without a question.

**Speech models offline.** Your own clips need a speech model, about 80 MB, which the browser downloads the first time and then keeps. If the connection drops, the download carries on from where it stopped. To serve local copies while developing, set `WP_MODELS` to a folder holding `base/`, and `VITE_MODEL_BASE=/models/`.

## How it works

1. The recording is played at 65 dB, with noise in the shape of the voice added 6 dB below it.
2. Sound that would be too soft for the chosen hearing profile is covered with noise. The profiles are real hearing tests from NHANES, a US health survey.
3. Whisper listens twice in the same noise: once with typical young hearing, once with the hearing loss. Its words are matched against the words that were said.
4. Claude Haiku reads the announcement and the lost words, then writes one question and one short sign. Code checks that every number, time and name on the sign was in the announcement.
5. Code names the lost words that are not on the sign, and any number or negative the sign leaves out. It compares words, not meaning.

All sound work runs in the browser. Recordings never leave the device; only the words are sent to write the question.

## Models

| Model | Job | Where it runs |
|---|---|---|
| Whisper base.en (OpenAI), 8-bit | Listens, and marks lost words | Browser |
| Conformer-CTC (NVIDIA NeMo), 8-bit | Second opinion in our tests | Node |
| Claude Haiku 5.5 (Anthropic) | Writes the question and the sign | Server |

## How it was tested

- **Against people.** We compared Whisper with 15 people with hearing loss on 313 recordings of sentences in noise, already processed by hearing aids. The listener also missed 74 in 100 of the words Whisper missed, and 19 in 100 of the words it caught.
- **Noise, or hearing loss?** We played 27 real announcements to Whisper 20 times each way, always in the same noise. In this simulation the speech model caught 71 in 100 words with typical young hearing and 30 in 100 with the hearing loss. That is 41 more of every 100 words lost to the model than with the noise alone, with a likely range of 31 to 51. A second speech model heard the same sounds and caught 56 and 40. Both lost more with the hearing loss on every one of the 27.
- **The announcements were not hand-picked.** Rules written beforehand chose the one that opens the page and the others you can answer. For the newest eight, Haiku was asked once about each of 14 announcements, a separate check compared every question and sign with the words really said, and only those that passed went in, unedited.
- **Rules first.** Each test's rules and pass mark were committed before it ran.

Methods, full results and notes are in [evidence/](evidence/README.md). Unit tests: `npm test`.

This is an approximate simulation, not a hearing test or medical advice. The misheard words are a speech model's.

## Credits and licences

The code is under the [MIT licence](LICENSE). The recordings, photo, fonts and speech models keep their own licences, listed in [CREDITS.md](CREDITS.md).
