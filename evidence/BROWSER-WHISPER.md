# Does the Whisper in this app miss the words people miss?

Mostly, yes. It is a little less close to the listeners than the version we tested first, and it does not beat the standard measures.

| | Whisper in the app | Whisper tested first |
|---|---|---|
| Listener missed the word, when Whisper missed it | **74%** (68 to 79) | 75% (70 to 81) |
| Listener missed the word, when Whisper got it | **19%** (15 to 24) | 19% (15 to 23) |
| Correlation with the share of words each listener got | **0.74** (0.69 to 0.79) | 0.77 (0.73 to 0.82) |

Ranges are 95% intervals from resampling whole listeners.

**Verdict under the rules in [PASSMARKS.md](PASSMARKS.md): usable, but different.** To count as the same, the correlation had to be within 0.03. It is 0.036 lower. The app quotes only the left-hand column.

## Against HASPI and STOI
Both are established ways to predict how well speech is understood. Unlike Whisper, they need a clean copy of the speech. We scored both in our own set-up.

| | Correlation | Whisper's lead | Resampling clips | Resampling listeners |
|---|---|---|---|---|
| HASPI | 0.70 | +0.035 | -0.029 to 0.098 | -0.026 to 0.100 |
| STOI | 0.70 | +0.042 | -0.017 to 0.099 | -0.022 to 0.109 |

The ranges include zero, so we do not say Whisper is better. We say it does about as well. The version tested first did have a lead; the one in this app does not show one.

## Why the two versions differ
The app uses an 8-bit copy of the same model (Whisper base.en) so that it is small enough to run in a browser. The program that runs it matters too. On a native runtime the same files gave a correlation of 0.76. On the WebAssembly runtime they gave 0.74, and 2.2% of words were judged differently. We had said beforehand that the project's own runtime would decide, so the lower figure is the one that counts. The other run is kept in `browser-whisper/result-ort1.24.3.json`.

## The test
313 recordings from the second Clarity Prediction Challenge: short sentences in noise, processed by hearing aids, heard by 15 people with hearing loss who repeated what they heard. 2,605 words. Whisper heard the same hearing-aid output, from the ear with less hearing loss. The app's hearing simulation was not used here.

## Limits
- 15 listeners, one kind of test sentence. These are not rates for station announcements.
- Run in Node on the same WebAssembly runtime (`onnxruntime-web`, through `vendor/ort-node-shim`) that the app loads in a browser. Results may shift slightly between browsers and processors.

## Run it again
The recordings are not in this repository. They come from the [Clarity project](https://claritychallenge.org/docs/cpc2/cpc2_intro) on Zenodo. The Zenodo page gives the licence as CC BY 4.0; the README inside the archive says CC BY-SA 4.0, with separate terms for the speech targets.

```
python evidence/browser-whisper/prepare.py CLARITY_DATA EARLIER_RESULTS WORK
node evidence/browser-whisper/transcribe.mjs WORK MODELS out.jsonl plain 3
python evidence/browser-whisper/score.py out.jsonl EARLIER_RESULTS result.json
node evidence/browser-whisper/numbers.mjs
```
`EARLIER_RESULTS` holds the listeners' words and the HASPI and STOI scores (`val_*.jsonl`, `g1_*.jsonl`). Python needs numpy, scipy, soundfile and jiwer.
