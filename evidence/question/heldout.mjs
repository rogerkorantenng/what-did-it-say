// Builds cases-heldout.json: 24 real recordings no version of the prompt has seen.
// Lost words come from the app's own engine (default hearing and room), not from the builder.
//   WP_MODELS=<models folder> node evidence/question/heldout.mjs <folder for the engine's output>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve(process.argv[2]);
// Must-act words, listed by hand before the run. `act_on` in media/SOURCES.json was written by someone else.
const KEYS = {
  'grandcentral-track15': '5:14 stamford harrison track 15 upper level',
  'starflyte-gangway': 'belongings care gangways move',
  'ferry-docking': 'docking off stairs ramps landings stop',
  'ferry-emergency': 'emergency listen announcements instructions crew',
  'ferry-crew': 'assistance crew each deck',
  'evacuate-emergency': 'emergency building',
  'emergency-over': 'emergency building under control',
  'grandcentral-track20': '5:22 haven stamford track 20 upper level',
  'grandcentral-bicycles': 'bicycles not peak trains',
  'ferry2-stairways': 'off stairways landings docking',
  'ferry2-help': 'assistance contact crew',
  'ferry2-emergency': 'emergency instructions address system crew',
  'ferry2-belongings': 'no leave belongings unattended',
  'starflyte-seated': 'seated standing hold handrails alongside',
  'starflyte-bins': 'waste sorting correct bins',
  'starflyte-emergency': 'emergency calm await instructions crew',
  'starflyte-lifejackets': 'life jackets everyone crew',
  'starflyte-nosmoking': 'no smoking electronic vape',
  'flight-remain-seated': 'seated until aircraft stops',
  'flight-connecting': 'connecting spicejet contact airport team',
  'stena-assembly': 'signal nearest assembly station',
  'stena-blasts': 'signal seven short single long blast',
  'stena-lift': 'no more two people lift',
  'stena-staff': 'ask staff assistance incident',
};
const sources = JSON.parse(readFileSync(join(root, 'media/SOURCES.json'), 'utf8'));
const cases = Object.entries(KEYS).map(([id, keys]) => {
  const s = sources.find((c) => c.id === id), file = join(out, id, 'result.json');
  if (!existsSync(file)) execFileSync('node', [join(root, 'scripts/precompute.mjs'), join(root, s.clip_file), id, s.words, '--out', out, '--no-second'], { stdio: 'ignore', timeout: 180_000 });
  const r = JSON.parse(readFileSync(file, 'utf8'));
  const words = r.words.map((w) => ({ word: w.word, lost: w.before.lost, heardAs: w.before.heardAs }));
  console.log(`${id}: ${words.filter((w) => w.lost).length} of ${words.length} words lost`);
  return { id, transcript: r.transcript, actOn: s.act_on, keys: keys.split(' '), heard: r.heard.before, words };
});
writeFileSync(join(root, 'evidence/question/cases-heldout.json'), `${JSON.stringify(cases, null, 1)}\n`);
