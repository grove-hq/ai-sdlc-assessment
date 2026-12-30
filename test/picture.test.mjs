import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The page's own sizes for the boxes in the picture at the top, run here on made-up scores.
const page = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');
const line = (start) => { const i = page.indexOf(start); assert.ok(i > 0, start); return page.slice(i, page.indexOf('\n', i)); };
const { lets, boxes, blocks } = new Function(`${line('const lets=')}${line('const boxes=')}${line('const blocks=')};return{lets,boxes,blocks}`)();
const sizeFor = (more, ...l) => boxes(l.map(([id, k, near, reads]) => [{ id, k, near }, { reads }]), 100, more), size = (...l) => sizeFor(0, ...l);

test('only stages that let less work through narrow the stream', () => {
  assert.equal(lets({ id: 'ready', k: 'bad', near: 3 }), 1);
  assert.equal(lets({ id: 'stock', k: 'bad', near: 3, over: true }), 1);
  assert.ok(lets({ id: 'stock', k: 'bad', near: 3 }) < 1);
  const [ready, plan, par] = size(['ready', 'bad', 3], ['plan', 'bad', 3, true], ['par', 'great', 0.5]);
  for (const b of [ready, plan, par]) { assert.equal(b.run, 100); assert.equal(b.tight, false); }
});

test('a Fair stage never lets through less than a Poor one, and on target lets through everything', () => {
  for (let a = 1; a < 40; a += 0.5) for (let b = 1; b < 40; b += 0.5) assert.ok(lets({ id: 'par', k: 'near', near: a }) > lets({ id: 'build', k: 'bad', near: b }));
  for (const k of ['good', 'great', 'none']) assert.equal(lets({ id: 'build', k, near: 0.9 }), 1);
});

test('the stream never widens again, and only a box that narrows it is colored', () => {
  const ks = ['bad', 'near', 'good', 'great', 'none'], nears = { bad: 5, near: 1.5, good: 0.8, great: 0.4 };
  for (const a of ks) for (const b of ks) for (const c of ks) {
    let was = 100;
    for (const x of size(['stock', a, nears[a]], ['par', b, nears[b]], ['review', c, nears[c]])) {
      assert.ok(x.run <= was); assert.equal(x.tight, x.run < was);
      assert.ok(x.h >= x.run && x.h <= x.run + 14 + 1e-9);
      was = x.run;
    }
  }
});

test('the furthest from its target is the tightest', () => {
  const [stock, par, build, review] = size(['stock', 'near', 1.67], ['par', 'near', 1.6], ['build', 'near', 5.25], ['review', 'near', 1.25]);
  assert.deepEqual([stock, par, build, review].map((x) => x.tight), [true, false, true, false]);
  assert.equal(review.run, build.run);
});

test('output left to gain always has a narrow place in front of it', () => {
  const fine = [['stock', 'good', 0.4], ['par', 'great', 0.5], ['build', 'good', 0.8], ['review', 'good', 0.8]];
  assert.deepEqual(sizeFor(1.45, ...fine).map((x) => x.tight), [false, true, false, false]);
  assert.ok(sizeFor(1.45, ...fine).at(-1).run > sizeFor(2, ...fine).at(-1).run);
  for (const more of [0, 1, 1.01]) assert.ok(sizeFor(more, ...fine).every((x) => !x.tight));
  // A stage that is short of its target is what holds work up, so nothing is added to it.
  assert.deepEqual(sizeFor(1.45, ['par', 'great', 0.5], ['review', 'bad', 5]).map((x) => x.tight), [false, true]);
});

test('the stream ends as tall as the share of what they could merge that they merge now', () => {
  for (const more of [1.1, 1.45, 1.94, 2]) for (const l of [
    [['stock', 'good', 0.4], ['par', 'great', 0.5]],
    [['stock', 'near', 1.67], ['par', 'near', 1.6], ['build', 'near', 5.25], ['review', 'near', 1.25]],
    [['stock', 'bad', 5], ['par', 'near', 2.5], ['build', 'bad', 15], ['review', 'bad', 10]],
  ]) {
    const runs = sizeFor(more, ...l).map((x) => x.run);
    assert.ok(Math.abs(runs.at(-1) - 100 / more) < 0.6, `${more}: ${runs}`);
    runs.forEach((x, i) => assert.ok(!i || x <= runs[i - 1]));
  }
});

test('the blocks for what each builder merges stand as tall as the end of the stream', () => {
  for (let out = 3; out <= 42; out += 0.7) for (const more of [0, 1.2, 1.5, 2]) for (const room of [57, 187, 260]) {
    const H = room < 100 ? 84 : 132, end = more ? H / more : H, b = blocks(out, more ? Math.min(40, out * more) : 0, end, H, room);
    assert.ok(Math.abs((Math.ceil(b.done / b.per) - 0.2) * b.step - end) < 5, `${out} ${more} ${room}`);
    assert.ok(b.per * b.step <= room + 1e-6);
  }
});

test('a bet is colored when the table of bets says its time is off, and work on no bet never is', () => {
  const strayed = (bets, ideal, thin) => new Function('D', 'IDEAL', 'W4', 'AT', `${line('const strayed=')};return strayed`)({ hasBets: true, thin: [thin] }, ideal && { bets: ideal }, { bets }, { t: 0 });
  const bets = Object.fromEntries(['low', 'high', 'near', 'good'].map((k) => [k, { is: [k], share: [k === 'low' ? 0 : 20] }])), ideal = { low: [30], high: [10], near: [18], good: [20] };
  const f = strayed(bets, ideal);
  assert.deepEqual(['c.low', 'c.high', 'c.near', 'c.good', undefined].map(f), ['bad', 'bad', 'near', '', '']);
  assert.equal(strayed(bets, null)('c.low'), '');
  // A founder who didn't say how to split the time has bets with no reading at all.
  assert.equal(strayed({ ONE: { share: [30], is: null } }, {})('c.ONE'), '');
  assert.equal(strayed(bets, ideal, true)('c.low'), '');
});
