import { small as t } from '../../evidence/real-lift/result.json';
const n = Math.round, change = t.lifted_minus_original;

// What the test on real announcements found. The numbers come from the evidence file, not from here.
export function mountTreble(found, why) {
  found.textContent = `We tried it on ${change.clips} clips of real announcements. A second speech model kept ${n(t.words_kept.original)} in 100 words before and ${n(t.words_kept.lifted)} after. It got worse on ${change.clips_worse} clips and better on ${change.clips_better}. Hear what it does to this one.`;
  why.textContent = `Part of the reason is loudness. To keep sharp peaks from getting louder, some copies had to be played more quietly, and those lost the most. Where the level stayed about the same, the treble made no clear difference. Making the whole announcement 6 decibels louder than before kept ${n(t.words_kept.louder)} in 100 words, but not every loudspeaker can do that.`;
}
