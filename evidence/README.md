# Evidence notes

Every test here had its rules and mark written and committed before it ran: [PASSMARKS.md](PASSMARKS.md), and the rule files in each folder.

| Test | Result | Where |
|---|---|---|
| Does Whisper miss the words people miss? | Listeners missed 74% (68 to 80) of the words Whisper missed and 19% (15 to 23) of those it got. 15 listeners with hearing loss, 313 recordings of sentences in noise already processed by hearing aids. About as close as HASPI and STOI, not better. It tests Whisper as a listener. It does not test our hearing simulation | [BROWSER-WHISPER.md](BROWSER-WHISPER.md) |
| Noise, or hearing loss? | Words kept: 89.0% untouched, 71.47% in noise with young hearing, 30.2% in the same noise with the simulated loss. The loss takes 41.3 more of every 100 words than the noise alone (31.0 to 51.1 by recording). 27 announcements, 9 recordings, 20 pairs each. Judged by Whisper, not by people. Whisper gave up completely on 198 of 540 listens with the loss and 16 of 540 without. A second model, on the same sounds, kept 55.94% and 39.82%: 16 more lost, range 10 to 22. Both models lost more on all 27 clips, but they disagree on the size, and on whether noise or hearing loss takes more ([both.json](noise-or-hearing/both.json)) | [noise-or-hearing/](noise-or-hearing/) |
| Which announcement opens the page | Chosen by rule from 26 | [listens/OPENING-RULE.md](listens/OPENING-RULE.md) |
| The question and the short sign, on 24 real announcements the prompt had not seen | **Both missed the mark of 22.** 16 questions passed, and 18 signs carried every must-act word. So the page always shows the full wording with the sign | [question/HELDOUT-RESULT.md](question/HELDOUT-RESULT.md) |
| Questions for more announcements, asked once each, by [a rule written first](question/MORE-RULE.md) | 14 asked, 8 on the page. A separate reader turned down 5 and one got [no reply](question/more-result.json). The rule put them in rank order; the page now plays those of which Whisper caught something first, and the three of which it caught nothing last, so that a visitor meets words to compare before an empty listen. Which announcements are on the page did not change ([scripts/page-order.mjs](../scripts/page-order.mjs)). |
| What brings the key words back? | **Louder helped.** Voice up 6 dB in the same noise: key words caught rose from 26.2 to 52.4 in 100 with Whisper, 31.9 to 47.5 with the second model. Slower (80% speed): no clear change. Said twice: up 7.4 with Whisper, under the 10 the rule asks for. Louder and said twice: 56.7 and 51.5. 27 announcements, 20 listens each, judged by speech models, not by people | [help/RULE.md](help/RULE.md) |
| Raising the treble, with peaks held no higher than the original's | **Made it worse:** words kept fell from 39.8% to 27.9% on 27 clips. That peak rule made 14 clips more than half a decibel quieter, and those lost most. The control was taken off the page | [REAL-LIFT.md](REAL-LIFT.md) |
| Counting misses over several listens, against people | Not finished, no result | [GRADES.md](GRADES.md) |

## What applies to all of it

- No person with hearing loss has checked the page or the simulation.
- Most of the written words for the recordings came from a speech model, and nobody has checked them by ear.
- The hearing simulation covers soft sounds with noise. Real hearing loss changes sound in other ways too.
