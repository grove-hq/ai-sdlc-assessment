import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clearPlans, valueOf } from '../scripts/value.mjs';

const rules = JSON.parse(readFileSync(new URL('../benchmarks.json', import.meta.url), 'utf8')).value;
const team = (over = {}) => valueOf({ bets: [{ share: 30, want: 35, fresh: 80 }, { share: 10, want: 25, fresh: 30 }, { share: 19, want: 20, fresh: 50 }], merged: 647, weeks: 90 / 7, fresh: 46, freshGoal: 60, back: 12, judged: 200, rate: 9.3, shown: true, clear: null, rules, ...over });

test('the parts add up to the headline', () => {
  const v = team();
  assert.equal(v.now + v.parts.reduce((t, p) => t + p[1], 0), v.to);
  assert.deepEqual(v.parts.map((p) => p[0]), ['Strategy', 'Planning', 'Delivery']);
});
test('a bet that got too much time does not make up for one that got too little', () => {
  const even = team({ bets: [{ share: 40, want: 40, fresh: 100 }, { share: 40, want: 40, fresh: 100 }] }), skewed = team({ bets: [{ share: 70, want: 40, fresh: 175 }, { share: 10, want: 40, fresh: 25 }] });
  assert.ok(!even.parts.some((p) => p[0] === 'Strategy'));
  assert.ok(skewed.now < even.now);
  assert.equal(skewed.parts[0][0], 'Strategy');
});
test('no step adds more than half as much again', () => {
  const v = team({ bets: [{ share: 5, want: 80, fresh: 200 }], fresh: 3, rate: 1, back: 60 });
  assert.ok(v.to <= Math.ceil(v.now * 1.5 ** 3) + 2);
});
test('nobody is asked to merge more than the highest pace published', () => {
  assert.match(team({ rate: 32, back: 4 }).parts.at(-1)[2], /could merge 25% more/);
  assert.match(team({ rate: 58 }).parts.at(-1)[2], /holds up without a fix\. Aim for 95%/);
});
test('a very small team never gets a figure per builder, or one that can be worked out', () => {
  assert.ok(!/could merge \d+% more/.test(JSON.stringify(team({ shown: false }))));
  assert.deepEqual(team({ shown: false, rate: 2 }), team({ shown: false, rate: 60 }));
});
test('unclear plans share the gain with delivery only when planning has none of its own', () => {
  assert.equal(team({ fresh: 70, clear: false }).parts.at(-1)[0], 'Planning and delivery');
  assert.equal(team({ fresh: 70, clear: true }).parts.at(-1)[0], 'Delivery');
  assert.equal(team({ clear: false }).parts.at(-1)[0], 'Delivery');
});
test('with too little to go by it says nothing', () => {
  assert.equal(team({ bets: [], plain: 20 }), null);
  assert.equal(team({ bets: [{ share: 0, want: 80, fresh: 0 }] }), null);
  assert.equal(team({ bets: [{ share: 30, want: 80, fresh: 20 }] }), null);
});
test('a team with nothing left to gain is told so', () => {
  const v = team({ bets: [{ share: 80, want: 80, fresh: 400 }], fresh: 70, back: 4, rate: 40 });
  assert.equal(v.parts.length, 0);
  assert.match(v.say[0], /already ship/);
});
test('fixes are left out of the sum when too few pieces were judged', () => {
  assert.equal(team({ judged: 10, back: 50 }).now, team({ judged: 10, back: null }).now);
});
test('the headline says how many of everything merged count', () => {
  assert.match(team().say[1], /^\d+ of your 50 pull requests a week are new work on your bets\. It could be \d+ of \d+\.$/);
});
test('it never asks for less than the team already does', () => {
  const v = team({ bets: [{ share: 40, want: 80, fresh: 1500 }], fresh: 70, back: 3, rate: 39.5, judged: 200 });
  assert.ok(!/holds up/.test(JSON.stringify(v.parts)));
});
test('plans nobody could find are never called unclear', () => {
  assert.equal(clearPlans('bad', true), null);
  assert.equal(clearPlans('none', false), null);
  assert.equal(clearPlans('bad', false), false);
  assert.equal(clearPlans('great', false), true);
  assert.ok(!/clearer plans/.test(JSON.stringify(team({ fresh: 70, clear: clearPlans('bad', true) }))));
});
test('the multiple matches the two figures beside it, however small', () => {
  for (let k = 0.3; k < 12; k += 0.07) {
    const v = team({ bets: [{ share: 30, want: 35, fresh: 185 * k }, { share: 10, want: 25, fresh: 40 * k }], merged: 700 * k });
    if (!v) continue;
    const [now, to] = [v.say[1].match(/^[\d.]+/)[0], v.say[1].match(/could be ([\d.]+) of [a-z ]*\d+\.$/)[1]].map(Number), times = Number(v.say[0].match(/[\d.]+/)[0]);
    assert.equal(times, Math.round((10 * to) / now) / 10);
    assert.ok(Math.abs(now + v.parts.reduce((t, p) => t + p[1], 0) - to) < 0.01);
  }
});
test('the total grows only by what each builder merges, and the headline says when it stays the same', () => {
  const v = team(), more = Number(v.parts.at(-1)[2].match(/merge (\d+)% more/)[1]);
  assert.ok(Math.abs(v.total - (v.all * (100 + more)) / 100) <= 1);
  assert.ok(team({ apart: 200 }).total < v.total, 'what agents merged alone is not multiplied');
  const same = team({ rate: 60 });
  assert.equal(same.total, same.all);
  assert.match(same.say[1], /It could be \d+ of the same 50\.$/);
});
test('the headline says up to, because it is an upper bound', () => {
  assert.match(team().say[0], /^You could ship up to [\d.]+\u00d7 the value with the team you have\.$/);
});
test('with no bets it counts new work, never calls it value, and asks for the bets', () => {
  const v = team({ bets: [], plain: 268 });
  assert.match(v.say[0], /^You could ship up to [\d.]+\u00d7 the new work with the team you have\.$/);
  assert.match(v.say[1], /are new work that holds up/);
  assert.equal(v.open, 'bets');
  assert.deepEqual(v.parts.map((p) => p[0]), ['Planning', 'Delivery']);
  assert.ok(!/value|bets/.test(v.say.join(' ')));
});
test('bets with no share expected of them count, and strategy adds nothing', () => {
  const v = team({ bets: [{ share: 30, want: null, fresh: 80 }, { share: 20, want: 30, fresh: 60 }] });
  assert.equal(v.open, 'split');
  assert.match(v.say[1], /are new work on your bets/);
  assert.ok(!v.parts.some((p) => p[0] === 'Strategy'));
});
test('a team with bets and shares is asked for nothing', () => assert.equal(team().open, null));
test('a team is never told it has nothing to gain when a step could not be seen', () => {
  const full = { bets: [{ share: 80, want: 80, fresh: 400 }], fresh: 70, back: 4, rate: 40 };
  assert.match(team(full).say[0], /already ship/);
  assert.equal(team({ ...full, shown: false }), null);
  assert.equal(team({ ...full, judged: 5 }), null);
  assert.equal(team({ ...full, bets: [{ share: 80, want: null, fresh: 400 }] }), null);
  assert.equal(team({ ...full, bets: [], plain: 400 }), null);
});
test('a must-do bet adds nothing to strategy, and its new work still counts', () => {
  const chosen = [{ share: 40, want: 40, fresh: 100 }], short = { share: 3, want: 20, fresh: 30, must: true };
  const v = team({ bets: [...chosen, short] });
  assert.ok(!v.parts.some((p) => p[0] === 'Strategy'));
  assert.ok(v.now > team({ bets: chosen }).now);
  assert.match(team({ bets: [{ share: 30, want: 40, fresh: 100 }, short] }).parts[0][2], /^30% of time follows your plan for the bets you chose\. Aim for 40%\.$/);
});
test('work agents did alone is counted today and never multiplied', () => {
  const bets = [{ share: 30, want: 40, fresh: 100 }], agents = [{ share: 30, want: 40, fresh: 300, alone: 200 }];
  const [a, b] = [team({ bets }), team({ bets: agents })];
  assert.ok(b.now > a.now);
  assert.ok(Math.abs(b.to - b.now - (a.to - a.now)) <= 1.1);
  assert.equal(team({ bets: [{ share: 30, want: 40, fresh: 200, alone: 200 }] }), null);
});
test('with only must-do bets strategy adds nothing, and the other steps still can', () => {
  const v = team({ bets: [{ share: 20, want: 60, fresh: 150, must: true }] });
  assert.deepEqual(v.parts.map((p) => p[0]), ['Planning', 'Delivery']);
  assert.ok(!/NaN|Infinity/.test(JSON.stringify(v)));
});
test('the strategy step says the same shares its gain is worked out from', () => {
  const v = team({ bets: [{ share: 30, want: 40, fresh: 300 }, { share: 5, want: 20, fresh: 0, must: true }], fresh: 70, back: 4, rate: 45 });
  const [from, to] = v.parts[0][2].match(/\d+/g).map(Number);
  assert.deepEqual([from, to], [30, 40]);
  assert.ok(Math.abs(v.to / v.now - to / from) < 0.05);
});
test('new work on a bet only agents built still counts, though it took no builder time', () => {
  const bets = [{ share: 30, want: 40, fresh: 100 }];
  assert.ok(team({ bets: [...bets, { share: 0, want: 20, fresh: 100, alone: 100 }] }).now > team({ bets }).now + 5);
});
