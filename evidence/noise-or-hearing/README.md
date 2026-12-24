# How much goes to the noise, and how much to the simulated hearing loss?

In our simulation, the hearing loss takes far more. We played 27 real announcements in the same room noise, 20 times with typical young hearing and 20 times with the page's default hearing loss. The page's Whisper wrote down what it caught.

| What Whisper heard | Words kept |
|---|---|
| The recording, nothing added | 89.0% |
| With room noise, young hearing | 71.5% |
| With the same noise and the hearing loss | 30.2% |

| Where the words went | Of every 100 | 95% range, by recording | By uploader |
|---|---|---|---|
| Lost before anything was added | 11.0 | 4.3 to 19.6 | 4.7 to 15.4 |
| Taken by the noise | 17.5 | 9.3 to 26.0 | 8.5 to 23.5 |
| **Added by the hearing loss** | **41.3** | 31.0 to 51.1 | 31.3 to 52.0 |

The rules were committed before the author had seen any paired listen: [PASSMARKS.md](../PASSMARKS.md), part D. No clip was left out. A second count of the words by separate code agrees to within 1.4 points.

## What this does not show
- **It is not a measurement of people.** A speech model listened to a simulation. "Young hearing" means 0 dB of loss at every frequency, a reference line and not a person.
- **The size depends on the model.** A second model, a NeMo Conformer, heard the same clips and the same 20 pairs of sounds (`second.mjs`, `second.jsonl`, `both.mjs`, `both.json`). It kept 76.5% of the untouched recordings, 55.9% in noise with young hearing and 39.8% with the loss. That is 16 more in every 100 (10 to 22 by recording), not 41, and for that model the noise took about 21. By our rules Whisper's figures allow "most of the loss comes from the hearing loss". The second model does not support that, so we advise against saying it. An earlier note gave 56% and 39% from a run that was not saved; these figures replace it.
- **Whisper often gives up altogether.** It returned nothing in 198 of 540 listens with the loss, and in 16 of 540 with young hearing. A person would usually catch something. In the 289 pairs where both listens caught at least two words, the loss still added 33 points. We made this check after seeing the result (`collapses.py`, `collapses.json`).
- **The split depends on the order.** Noise is counted first. Hearing loss in a quiet room was not measured.
- Most of the written words came from a Whisper model and nobody had checked them by ear. That favours Whisper on the untouched recordings.
- 27 clips from 9 recordings and 6 uploaders, one hearing setting, one room.

## Every clip
Words kept, percent. The range is over the 20 pairs. "Hearing loss made the difference here" may be said of a clip only if the loss added at least 10 points and the range is above 0. That is true of all but the last two; pa-test only just passes.

| Clip | Untouched | Noise only | Noise and loss | Added by the loss | Range |
|---|---|---|---|---|---|
| ferry2-stairways | 100.0 | 91.7 | 7.3 | 84.3 | 77.0 to 90.3 |
| starflyte-gangway | 100.0 | 84.8 | 1.4 | 83.4 | 80.4 to 86.0 |
| starflyte-nosmoking | 82.4 | 77.1 | 0.3 | 76.8 | 73.8 to 79.4 |
| stena-blasts | 94.7 | 83.4 | 12.6 | 70.8 | 60.3 to 80.3 |
| starflyte-emergency | 100.0 | 71.7 | 1.3 | 70.3 | 57.7 to 81.7 |
| ferry2-help | 100.0 | 89.4 | 26.5 | 62.9 | 53.3 to 72.5 |
| evacuate-stairs | 100.0 | 98.9 | 39.3 | 59.5 | 45.2 to 73.6 |
| ferry-crew | 100.0 | 82.5 | 28.5 | 54.0 | 43.0 to 65.0 |
| starflyte-bins | 60.0 | 56.7 | 3.3 | 53.3 | 45.7 to 60.3 |
| ferry2-emergency | 95.0 | 89.5 | 41.2 | 48.3 | 38.0 to 59.0 |
| ferry-emergency | 100.0 | 92.7 | 46.2 | 46.5 | 37.7 to 56.5 |
| starflyte-seated | 86.4 | 46.8 | 0.5 | 46.4 | 38.6 to 54.1 |
| flight-remain-seated | 82.4 | 81.5 | 39.7 | 41.8 | 32.6 to 52.1 |
| starflyte-lifejackets | 84.2 | 38.2 | 0.0 | 38.2 | 27.1 to 48.9 |
| stena-staff | 100.0 | 35.0 | 0.0 | 35.0 | 23.6 to 47.1 |
| grandcentral-track15 | 70.6 | 34.1 | 0.3 | 33.8 | 27.6 to 40.3 |
| ferry2-belongings | 100.0 | 89.3 | 60.7 | 28.7 | 23.3 to 34.3 |
| stena-assembly | 66.7 | 57.6 | 29.0 | 28.6 | 23.8 to 33.1 |
| flight-connecting | 92.9 | 83.2 | 57.1 | 26.1 | 19.6 to 32.5 |
| ferry-docking | 90.5 | 86.9 | 61.0 | 26.0 | 19.3 to 34.3 |
| stena-lift | 78.6 | 45.0 | 22.5 | 22.5 | 15.4 to 29.6 |
| grandcentral-bicycles | 86.4 | 28.9 | 8.9 | 20.0 | 13.0 to 27.0 |
| evacuate-emergency | 100.0 | 96.1 | 77.1 | 18.9 | 13.6 to 24.6 |
| ferry-lifejackets | 100.0 | 85.8 | 68.8 | 17.1 | 13.3 to 21.0 |
| pa-test | 100.0 | 100.0 | 90.0 | 10.0 | 7.0 to 13.2 |
| emergency-over | 100.0 | 99.7 | 91.6 | 8.1 | 6.6 to 9.7 |
| grandcentral-track20 | 31.6 | 3.4 | 0.0 | 3.4 | 0.8 to 6.6 |

Which single words may be called lost to the hearing loss, or to the noise, is listed for each clip in `result.json`.

## Run it again
```
WP_MODELS=MODELS node scripts/paired-listens.mjs CLIP_ID ...
node evidence/noise-or-hearing/untouched.mjs MODELS
python evidence/noise-or-hearing/score.py evidence/listens/paired
python evidence/noise-or-hearing/collapses.py
node evidence/noise-or-hearing/numbers.mjs
```
Python needs numpy and jiwer.
