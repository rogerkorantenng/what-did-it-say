# More announcements with a question: the rule

Written on 24 December 2026, before any of these questions was asked for.

1. **Start** from the 27 test announcements in `public/explore/index.json`. Take out the ferry clip on the front page, and the two for which the question writer has already said there is nothing to act on (`evacuate-emergency`, `pa-test`).
2. **Rank** the other 24 by how many more words in 100 Whisper kept with typical young hearing than with the simulated hearing loss (`kept.whisper.young` minus `kept.whisper.loss`). A tie goes by id, in alphabetical order. Take the first 14.
3. **The listen shown** for each is picked by `scripts/typical-listen.mjs`, as for the clips already on the page.
4. **One request each** to the site's own question writer, with the site's own instructions and checks. The writer's built-in second attempt counts as part of that request. Every reply is kept in `more-replies.json`, including refusals.
5. **A clip is dropped** if the reply is refused by the checks, if the writer says there is nothing to act on, or if the reader in step 6 rejects it.
6. **A reader who did not write the questions** compares each one with the words that were really said. All of these must hold:
   - the right answer is what the announcement says;
   - each wrong answer is plainly wrong for this announcement, and is something a listener could believe;
   - the question does not give the answer away, and the choices do not all begin with the same word;
   - the sign says nothing that was not said, and leaves out nothing people must act on.
7. **The page gets** the first 10 that are left, in rank order. The number asked for, dropped and kept is reported, with the reason for each drop. No question is edited, and none is asked for again.
