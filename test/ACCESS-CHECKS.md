# Access checks

Run these on every new look, with the page served locally. `BASE` is its address and `TEST_OUT` is a folder for screenshots.

```
sh test/browser/make-clips.sh
BASE=http://127.0.0.1:5195/ TEST_OUT=<folder> node test/browser/accept.mjs mouse listen quiet keys sizes still own
BASE=http://127.0.0.1:5195/ node test/browser/contrast.mjs 1440     # then 1920 and 390
```

`access.mjs`, `access-phone.mjs`, `access-wrong.mjs` and `access-keys.mjs` press buttons of the look before this one (`#play-before`, `#read-gaps`, `#do-lift`), so they do not run on this page. `accept.mjs` covers their main checks. It does not check 400% zoom or doubled text spacing (check 14).

## The buttons, in the order a visitor meets them

| Screen | Button | What it says |
| --- | --- | --- |
| Every screen | `#name`, `#open-own`, `#open-trust` | What Did It Say? (starts again), Your own, About |
| Opening | `#play`, `#read` | Listen (Stop while it plays), Read instead |
| Question | `#choices button`, `#give-up`, `#again` | the three answers, I couldn't tell, Listen again (Listen instead for a reader) |
| Lost words | `#hear-young`, then `#to-sign` | Hear it with young hearing (See it with young hearing for a reader), then See it written down |
| Lost words | `#ear-before`, `#ear-normal` | Hearing loss, Young hearing, each with its count, or Stop while it plays |
| Sign | `#sign`, `#full` | the short sign and the full wording, both can be changed |
| Sign | `#sign-next`, `#sign-own`, `#restart`, `#sign-edit`, `#sign-print`, `#sign-more` | Another announcement, Use your own recording, Start again, Change words, Print, All 27 |

## Without sound
1. "Read instead" (`#read`) leads to the same question and the same lost words as Listen, and nothing plays after it unless the visitor presses Hearing loss or Young hearing.
2. Nothing is told by sound alone: the start, the end and any failure of playback also appear as text.

## Keyboard only
3. The whole main path and the own-clip path work with Tab, Shift+Tab, Enter, Space and the arrow keys. Nothing traps focus.
4. Focus is always visible, on every background, including over pictures.
5. Focus moves to the question, then to the result, then to `#ear-normal` after `#hear-young`, then to the sign, and never falls back to the top of the page. Check it after an error, after Stop, and on the Building alarm, which has no question.
6. The first Tab reaches a link that skips to the announcement.

## Screen reader
7. Each button has its own name. `#ear-before` and `#ear-normal` say whose hearing they play.
8. A lost word says that it was lost, and what the model wrote instead. A marked word in the full wording says that it is missing from the sign. Neither relies on outline, colour or underline.
9. Any scene, picture or moving strip has one short text description, or is hidden if it only decorates.
10. Start, end, new results and errors are announced once. Running seconds and download percentages are not read out one by one.
11. Headings are in order. The page has one main heading and named landmarks.

## Sight
12. Text contrast is at least 4.5 to 1, and 3 to 1 for control edges and focus rings. Over the picture, `contrast.mjs` measures the worst 2% of what lies behind each text. Large text needs 3 to 1.
13. No meaning by colour alone: lost, kept, right answer, wrong answer, chosen clip, error.
14. At 200% and 400% zoom, and with doubled text spacing, nothing is cut off and the page does not scroll sideways.

## Phone, 360 and 390 wide
15. Main buttons are at least 48 px high, and other controls at least 44 px. Words on the water are not buttons.
16. After a wrong answer the heading gives the right one in full.
17. Both hearings can be compared without scrolling.

## Motion and sound
18. With reduced motion set, the main moment still makes sense as a still picture, and nothing slides or pulses.
19. Nothing plays until it is asked for. The lost words hold still until the visitor asks for young hearing. The version that is playing says Stop. No version plays louder than another by more than 1 dB.

## Found on the look before the redesign
- A lost word on a board was a button named only `are “for”`, and a marked word was a bare `mark`: nothing said "lost" or "missing from the sign". This is the most important one to fix (check 8).
- Header links and the hearing and place choices were 38 px high, and the file chooser 25 px (check 15).
- Passed: contrast (lowest 5.93 to 1), no sideways scroll at 360, 390 or 200% zoom, the answer labels at 360 and 390, and focus on the main path.

A person using a real screen reader has not tried the page. These checks read the browser's accessibility tree.
