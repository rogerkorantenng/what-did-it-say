# What Did It Say?

A ferry announcement says "At no time are you allowed to leave any personal belongings unattended on the ferry." In a busy place, with typical young hearing, a speech model catches nearly all of it. With a simulated hearing loss, in the same noise, it writes "leave any personal warnings on a ten-minute lockdown."

This page lets you hear a real announcement roughly as someone with hearing loss might, and asks you to act on it. Then it puts two listeners side by side, in the same place and the same noise, and shows which words each one lost. It ends with the announcement written down: a short sign you can edit, and the full wording, with every lost word that is missing from the sign marked.

You can also record or upload an announcement of your own. You confirm the wording first, and the recording never leaves your device.

## Run it

Needs Node 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. The prepared announcements work straight away, with no key and no model download.

To run the built version: `npm run build`, then `npm start`.

**Live questions.** The question and the sign for a new announcement are written by Claude Haiku through `POST /api/question`. Set `ANTHROPIC_API_KEY` in the server's environment to turn that on. Without a key, the prepared announcements use saved replies that Haiku really wrote, and new announcements still get the word check without a question.

**Speech models offline.** Your own clips need a speech model, about 80 MB, which the browser downloads the first time and then keeps. If the connection drops, the download carries on from where it stopped. To serve local copies while developing, set `WP_MODELS` to a folder holding `base/`, and `VITE_MODEL_BASE=/models/`.

## How it works

1. The recording is played at 65 dB, with noise in the shape of the voice added 6 dB below it.
2. Sound that would be too soft for the chosen hearing profile is covered with noise. The profiles are real hearing tests from NHANES, a US health survey.
3. Whisper listens twice in the same noise: once with typical young hearing, once with the hearing loss. Its words are matched against the words that were said.
4. Claude Haiku reads the announcement and the lost words, then writes one question and one short sign. Code checks that every number, time and name on the sign was in the announcement.
5. Code marks, in the full wording, each lost word that is not on the sign. It compares words, not meaning.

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
- **The example was not hand-picked.** A rule written beforehand chose the two announcements on the page from 26.
- **Rules first.** Each test's rules and pass mark were committed before it ran.

Methods, full results and notes are in [evidence/](evidence/README.md). Unit tests: `npm test`.

This is an approximate simulation, not a hearing test or medical advice. The misheard words are a speech model's.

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
