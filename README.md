# What Did It Say?

A ferry announcement says the life jackets are "in marked lockers and bins". Through a simulation of hearing loss, a speech model writes "in much longers of fins". That is one listen of 20, picked by a fixed rule: the one that lost the middle number of words. The wording changes each time, but over the 20 "marked" and "bins" were lost every time and "lockers" 18 times.

This page lets you hear a real announcement roughly as someone with hearing loss might, asks you to act on it, and then shows which words went missing. It ends with the announcement written down: a short sign you can edit, and the full wording, where every word that was lost in the listening and is missing from the sign is marked. That mark is a plain word check.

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
- The question and the sign, on 24 real announcements the prompt had not seen: **both missed the mark we set**, which was 22 of 24. 16 questions passed, and 18 signs kept every important word. So the page always shows the full wording beside the sign. [evidence/question/HELDOUT-RESULT.md](evidence/question/HELDOUT-RESULT.md)
- The same clip heard 20 times, with fresh noise each time: [evidence/listens/](evidence/listens/), made by `scripts/many-listens.mjs`. `scripts/typical-listen.mjs` picks the one the page shows
- Raising the treble on real announcements: [evidence/real-lift/](evidence/real-lift/)
- Unit tests: `npm test`

## What it is not

It is an approximate simulation, not a hearing test or medical advice. No one with hearing loss has checked its results.

## Credits and licences

The code is under the [MIT licence](LICENSE). Everything below keeps its own licence.

### Recordings

We cut each recording into short clips, changed it to 16 kHz mono, and added noise and a simulated hearing loss to the versions on the page. Clips made from CC BY-SA recordings are shared under the same licence. Every clip is listed in [media/SOURCES.json](media/SOURCES.json).

| Recording | By | From | Licence |
|---|---|---|---|
| [190 Park Ave, New York, NY 10017, USA - Train announcements at Grand Central](https://archive.org/details/aporee_56097_64137) | Carlo Patrao | radio aporee, Internet Archive | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Emergency evacuation announcement, School of Law, Singapore Management University](https://commons.wikimedia.org/wiki/File:Emergency_evacuation_announcement%2C_School_of_Law%2C_Singapore_Management_University_-_20170122.webm) | Smuconlaw (Wikimedia Commons user Sgconlaw) | Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Staten Island Ferry, New York, USA - Safety announcement](https://archive.org/details/aporee_66325_76950) | Peter Stets | radio aporee, Internet Archive | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) |
| [Starflyte Arrival](https://commons.wikimedia.org/wiki/File:Starflyte_Arrival.ogg) | Aebion | Wikimedia Commons | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Emergency under control announcement, School of Law, Singapore Management University](https://commons.wikimedia.org/wiki/File:Emergency_under_control_announcement%2C_School_of_Law%2C_Singapore_Management_University_-_20170122.webm) | Smuconlaw (Wikimedia Commons user Sgconlaw) | Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Upper Bay - Safety Announcement, Staten Island Ferry](https://archive.org/details/aporee_40381_46115) | Carlo Patrao | radio aporee, Internet Archive | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Starflyte Departure](https://commons.wikimedia.org/wiki/File:Starflyte_Departure.ogg) | Aebion | Wikimedia Commons | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Flight announcement-06March2013](https://commons.wikimedia.org/wiki/File:Flight_announcement-06March2013.ogg) | Subhashish Panigrahi | Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Flight cabin announcement-14February2013](https://commons.wikimedia.org/wiki/File:Flight_cabin_announcement-14February2013.ogg) | Subhashish Panigrahi | Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Testing of the public address system, School of Law, Singapore Management University](https://commons.wikimedia.org/wiki/File:Testing_of_the_public_address_system%2C_School_of_Law%2C_Singapore_Management_University_-_20161227.webm) | Smuconlaw (Wikimedia Commons user Sgconlaw) | Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [W Bank Rd, Belfast BT3 9BY, UK - Stenaline Ferry – Belfast to Cairnryan – Pandemic Intercom](https://archive.org/details/aporee_53806_61512) | Sylvia Shale | radio aporee, Internet Archive | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Pennsylvania Station, Baltimore, MD, USA - penn station (including sound of train announcement)](https://archive.org/details/aporee_34371_71581) | mzhou | radio aporee, Internet Archive | [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/) |

### Speech models

The browser downloads these; they are not in this repository.

- **Whisper base.en** by OpenAI, [Apache-2.0](https://huggingface.co/openai/whisper-base.en). The file we load is an 8-bit ONNX conversion of it by [onnx-community](https://huggingface.co/onnx-community/whisper-base.en_timestamped/tree/fa239a41836c3305f6beec180e5940f3823ff5b8), at that exact version. Its page names OpenAI's model as the source.
- **stt_en_conformer_ctc_small** by NVIDIA, [CC BY 4.0](https://huggingface.co/nvidia/stt_en_conformer_ctc_small). We use the 8-bit ONNX conversion by [BranchKit](https://huggingface.co/branchkit/nemo-ctc-en-conformer-small-onnx), under the same licence. Used for the prepared clips and in our tests.

### Data

- **Listener results** in our test of Whisper come from the [2nd Clarity Prediction Challenge dataset](https://doi.org/10.5281/zenodo.17045970), by the Clarity project. Its Zenodo page says CC BY 4.0, and the README inside the archive says CC BY-SA 4.0. We follow the stricter one, so our derived tables in [evidence/browser-whisper/](evidence/browser-whisper/) are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). No audio or listener answers from the dataset are copied here. The dataset's authors ask to be cited as: J. Barker, M. A. Akeroyd, W. Bailey, T. J. Cox, J. F. Culling, J. Firth, S. Graetzer and G. Naylor, "The 2nd Clarity Prediction Challenge: A Machine Learning Challenge for Hearing Aid Intelligibility Prediction".
- **Hearing profiles** come from NHANES, a public health survey by the US National Center for Health Statistics.

### Fonts and libraries

Hammersmith One and Cabin, both under the SIL Open Font License, through Fontsource. Transformers.js (Apache-2.0) and ONNX Runtime Web (MIT) run the models.
