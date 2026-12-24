// Which words came through? Aligns the reference words with what a model wrote.
// 15 = fifteen, 10:42 = ten forty two, it's = it is, colour = color. Case and punctuation are ignored.

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const VALUE = new Map([...ONES.map((w, i) => [w, i]), ...TENS.map((w, i) => [w, i * 10]).slice(2), ['fourty', 40], ['oh', 0], ['nought', 0]]);
const ORDINAL = new Map([['first', 1], ['second', 2], ['third', 3], ['fourth', 4], ['fifth', 5], ['sixth', 6], ['seventh', 7], ['eighth', 8],
  ['ninth', 9], ['tenth', 10], ['eleventh', 11], ['twelfth', 12], ['thirteenth', 13], ['fourteenth', 14], ['fifteenth', 15], ['sixteenth', 16],
  ['seventeenth', 17], ['eighteenth', 18], ['nineteenth', 19], ['twentieth', 20], ['thirtieth', 30]]);
const SCALE = { hundred: 100, thousand: 1000 };
const UNIT = { pound: '£', pounds: '£', '£': '£', dollar: '$', dollars: '$', $: '$', euro: '€', euros: '€', '€': '€', percent: '%', '%': '%' };

const SAME = { ok: 'okay', centre: 'center', metre: 'meter', metres: 'meters', kilometre: 'kilometer', kilometres: 'kilometers', theatre: 'theater',
  cancelled: 'canceled', cancelling: 'canceling', travelling: 'traveling', traveller: 'traveler', travellers: 'travelers', programme: 'program',
  grey: 'gray', licence: 'license', jewellery: 'jewelry', mr: 'mister', dr: 'doctor', colour: 'color', colours: 'colors', harbour: 'harbor',
  neighbour: 'neighbor', neighbours: 'neighbors', favour: 'favor', labour: 'labor', behaviour: 'behavior', lifejacket: 'life jacket', lifejackets: 'life jackets' };
const SHORT = { "won't": 'will not', "can't": 'can not', cannot: 'can not', "let's": 'let us', "it's": 'it is', "that's": 'that is', "there's": 'there is', "o'clock": 'oclock' };

/** Lower-case parts of one written word: "10:42," -> ["10:42"], "forty-two" -> ["forty","two"], "A40" -> ["a","40"]. */
function parts(token) {
  let t = token.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u2010-\u2015]/g, '-');
  t = t.replace(/\b([ap])\.?m\b\.?/g, '$1m').replace(/&/g, ' and ').replace(/(\d),(?=\d{3}\b)/g, '$1');
  const out = [];
  for (let w of t.split(/[\s\-\/]+/)) {
    w = w.replace(/^'+|'+$/g, '');
    if (SHORT[w]) { out.push(...SHORT[w].split(' ')); continue; }
    w = w.replace(/n't$/, ' not').replace(/'re$/, ' are').replace(/'ll$/, ' will').replace(/'ve$/, ' have').replace(/^i'm$/, 'i am').replace(/'/g, '');
    for (const p of w.match(/\d+(?:st|nd|rd|th)\b|\d+(?:[:.]\d+)*|[£$€%]|[^\W\d_]+/gu) ?? []) out.push(...(SAME[p] ?? p.replace(/is(e|es|ed|ing|ation)$/, (m, e) => p.length > 6 ? 'iz' + e : m)).split(' '));
  }
  return out;
}
const isNumber = (p) => /^\d/.test(p) || VALUE.has(p) || ORDINAL.has(p) || p in SCALE;

/** Digits said by a run of number words: ["ten","forty","two"] -> "1042", ["one","hundred","and","five"] -> "105". */
function digits(run) {
  let out = '', i = 0;
  const small = () => { // 0-99 as one spoken unit, or null
    const v = VALUE.get(run[i]);
    if (v === undefined) return null;
    i++;
    if (v >= 20) {
      const next = VALUE.get(run[i]), nth = ORDINAL.get(run[i]);
      if (next > 0 && next < 10 && run[i] !== 'oh') { i++; return v + next; }
      if (nth < 10) { i++; return `${v + nth}#`; }
    }
    return v;
  };
  while (i < run.length) {
    const p = run[i];
    if (/^\d/.test(p)) {
      const nth = p.match(/^(\d+)(?:st|nd|rd|th)$/);
      let v = nth ? nth[1] + '#' : p; i++;
      if (!nth && run[i] in SCALE) { v = String(Number(v) * SCALE[run[i]]); i++; }
      out += v; continue;
    }
    if (ORDINAL.has(p)) { out += ORDINAL.get(p) + '#'; i++; continue; }
    if (p === 'and') { i++; continue; }
    if (p === 'oclock') { out += '00'; i++; continue; }
    if (p === 'point') { out += '.'; i++; continue; }
    if (p in SCALE) { out += SCALE[p]; i++; continue; }
    let v = small();
    if (typeof v === 'number' && run[i] in SCALE) {
      let total = 0, cur = v;
      while (run[i] in SCALE) {
        const s = SCALE[run[i]]; i++;
        if (s === 1000) { total += cur * 1000; cur = 0; } else cur *= 100;
        if (run[i] in SCALE) continue;
        if (run[i] === 'and') i++;
        const at = i, more = small();
        if (typeof more !== 'number') { i = at; break; }
        if (run[i] in SCALE) cur = more; else { cur += more; break; }
      }
      v = total + cur;
    }
    out += v;
  }
  return out;
}

/** Every way to read a group of parts as one string. Two groups match when they share a reading. */
function readings(ps) {
  let forms = [''], units = '';
  for (let i = 0; i < ps.length;) {
    if (isNumber(ps[i])) {
      const run = [];
      while (i < ps.length) {
        const p = ps[i], next = ps[i + 1];
        if (isNumber(p) || p === 'oclock' || (next && isNumber(next) && (p === 'point' || (p === 'and' && run.length && run[run.length - 1] in SCALE)))) { run.push(p); i++; }
        else if (p in UNIT) { units += UNIT[p]; i++; }
        else break;
      }
      const d = digits(run), set = new Set([d.replace(/[:.]/g, '')]);
      if (/\d\.\d/.test(d)) set.add(d);
      if (/:00$/.test(d)) set.add(d.slice(0, -3));
      for (const s of [...set]) set.add(s.replace(/^0+(?=\d)/, ''));
      forms = forms.flatMap((f) => [...set].map((s) => `${f}<${s}>`));
    } else if (ps[i] in UNIT) { units += UNIT[ps[i]]; i++; } else forms = forms.map((f) => f + ps[i]), i++;
  }
  return forms.map((f) => f + units);
}

function similarity(a, b) {
  const n = a.length, m = b.length;
  if (!n || !m) return 0;
  let row = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    let diag = row[0]; row[0] = i;
    for (let j = 1; j <= m; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1)); diag = t; }
  }
  return 1 - row[m] / Math.max(n, m);
}

const MAX_GROUP = 6;
export const splitWords = (text) => (Array.isArray(text) ? text : String(text ?? '').split(/\s+/)).filter((w) => parts(w).length);
const trim = (w) => w.replace(/^[^\p{L}\p{N}£$€]+|[^\p{L}\p{N}%]+$/gu, '');

function prepare(text) {
  return splitWords(text).map((word) => {
    const p = parts(word);
    return { word, p, plain: p.join(''), stop: /[,.;:!?]["')\]]*$/.test(word) && !/[ap]\.m\.$/i.test(word), number: p.some((x) => isNumber(x) || x in UNIT) };
  });
}

/**
 * Full alignment. `words`: one entry per reference word. `extra`: heard words that belong to no reference word,
 * with the number of reference words before them. `links`: per reference word, the [start, end) heard words it was
 * paired with (fractions when several words share them), or null.
 */
export function alignDetailed(refWords, heardWords) {
  const R = prepare(refWords), H = prepare(heardWords), n = R.length, m = H.length;
  // Readings of every short group. A group never runs across a comma or full stop.
  const groups = (W) => W.map((_, i) => {
    const out = []; let ps = [];
    for (let k = 1; k <= MAX_GROUP && i + k <= W.length; k++) {
      ps = ps.concat(W[i + k - 1].p);
      out.push(new Set(readings(ps)));
      if (W[i + k - 1].stop) break;
    }
    return out;
  });
  const GR = groups(R), GH = groups(H);
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  const from = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  cost[0][0] = 0;
  const offer = (i, j, c, a, b, same) => { if (c < cost[i][j] - 1e-9) { cost[i][j] = c; from[i][j] = [a, b, same]; } };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const c = cost[i][j];
    if (i < n && j < m) {
      GR[i].forEach((a, x) => GH[j].forEach((b, y) => {
        for (const s of a) if (b.has(s)) { offer(i + x + 1, j + y + 1, c + 0.001 * (x + y), x + 1, y + 1, true); break; }
      }));
      offer(i + 1, j + 1, c + 1.25 - 0.4 * similarity(R[i].plain, H[j].plain), 1, 1, false);
    }
    if (i < n) offer(i + 1, j, c + 1, 1, 0, false);
    if (j < m) offer(i, j + 1, c + 1, 0, 1, false);
  }
  const steps = [];
  for (let i = n, j = m; i || j;) { const [a, b, same] = from[i][j]; i -= a; j -= b; steps.push({ i, j, a, b, same }); }
  steps.reverse();
  // Twenty heard as twenty five is a different number, not twenty plus a stray word.
  const joins = (j) => H[j].p.every((x) => isNumber(x) || x === 'and');
  for (let k = 0; k < steps.length; k++) {
    const s = steps[k];
    if (!s.same || !R[s.i + s.a - 1].number || !H[s.j + s.b - 1].number) continue;
    let q = k, z = k;
    while (q > 0 && steps[q - 1].a === 0 && joins(steps[q - 1].j) && !H[steps[q - 1].j].stop) q--;
    while (z + 1 < steps.length && steps[z + 1].a === 0 && joins(steps[z + 1].j) && !H[steps[z + 1].j - 1].stop) z++;
    const near = [...steps.slice(q, k), ...steps.slice(k + 1, z + 1)];
    if (!near.some((x) => H[x.j].number)) continue;
    const last = steps[z];
    steps.splice(q, z - q + 1, ...Array.from({ length: s.a }, (_, x) => ({ i: s.i + x, a: 1, b: 0, j: steps[q].j, whole: x === s.a - 1 && last.j + last.b - steps[q].j })));
    k = q + s.a - 1;
  }
  const words = R.map((r) => ({ word: r.word, lost: true, heardAs: null })), extra = [], links = R.map(() => null);
  const said = (j, k = 1) => H.slice(j, j + k).map((h) => trim(h.word));
  const heardAs = words.map(() => []);
  steps.forEach((s, at) => {
    if (s.a && s.b) for (let k = 0; k < s.a; k++) links[s.i + k] = [s.j + s.b * k / s.a, s.j + s.b * (k + 1) / s.a];
    if (s.same) { for (let k = 0; k < s.a; k++) words[s.i + k].lost = false; return; }
    if (s.a && s.b) { heardAs[s.i].push(...said(s.j)); return; }
    if (s.whole) { heardAs[s.i].push(...said(s.j, s.whole)); return; }
    if (s.a) return;
    // An extra word next to a misheard word is part of what was heard in its place.
    const wrong = (step) => step && !step.same && step.a === 1 && step.b === 1;
    let q = at; while (steps[q - 1] && !steps[q - 1].same && !steps[q - 1].a) q--;
    let z = at; while (steps[z + 1] && !steps[z + 1].same && !steps[z + 1].a) z++;
    if (wrong(steps[q - 1])) heardAs[steps[q - 1].i].push(...said(s.j));
    else if (wrong(steps[z + 1])) (steps[z + 1].lead ??= []).push(...said(s.j));
    else extra.push({ before: s.i, word: said(s.j)[0] });
  });
  for (const s of steps) if (s.lead) heardAs[s.i].unshift(...s.lead);
  heardAs.forEach((h, i) => { if (h.length) words[i].heardAs = h.join(' '); });
  return { words, extra, links };
}

/** `[{word, lost, heardAs}]`, one per reference word. heardAs is null when nothing was heard in its place. */
export const align = (refWords, heardWords) => alignDetailed(refWords, heardWords).words;
