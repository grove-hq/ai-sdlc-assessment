import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cards = Object.entries(JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8')).cards).filter(([, c]) => c.title);
const blanks = (t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

test('every action opens with a plain ask of its own', () => {
  for (const [id, c] of cards) {
    assert.ok(c.ask, `${id} has no ask`);
    assert.match(c.ask, /^[A-Z\d{].*\.$/, id);
    assert.ok(c.ask.split(/\s+/).length <= 28, `${id} is too long`);
    assert.notEqual(c.ask.replace(/\.$/, ''), c.title, id);
  }
});
test('the page has a figure for every blank a card uses', () => {
  const page = readFileSync(new URL('../scripts/page.mjs', import.meta.url), 'utf8'), figures = page.slice(page.indexOf('const recentIf ='), page.indexOf('// The names a bet, a part'));
  for (const [id, c] of cards) for (const b of blanks(JSON.stringify(c))) assert.ok(b === 'part' || b === 'span' || new RegExp(`\\b${b}\\b\\s*[,:}]`).test(figures), `${id} needs {${b}}`);
});
test('a card names a problem unless the numbers show its cause', () => {
  const by = (s) => cards.filter(([, c]) => c.sees === s).map(([id]) => id).sort();
  assert.deepEqual(by('cause'), ['next', 'nobets', 'plangap', 'split']);
  assert.deepEqual(by(undefined), ['settled'], 'a check, and nothing to find');
  assert.equal(by('problem').length + 5, cards.length);
});
test('a problem card says what could be behind it, and its prompt waits for a confirmed cause', () => {
  const all = JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8'));
  for (const [id, c] of cards) if (c.sees === 'problem') { const { causes } = all[id]; assert.ok(causes.length >= 2, id); for (const x of causes) assert.ok(x[0] && x[1] && x[5], `${id}: ${x[0]} needs what it looks like and how to check it`); }
  assert.match(JSON.stringify(all.prompt.problem), /confirm/);
});
test('every card says who can act on it, and choices about what to build go to product', () => {
  for (const [id, c] of cards) assert.ok(['product', 'engineering'].includes(c.who), id);
  const who = Object.fromEntries(cards.map(([id, c]) => [id, c.who]));
  for (const id of ['less', 'plangap', 'split', 'runout']) assert.equal(who[id], 'product', id);
  for (const id of ['rework', 'repeat', 'slower', 'slow', 'late']) assert.equal(who[id], 'engineering', id);
});

test('every action has one prompt, and says where Grove helps only when its prompt can use Grove', () => {
  const all = JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8')), acts = Object.entries(all).filter(([, a]) => a?.do);
  assert.ok(acts.length > 40);
  for (const [id, a] of acts) {
    assert.ok(a.do.text && (a.do.save || a.do.yes) && !(a.do.save && a.do.yes), id);
    assert.equal(!!a.helps, !!(a.do.grove || a.do.save), `${id}: 'helps' and 'grove' go together`);
    if (a.helps) { assert.match(a.helps.text, /Grove/, id); assert.ok(a.helps.text.split(/\s+/).length <= 24, `${id} is too long`); assert.match(a.helps.page, /^https:\/\/grovehq\.com\//, id); }
  }
});

test('every action has something to read, from Grove and from others', () => {
  for (const [id, c] of cards) {
    assert.equal(c.read?.length, 3, id);
    for (const [title, url, by] of c.read) { assert.ok(title && by, id); assert.match(url, /^https:\/\//, id); }
    assert.equal(c.read.filter(([, u]) => u.startsWith('https://grovehq.com/')).length, 1, `${id} should have one page of ours`);
  }
});

test('an action that ends in a plan shows it first, saves it, links it and stops', () => {
  const all = JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8')), saves = Object.entries(all).filter(([, a]) => a?.do?.save).map(([id]) => id), t = all.prompt.save;
  for (const id of ['less', 'mustdo', 'thin', 'fell', 'runout', 'repeat', 'claim', 'settled', 'room', 'next']) assert.ok(saves.includes(id), id);
  assert.match(t, /^First list what you’ll write and where, and wait for my OK\./);
  assert.match(t, /end your message with a link that opens it/);
  assert.match(t, /Building anything is a separate yes\.$/);
  assert.doesNotMatch(JSON.stringify(Object.values(all).map((a) => a?.do)), /interview me/);
});

test('changes to plans in Grove are shown before they are made', () => {
  const all = JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8'));
  for (const id of ['waiting', 'gaps', 'plangap']) assert.match(all[id].do.grove, /show me the (words|changes) first/, id);
});
