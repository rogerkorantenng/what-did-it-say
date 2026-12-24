# What counts as a good question

Written before any reply was made.

**Announcements.** 34 written announcements, each with a list of key items. 10 are for tuning the prompt (`cases-old.json`), 24 are for the result (`cases-fresh.json`). The prompt is not changed after the 24 have been seen. If it ever is, the 24 stop counting as fresh and this file says so.

**Lost words.** The "heard as" words in these cases are made up by the builder, not taken from a speech model. They test the question writer, not the hearing part.

**A question passes only if all of these hold:**
1. The code checks in `server/check.mjs` pass on the first reply.
2. The answer contains at least one listed key item.
3. There is only one right choice. Code flags any other choice whose words are also in the announcement, and every question is read by hand.
4. "If missed" and the sign say nothing the announcement does not support, read by hand.

Counted but not part of the pass: whether the answer covers a lost word. In every one of the 34 a key item was lost.

**Mark:** at least 22 of 24 pass. Every failure is listed, along with whether the one retry fixes it.

**Awkward inputs** (`cases-awkward.json`) each have their own expected result in the `want` field. All must behave as written.

**Model.** Replies are made by Claude Haiku 5.5 helper agents given the production prompt from `server/saved.mjs prompt`, up to six announcements in a file, answered separately. That is not the same as the API: no enforced schema, and a different surrounding prompt.

**Before the 24 were run:** the prompt was changed once, after the 10 tuning announcements (`raw/old-*.json`, then `raw/old-v2-*.json`). The scorer was also fixed so that "10:45" counts as covering "quarter to eleven" and "65" as covering "sixty five". Prompt and scorer are fixed from here.

## Result of the 24, second prompt: 20 of 24, below the mark of 22

All 24 passed the code checks first time, and every answer was a key item and a lost word. Reading by hand failed four:
- FRESH-07: "Tonight" and "Today" were both offered, so there were two right choices.
- FRESH-15: "if missed" said the hot water would still be off on Thursday. It returns on Tuesday.
- FRESH-19: "if missed" said someone waiting in until 9 would miss a parcel due by 5. They would not.
- FRESH-22: "if missed" said the bridge would still be closed on Monday. It opens on Sunday.

The prompt was changed because of these, so the 24 no longer count as fresh. See SIGN-PASSMARK.md.
