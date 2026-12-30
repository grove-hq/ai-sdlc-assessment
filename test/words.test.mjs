import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// What each score means sits in narrow cells side by side, so one long sentence leaves the others looking empty.
test('what each score means is one or two short sentences, all much the same length', () => {
  const page = readFileSync('templates/report.html', 'utf8'), src = page.slice(page.indexOf('/*WHY*/'), page.indexOf('/*ENDWHY*/'));
  const { all, kinds, bets } = new Function('D', 'E', `let stage;const pc=String,scoresOf=()=>[],wordOf=()=>'';${src};const all=[];for(stage of['early','growth','established'])for(const id in REASONS)for(const s of id==='review'?[{way:'ai'},{slow:'review'},{slow:'approve'},{slow:'merge'}]:[{}])all.push([id,REASONS[id](s)[1].filter(Boolean)]);return{all,kinds:Object.values(KIND_WHY).map((x)=>x[1]),bets:[...betStrip().matchAll(/<p>(.*?)<\\/p>/g)].map((m)=>m[1])}`)({ line: { limits: {} } }, String);
  for (const [id, words] of [...all, ['kinds', kinds], ['bets', bets]]) for (const w of words) assert.ok(w.length >= 35 && w.length <= 54, `${id}, ${w.length} letters: ${w}`);
  assert.ok(all.length >= 30 && bets.length === 4);
});

test('a bar split in two says what both halves are', () => {
  const page = readFileSync('templates/report.html', 'utf8'), data = JSON.parse(page.slice(page.indexOf('/*DATA*/') + 8, page.indexOf('/*END*/')).trim().replace(/^const DATA\s*=\s*/, '').replace(/;$/, ''));
  assert.ok(!/The rest there|'These'/.test(page));
  const split = data.cards.map((c) => c.spots).filter((x) => x?.bars.every((b) => /^[\d,]+ of [\d,]+$/.test(b[3])));
  assert.ok(split.length);
  for (const x of split) assert.equal(x.key?.length, 2, x.title);
  const habits = readFileSync('scripts/habits.mjs', 'utf8').split('\n').filter((l) => / spots: '/.test(l));
  for (const l of habits) if (!/^ {4}(reapprove|gate):/.test(l)) assert.match(l, / key: \['/, l.slice(0, 40));
});

test('every action shows its evidence as a chart on its own page', () => {
  const page = readFileSync('templates/report.html', 'utf8'), data = JSON.parse(page.slice(page.indexOf('/*DATA*/') + 8, page.indexOf('/*END*/')).trim().replace(/^const DATA\s*=\s*/, '').replace(/;$/, ''));
  for (const c of data.cards) assert.ok(c.versus || c.show || c.spots || c.pic, c.title);
  assert.ok(!page.includes('See the evidence'));
});
