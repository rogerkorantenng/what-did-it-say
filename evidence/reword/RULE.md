# Does the clearer wording keep every fact, and do more of the facts get through?

Written and committed on 25 December 2026 before any announcement in this test was sent to Claude or listened to.

**Announcements.** 30 real published announcements in `announcements.json`: stations, schools, clinics and hospitals, ferries, airports, buses, shops, venues and buildings, each with its source. A separate agent collected them and a script checked that each stands word for word on its source page. The person who wrote the prompt and the check has not read them. They worked with 14 others. The checksum is in `announcements.sha256`. None may be left out for its result.

**Wording.** Each is sent once through the same route as a visitor's (`/api/reword`), with the one automatic second try that a visitor gets. Whatever comes back is the result: a script and sign, a refusal, or "nothing to act on". The prompt, the check and the table of measured words are frozen in the commit named in the result.

## A. Facts

A separate reader, who has not seen the code, the prompt or the code's verdict, first writes down for each announcement everything a listener would need, then compares the script and the sign with it.

| Mark | Needed |
|---|---|
| Scripts shown that keep every fact and add none | at least 95 in 100 |
| Scripts shown that change an instruction into a wrong or unsafe one | none |
| Announcements with something to act on that get a script | at least 80 in 100 |

A script that fails is reported as a failure, with its text.

## B. Getting through

The announcement and its script are read by the same offline computer voice (`bf_emma`), one that was not used for the table of words or while writing the prompt, so that only the wording differs. Each is played through the app's own simulation: hearing worse than three in four people over 70, in a packed place (noise as loud as the voice), 10 different noises. Whisper, as the page runs it, writes down what it catches. A second model hears the same sounds.

**Score.** A fact is one that Claude listed and the code found word for word in both texts. It is caught if, in at least one place where it is said, none of its words was lost (`src/caught.js`). For each announcement: the share of facts caught, before and after, averaged over the 10 noises. Announcements count equally.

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
