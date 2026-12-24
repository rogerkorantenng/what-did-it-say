import { loudness } from '../engine/lift.js';
export const TARGET = -20; // LUFS, a comfortable level for speech

/** The volume that brings a sound to TARGET, without letting its peak pass 0.9. */
export function levelFor(samples, rate) {
  let top = 0;
  for (let i = 0; i < samples.length; i++) top = Math.max(top, Math.abs(samples[i]));
  if (!top) return 0;
  return Math.min(10 ** ((TARGET - loudness(samples, rate)) / 20), .9 / top);
}
