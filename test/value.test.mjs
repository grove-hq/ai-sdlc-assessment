import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clearPlans, valueOf } from '../scripts/value.mjs';

const rules = JSON.parse(readFileSync(new URL('../benchmarks.json', import.meta.url), 'utf8')).value;
const team = (over = {}) => valueOf({ bets: [{ share: 30, want: 35, fresh: 80 }, { share: 10, want: 25, fresh: 30 }, { share: 19, want: 20, fresh: 50 }], merged: 647, weeks: 90 / 7, fresh: 46, freshGoal: 60, back: 12, judged: 200, rate: 9.3, shown: true, clear: null, rules, ...over });

test('the parts add up to the headline', () => {
  const v = team();
  assert.equal(v.now + v.parts.reduce((t, p) => t + p[1], 0), v.to);
  assert.deepEqual(v.parts.map((p) => p[0]), ['Strategy', 'Delivery']);
});
test('a bet that got too much time does not make up for one that got too little', () => {
  const even = team({ fresh: 70, bets: [{ share: 40, want: 40, fresh: 100 }, { share: 40, want: 40, fresh: 100 }] }), skewed = team({ fresh: 70, bets: [{ share: 70, want: 40, fresh: 175 }, { share: 10, want: 40, fresh: 25 }] });
  assert.ok(!even.parts.some((p) => p[0] === 'Strategy'));
  assert.ok(skewed.now < even.now);
  assert.equal(skewed.parts[0][0], 'Strategy');
});
test('time moved adds at most half as much again, and delivery at most doubles', () => {
  const v = team({ bets: [{ share: 5, want: 80, fresh: 200 }], fresh: 3, rate: 1, back: 60 });
  assert.ok(v.to <= Math.ceil(v.now * 1.5 ** 2 * 2) + 2);
  assert.ok(v.to > v.now * 1.5 ** 3, 'the limit on delivery is the higher one');
});
test('nobody is asked to merge more than the highest pace published', () => {
  assert.match(team({ rate: 32, back: 4 }).parts.at(-1)[2], /could merge 25% more/);
  assert.match(team({ rate: 58 }).parts.at(-1)[2], /needs no fix\. Aim for 95%/);
});
test('a very small team never gets a figure per builder, or one that can be worked out', () => {
  assert.ok(!/could merge \d+% more/.test(JSON.stringify(team({ shown: false }))));
  assert.deepEqual(team({ shown: false, rate: 2 }), team({ shown: false, rate: 60 }));
});
test('unclear plans share the gain with delivery, whatever new work adds under strategy', () => {
  assert.equal(team({ fresh: 70, clear: false }).parts.at(-1)[0], 'Planning and delivery');
  assert.equal(team({ fresh: 70, clear: true }).parts.at(-1)[0], 'Delivery');
  assert.deepEqual(team({ clear: false }).parts.map((p) => p[0]), ['Strategy', 'Planning and delivery']);
  assert.equal(team({ clear: null }).parts.at(-1)[0], 'Delivery');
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
  assert.match(team().say[1], /^You merge 50 pull requests a week, and \d+ are new work on your bets\. It could be \d+ of \d+\.$/);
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
    const [now, to] = [v.say[1].match(/and ([\d.]+) (?:is|are) new work/)[1], v.say[1].match(/could be ([\d.]+) of [a-z ]*\d+\.$/)[1]].map(Number), times = Number(v.say[0].match(/[\d.]+/)[0]);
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
  assert.deepEqual(v.parts.map((p) => p[0]), ['Builder time', 'Delivery']);
  assert.ok(!/value|bets/.test(v.say.join(' ')));
});
test('bets with no share expected of them count, and only new work adds to strategy', () => {
  const v = team({ bets: [{ share: 30, want: null, fresh: 80 }, { share: 20, want: 30, fresh: 60 }] });
  assert.equal(v.open, 'split');
  assert.match(v.say[1], /are new work on your bets/);
  assert.match(v.parts[0][2], /^New work got 46% of time\. Aim for 60%\.$/);
  assert.ok(!team({ fresh: 70, bets: [{ share: 30, want: null, fresh: 80 }, { share: 20, want: 30, fresh: 60 }] }).parts.some((p) => p[0] === 'Strategy'));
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
test('a bet that has to be done counts like any other, and the box names the bet furthest short', () => {
  const bets = [{ name: 'Security', share: 3, want: 20, fresh: 30, must: true }, { name: 'Search', share: 40, want: 45, fresh: 100 }], [p] = team({ bets, fresh: 70 }).parts, [both] = team({ bets }).parts;
  assert.equal(p[0], 'Strategy');
  assert.equal(p[2], '\u201cSecurity\u201d got 3% of time. You planned 20%.');
  assert.equal(both[2], '\u201cSecurity\u201d got 3% of time, not 20%. New work got 46% of time. Aim for 60%.');
  assert.deepEqual(team({ bets }), team({ bets: bets.map(({ must, ...b }) => b) }));
});
test('work agents did alone is counted today and never multiplied', () => {
  const bets = [{ share: 30, want: 40, fresh: 100 }], agents = [{ share: 30, want: 40, fresh: 300, alone: 200 }];
  const [a, b] = [team({ bets }), team({ bets: agents })];
  assert.ok(b.now > a.now);
  assert.ok(Math.abs(b.to - b.now - (a.to - a.now)) <= 1.1);
  assert.equal(team({ bets: [{ share: 30, want: 40, fresh: 200, alone: 200 }] }), null);
});
// The gain is worked out over every bet, so a bet on target counts in it too.
test('the strategy step names the shares its gain is worked out from', () => {
  const v = team({ bets: [{ share: 30, want: 40, fresh: 300 }, { share: 5, want: 5, fresh: 0 }], fresh: 70, back: 4, rate: 45 });
  const [from, to] = v.parts[0][2].match(/\d+/g).map(Number);
  assert.deepEqual([from, to], [30, 40]);
  assert.ok(Math.abs(v.to / v.now - (to + 5) / (from + 5)) < 0.05);
});
test('new work on a bet only agents built still counts, though it took no builder time', () => {
  const bets = [{ share: 30, want: 40, fresh: 100 }];
  assert.ok(team({ bets: [...bets, { share: 0, want: 20, fresh: 100, alone: 100 }] }).now > team({ bets }).now + 5);
});
test('the figure for each builder is there for the action that covers it, and is 1 when nothing is left', () => {
  assert.ok(team({ rate: 26, back: 4 }).more > 1.5);
  assert.equal(team({ rate: 58 }).more, 1);
});

test('when there is no figure, the reason is said', () => {
  const rules = { step: 1.5, speed: 2, pace: 40, hold: 95, least: 3, judge: 30, steady: 1.05 }, base = { bets: [{ share: 9, want: 40, fresh: 4 }, { share: 45, want: 20, fresh: 5 }], merged: 84, weeks: 13, fresh: 49, freshGoal: 60, back: null, judged: 23, rate: 1.8, shown: true, clear: false, rules };
  const why = (x) => { let s = ''; assert.equal(valueOf({ ...base, ...x, note: (t) => { s = t; } }), null); return s; };
  assert.match(why({}), /^Only about 0\.5 pull requests a week were new work on the bets, and it takes 3/);
  assert.match(why({ bets: [], plain: 13 }), /^Only about 1 pull request a week was new work, and it takes 3/);
  assert.match(why({ bets: [{ share: 0, want: 40, fresh: 0 }] }), /^None of the time went on the bets/);
});
