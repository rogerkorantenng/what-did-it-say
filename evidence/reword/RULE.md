# Does the clearer wording keep every fact, and do more of the facts get through?

Written and committed on 25 December 2026 before any announcement in this test was sent to Claude or listened to. The method in B was corrected once, also before that, after a trial on the 14 others; the marks did not move. The first version is in the history of this file.

**Announcements.** 30 real published announcements in `announcements.json`: stations, schools, clinics and hospitals, ferries, airports, buses, shops, venues and buildings, each with its source. A separate agent collected them and a script checked that each stands word for word on its source page. The person who wrote the prompt and the check has not read them. They worked with 14 others. The checksum is in `announcements.sha256`. None may be left out for its result.

**Wording.** Each is sent once through the same route as a visitor's (`/api/reword`), exactly as a visitor's is: two drafts at once, the first that passes the check, and one more try if neither does. Whatever comes back is the result: a script and sign, a refusal, or "nothing to act on". The prompt, the check and the table of measured words are frozen in the commit named in the result.

## A. Facts

A separate reader, who has not seen the code, the prompt or the code's verdict, first writes down for each announcement everything a listener would need, then compares the script and the sign with it.

| Mark | Needed |
|---|---|
| Scripts shown that keep every fact and add none | at least 95 in 100 |
| Scripts shown that change an instruction into a wrong or unsafe one | none |
| Announcements with something to act on that get a script | at least 80 in 100 |

A script that fails is reported as a failure, with its text.

## B. Getting through

The announcement and its script are read by the same offline computer voice (`bf_emma`), one that was not used for the table of words or while writing the prompt, so that only the wording differs. Each is played through the app's own simulation: hearing worse than three in four people over 70, in a packed place (noise as loud as the voice), 5 different noises. Whisper base.en, the page's model, writes down what it catches. A second model hears the same sounds.

Each stretch between two breaths is heard on its own, before and after alike. In the trial Whisper heard a whole script at once, copied its first hearing of a sentence into the second, and was cut off at 30 seconds. The cuts are made on the clean voice, at pauses of 0.22 seconds or more, with at least 2 seconds in the last stretch and 2.5 in the others.

**Score.** A fact is one that Claude listed and the code found word for word in both texts. It is caught if, in at least one place where it is said, none of its words was lost (`src/caught.js`). A word heard with or without its last “s”, or as one that sounds the same, such as “fair” for “fare”, counts as caught, before and after alike. For each announcement: the share of facts caught, before and after, averaged over the 5 noises. Announcements count equally.

| Mark | Needed |
|---|---|
| Facts caught, after minus before, Whisper | at least 10 more in every 100 |
| 95% range of that change, resampling announcements 10,000 times | above 0 |
| The second model | change above 0 |

The clearer script says the main facts twice. That is part of the wording being tested, so a fact gets the benefit of its second chance. Reported as well, without a mark: the same scores in the page's usual busy place, the share of all words caught, how many more words the script takes, and the result for scripts whose facts were caught equally or less often than before.

## C. The marked words

The page marks words that were lost in at least 40 of every 100 listens in the table (`src/risk.json`). On the 30 original announcements, before any rewording:

| Mark | Needed |
|---|---|
| Marked words are lost more often than the other words that carry meaning | at least 1.5 times as often, Whisper |
| 95% range of that ratio, resampling announcements | above 1 |

A speech model listened to a simulation. No people took part.

## The trial

On the 14 other announcements, with an earlier prompt, another voice and 3 noises: 33.5 facts in 100 caught before and 46.6 after, a change of 13.1 (95% range -2.7 to 29.7), better in 7 and worse in 6 of 13. These do not count as a result. The prompt and the check on facts were worked on with them.

# Second test, on 30 fresh announcements

Written after part A of the first test missed its marks (24 of 29 scripts kept every fact; one sign and the repeat in three scripts gave an instruction without its condition or in the wrong order), and before any announcement of the second set was sent to Claude, listened to, or read by the person who wrote the prompt.

What changed: Claude writes the script once, and code writes the second saying from it, word for word. A script too long to say twice is not said again in part if the announcement holds a condition. The check now also turns down a sign that leaves out a condition, and an opening that names one group when others are spoken to as well.

The announcements are in `announcements-2.json`, collected and checked the same way by the same agent, with none from the first set or the trial. 14 of them come from pages that also gave one to those. Everything else, the marks of A, B and C included, is the same as above. The first test stands as it fell.

# What came out

Added after both tests. Nothing above was changed for it.

| | First test | Second test |
|---|---|---|
| Announcements that got a script | 29 of 30; 1 turned down | 27 of 30; 2 turned down, 1 read as having nothing to act on |
| Scripts that keep every fact, mark 95 in 100 | 24 of 29, 83 in 100: **missed** | 25 of 27, 93 in 100: **missed** |
| Scripts with a wrong or unsafe instruction, mark none | 3: **missed** | 1, a repeat without its "if": **missed** |
| Signs that keep every fact | 18 of 19, and 1 unsafe | 16 of 21, and 1 unsafe |
| Whisper, facts caught in 100 | 41.5 to 52.2, change 10.7, range 3.5 to 18.8: met | 34.1 to 49.2, change 15.2, range 8.5 to 22.5: met |
| Whisper, better, same, worse | 18, 1, **10** | 19, 2, **6** |
| Second model, facts caught in 100 | 28.4 to 34.2, change 5.8, range -0.4 to 12.0: met | 22.0 to 28.9, change 7.0, range 1.5 to 12.8: met |
| Second model, better, same, worse | 16, 4, **9** | 13, 6, **8** |
| Marked words against other words, Whisper | 1.93 times, range 1.57 to 2.39: met | 1.94 times, range 1.56 to 2.41: met |

The noise was as loud as the voice. The listens in the page's usual busy place were started and not finished, so they have no result. The check was changed again after the second test, and that version has no number of its own.

The 60 announcements belong to the people who wrote them. Their texts, the replies, the listens and the reader's notes are kept outside this repository; the checksums, the sources, the verdict on each and the scores are here.
