# What Did It Say?

A ferry announcement says the life jackets are "in marked lockers and bins". Through a simulation of hearing loss, a speech model writes "in much longers of fins". That is one listen of 20, picked by a fixed rule: the one that lost the middle number of words. The wording changes each time, but over the 20 "marked" and "bins" were lost every time and "lockers" 18 times.

This page lets you hear a real announcement roughly as someone with hearing loss might, asks you to act on it, and then shows which words went missing. It ends with a short sign that keeps the facts someone has to act on.

You can also record or upload an announcement of your own.

## Run it

Needs Node 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. The prepared announcements work straight away, with no key and no model download.

To run the built version: `npm run build`, then `npm start`.

**Live questions.** The question and the sign for a new announcement are written by Claude Haiku through `POST /api/question`. Set `ANTHROPIC_API_KEY` in the server's environment to turn that on. Without a key, the prepared announcements use saved replies that Haiku really wrote, and new announcements still get the word check without a question.

**Speech models offline.** Your own clips need two speech models, which the browser downloads the first time. To serve local copies while developing, set `WP_MODELS` to a folder holding `base/` and `second-small/`, and `VITE_MODEL_BASE=/models/`.

## How it works

1. The recording is played at 65 dB, with noise in the shape of the voice added 6 dB below it.
2. Sound that would be too soft for the chosen hearing profile is covered with noise. The profiles are real hearing tests from NHANES, a US health survey.
3. Whisper listens to the result. Its words are matched against the words that were said.
4. Claude Haiku reads the announcement and the lost words, then writes one question and one short sign. Code checks that every number, time and name on the sign was in the announcement.
5. An optional control raises everything above 2 kHz by 12 dB, then brings the loudness back to the original's, never above its peak. Whisper and a second model both listen again.

All sound work runs in the browser. Recordings never leave the device; only the words are sent to write the question.

## Models

| Model | Job | Where it runs |
|---|---|---|
| Whisper base.en (OpenAI), 8-bit | Listens, and marks lost words | Browser |
| Conformer-CTC (NVIDIA NeMo), 8-bit | Second opinion | Browser |
| Claude Haiku 5.5 (Anthropic) | Writes the question and the sign | Server |

## What is tested

- Whisper against people: [evidence/BROWSER-WHISPER.md](evidence/BROWSER-WHISPER.md)
- The rules, written before each test: [evidence/PASSMARKS.md](evidence/PASSMARKS.md)
- The question and the sign: [evidence/question/](evidence/question/)
- The same clip heard 20 times, with fresh noise each time: [evidence/listens/](evidence/listens/), made by `scripts/many-listens.mjs`. `scripts/typical-listen.mjs` picks the one the page shows
- Raising the treble on real announcements: [evidence/real-lift/](evidence/real-lift/)
- Unit tests: `npm test`

## What it is not

It is an approximate simulation, not a hearing test or medical advice. No one with hearing loss has checked its results.

## Recordings and data

Every recording, with its creator, licence and source page, is listed in [media/SOURCES.json](media/SOURCES.json). The clips keep their own licences. Listener data used in the tests comes from the Clarity project and is not copied here.
