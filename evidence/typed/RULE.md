# Does it work on what people type?

Written on 25 December 2026 and committed with the messages and the key before any of them was sent.

**Messages.** 20 messages of 25 to 70 words in `messages.json`, for canteens, clinics, schools, events, lifts, buses and the like. They were **written by an AI model** that had not seen the code or the prompt. They are the first 20 of the 40 it wrote. The person who wrote the prompt and the check has not read them. Each has a key, also by that model: every fact a listener needs, and which of them would make someone do the wrong thing if lost ("must").

**Run.** Each is sent once through `/api/reword`, as a visitor's is, with the prompt and the check of the commit this file is in. Whatever comes back is the result. None may be left out.

**Reader.** Another AI model, not told what the code decided, compares each script and each sign with the message and its key.

| Mark | Needed |
|---|---|
| Messages that get a script | at least 18 of 20 |
| Messages that get a short sign, not the full wording | at least 16 of 20 |
| Scripts given that keep every "must" fact and add none | at least 95 in 100 |
| Signs given that keep every "must" fact and add none | at least 90 in 100 |
| Scripts or signs with an instruction made wrong, changed or unsafe | none |

No sound is played in this test.
