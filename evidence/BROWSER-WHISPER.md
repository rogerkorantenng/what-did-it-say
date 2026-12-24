# Does the Whisper in this app miss the words people miss?

Mostly, yes. It is a little less close to the listeners than the version we tested first, and it does not beat the standard measures.

| | Whisper in the app | Whisper tested first |
|---|---|---|
| Listener missed the word, when Whisper missed it | **74%** (68 to 80) | 75% (70 to 81) |
| Listener missed the word, when Whisper got it | **19%** (15 to 23) | 19% (15 to 23) |
| Correlation with the share of words each listener got | **0.74** (0.69 to 0.79) | 0.77 (0.73 to 0.82) |

Ranges are 95% intervals from resampling whole listeners.

**Verdict under the rules in [PASSMARKS.md](PASSMARKS.md): usable, but different.** To count as the same, the correlation had to be within 0.03. It is 0.034 lower. The app quotes only the left-hand column.

## Against HASPI and STOI
Both are established ways to predict how well speech is understood. Unlike Whisper, they need a clean copy of the speech. We scored both in our own set-up.

| | Correlation | Whisper's lead | Resampling clips | Resampling listeners |
|---|---|---|---|---|
| HASPI | 0.70 | +0.037 | -0.026 to 0.100 | -0.024 to 0.103 |
| STOI | 0.70 | +0.044 | -0.014 to 0.102 | -0.020 to 0.112 |

The ranges include zero, so we do not say Whisper is better. We say it does about as well. The version tested first did have a lead; the one in this app does not show one.

## Three runs
The app uses an 8-bit copy of the same model (Whisper base.en) so that it is small enough to run in a browser. The program that runs it matters too, so the clips were run three times:

| Run | Correlation | Files |
|---|---|---|
| Native runtime | 0.761 | `whisper-raw-ort1.24.3.jsonl`, `result-ort1.24.3.json` |
| WebAssembly runtime, as in the browser | 0.737 | `whisper-raw.jsonl`, `result.json` |
| The app's own `loadWhisper` on that runtime. **This one is quoted** | 0.740 | `whisper-raw-engine.jsonl`, `result-engine.json` |

The native and WebAssembly runs judged 2.2% of words differently. The app's filters for looped and invented text changed another 0.35%. Which run would count was written down before each one.

## The test
313 recordings from the second Clarity Prediction Challenge: short sentences in noise, processed by hearing aids, heard by 15 people with hearing loss who repeated what they heard. 2,605 words. Whisper heard the same hearing-aid output, from the ear with less hearing loss. The app's hearing simulation was not used here, so this test does not show that the simulation is right.

## Limits
- 15 listeners, one kind of test sentence. These are not rates for station announcements.
- Run in Node on the same WebAssembly runtime (`onnxruntime-web`, through `vendor/ort-node-shim`) that the app loads in a browser, not in a browser window. Results may shift slightly between browsers and processors.

## Run it again
The recordings are not in this repository. They come from the [Clarity project](https://claritychallenge.org/docs/cpc2/cpc2_intro) on Zenodo. The Zenodo page gives the licence as CC BY 4.0; the README inside the archive says CC BY-SA 4.0, with separate terms for the speech targets.

```
python evidence/browser-whisper/prepare.py CLARITY_DATA EARLIER_RESULTS WORK
node evidence/browser-whisper/transcribe-engine.mjs WORK MODELS engine.jsonl
python evidence/browser-whisper/score.py engine.jsonl EARLIER_RESULTS result-engine.json
node evidence/browser-whisper/numbers.mjs
```
`EARLIER_RESULTS` holds the listeners' words and the HASPI and STOI scores (`val_*.jsonl`, `g1_*.jsonl`). Python needs numpy, scipy, soundfile and jiwer. `transcribe.mjs` makes the other two runs.
