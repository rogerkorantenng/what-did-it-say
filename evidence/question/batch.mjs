// Splits a case list into prompt files of a few announcements each.
// node evidence/question/batch.mjs cases-real.json v3-real 6   ->  raw/v3-real-1.prompt.txt, ...
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { batchText, readCases } from '../../server/saved.mjs';

const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const [file, name, size = '6'] = process.argv.slice(2);
const cases = readCases([here(file)]);
for (let i = 0, n = 1; i < cases.length; i += +size, n++) {
  const part = cases.slice(i, i + +size);
  writeFileSync(here(`raw/${name}-${n}.prompt.txt`), batchText(part));
  console.log(`raw/${name}-${n}.prompt.txt: ${part.map((c) => c.id).join(', ')}`);
}
