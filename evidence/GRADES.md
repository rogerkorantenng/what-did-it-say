# Can a lost word be graded instead of yes or no?

Not known. The test was written and started, then stopped to free the computer. 160 of 2,817 listens were done. They were not scored, and nothing is concluded from them.

**The idea.** Let Whisper hear a clip three times with slightly different added noise and count how often a word is lost. Then check whether words with a higher count are the ones that 15 listeners with hearing loss missed more often.

**What it would have had to show.** The rules in [PASSMARKS.md](PASSMARKS.md), part B, ask for a clear gain over a plain yes or no, enough to justify three times the wait.

**What this means for the app.** A count such as "lost in 12 of 20 listens" is a true statement about the model in our simulation. It is not a chance that a person would miss the word, and it must not be worded as one. What has been tested is the plain yes or no: see [BROWSER-WHISPER.md](BROWSER-WHISPER.md).

## To finish it
```
node evidence/browser-whisper/transcribe.mjs WORK MODELS noisy.jsonl noise 3
python evidence/grades/score.py evidence/browser-whisper/whisper-raw.jsonl noisy.jsonl EARLIER_RESULTS result.json
```
We expect it to take an hour or more on six cores. `WORK` comes from `browser-whisper/prepare.py`.
