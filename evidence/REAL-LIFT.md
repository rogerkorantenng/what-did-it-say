# Does lifting the treble help on real announcements?

No. We expected it to. On 27 real recordings, in our simulation, it made things worse.

| Version of the announcement | Words kept by the second model | Change | 95% range, by clip | 95% range, by recording |
|---|---|---|---|---|
| Original | 39.8% | | | |
| **Treble lifted** | 27.9% | **-11.9** | -20.8 to -4.4 | -25.8 to -1.1 |
| 6 dB louder, treble untouched (exploratory) | 54.8% | +15.0 | 10.0 to 20.5 | 7.9 to 22.3 |

**Verdict under the rules in [PASSMARKS.md](PASSMARKS.md): makes it worse.** 15 clips got worse, 10 better, 2 stayed the same. 57 of 486 words were newly lost, meaning they were kept in at least 6 of 8 listens before and at most 2 of 8 after. No word was won back by the same measure.

## How it was tested
- 27 clips from 9 recordings: ferries, stations, a flight, a building alarm. The list, the words and the engine code were fixed by hash before the first run (`real-lift/frozen.json`). Five clips were left out by rules written beforehand: four have words nobody could make out, one is a repeat of the same announcement.
- The app's own code made every sound, at its default settings: the hearing of someone with more loss than three in four people over 70, in a busy room. Each version was heard 8 times, with the same 8 draws of room noise for every version.
- The judge was the app's second speech model (NVIDIA NeMo Conformer, small), not Whisper. Counting the words again with separate code gives -11.8.

## Was it a fair comparison?
We checked the loudness ourselves instead of trusting the engine (`real-lift/levels.json`). The lifted copy is meant to be as loud as the original, but it may not go above the original's highest peak, so on many clips it comes out quieter: by more than 0.5 dB on 14 of 27, and by 5.5 dB on evacuate-stairs. Volume and room noise come from the original for both, as they should.

- On those 14 clips the lift cost 22.9 points. On the other 13 the change was +0.1 (-5.1 to 3.9). We split the clips this way after seeing the result, so it is a clue, not a finding.
- Against the original turned down to exactly the lifted level, the lift was still 7.9 points worse (by clip -15.6 to -1.9; by recording -20.1 to 0.2).
- One clip, stena-blasts, was 0.255 dB louder on our meter, where our rule allowed 0.2. ffmpeg's meter showed no difference. Without that clip the change is -12.6.

So the drop in level explains part of the harm. Nothing here suggests the lift would help if that were fixed.

**Why did earlier tests look good?** They used synthetic speech and matched plain signal power. The app matches loudness as the ear weighs it, which leaves a lifted copy quieter than power matching does. Some of the earlier gain may have been loudness. We planned a run to check this and did not do it.

**Turning it up.** Making the announcement 6 dB louder over the same noise helped on 24 clips and hurt on 1. That is more speech over the same noise, so it is no surprise. It assumes the loudspeaker can go louder, and the simulation leaves out sound that becomes uncomfortable.

## Every clip
Words kept, percent. "Level" is the lifted copy's loudness against the original, in dB. "Noisy" means the recording already had little quiet between the loud and soft parts.

| Clip | Original | Lifted | Change | Level | Noisy | Newly lost |
|---|---|---|---|---|---|---|
| ferry2-emergency | 85.6 | 11.9 | -73.8 | -1.4 | yes | In, case, of, emergency, will, instructions, over, the, public, address, system, or, members, directing, your |
| ferry2-stairways | 68.3 | 12.5 | -55.8 | -1.7 | yes | all, stairways, landings, while, ferry, is, approaching, terminal, and |
| evacuate-stairs | 60.8 | 8.0 | -52.8 | -5.5 | no | by, the, all, given, by, the, fire, do, not |
| ferry2-help | 66.7 | 19.3 | -47.4 | -1.4 | yes | If, are, contact, one, of, members, that, are, is, in |
| ferry2-belongings | 80.0 | 53.3 | -26.7 | -1.7 | yes | are, the |
| ferry-docking | 62.5 | 36.9 | -25.6 | 0.0 | yes | off, landings, to, at |
| ferry-lifejackets | 74.0 | 50.0 | -24.0 | -0.5 | yes | jackets |
| pa-test | 98.9 | 80.7 | -18.2 | -2.2 | no | address, alarmed |
| flight-remain-seated | 27.9 | 14.7 | -13.2 | -3.6 | yes | to, remain, the |
| ferry-crew | 53.8 | 45.0 | -8.7 | -1.2 | yes | |
| stena-assembly | 38.1 | 31.5 | -6.5 | 0.0 | yes | proceed, if |
| starflyte-nosmoking | 5.9 | 2.9 | -2.9 | 0.0 | yes | |
| evacuate-emergency | 83.9 | 82.1 | -1.8 | -1.2 | no | |
| emergency-over | 89.1 | 88.3 | -0.8 | -0.9 | no | |
| starflyte-gangway | 5.0 | 4.5 | -0.5 | -0.4 | yes | |
| starflyte-bins | 0.0 | 0.0 | 0.0 | 0.1 | yes | |
| flight-connecting | 32.1 | 32.1 | 0.0 | -1.7 | yes | |
| starflyte-lifejackets | 0.0 | 0.7 | +0.7 | -0.5 | yes | |
| starflyte-emergency | 0.8 | 1.7 | +0.8 | -2.2 | yes | |
| grandcentral-bicycles | 9.7 | 10.8 | +1.1 | 0.0 | yes | |
| starflyte-seated | 0.6 | 1.7 | +1.1 | -0.9 | yes | |
| grandcentral-track20 | 3.3 | 7.2 | +3.9 | 0.0 | yes | |
| grandcentral-track15 | 9.6 | 14.0 | +4.4 | 0.0 | yes | |
| stena-staff | 1.8 | 6.2 | +4.5 | 0.1 | yes | |
| stena-blasts | 28.3 | 34.2 | +5.9 | 0.3 | yes | |
| stena-lift | 25.0 | 32.1 | +7.1 | 0.1 | yes | |
| ferry-emergency | 63.5 | 72.1 | +8.7 | -0.1 | yes | |

We expected the lift to do worst on recordings that were already noisy. It did badly on both kinds, and only 4 clips were not noisy, so we cannot compare them. No recording was low bandwidth by our measure.

## Limits
- **Most of the written words came from a Whisper model, and no person had listened to check them.** A few came from the uploader's captions. This favours words a speech model can hear. Mistakes in them would count as lost words in both versions.
- No person judged the lift. This is a speech model listening to a simulation of hearing loss.
- Eight clips kept under 6% of their words before the lift, so they could hardly get worse. On the 21 clips where the judge read at least 60% of the untouched recording, the change was -16.0.
- One hearing setting and one room. The other eight combinations, Whisper as judge, and the larger Conformer were planned and stopped early to save time. Whisper's run had reached 689 of 918 listens; we did not score it.
- Nine recordings from six uploaders is a small set.

## Run it again
```
node evidence/real-lift/levels.mjs
evidence/real-lift/run-all.sh small default MODELS WORK
python evidence/real-lift/score.py -v
node evidence/real-lift/numbers.mjs
```
`MODELS` holds `second-small/model.int8.onnx` and `tokens.txt`. The run stops if a clip or the engine has changed since the freeze. The engine has gained a young-hearing setting since then, so check out commit `54337e6` to repeat the run. Python needs numpy; jiwer is used for the second count. Sources and licences of the recordings are in `media/SOURCES.json`.
