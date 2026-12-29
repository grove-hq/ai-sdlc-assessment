import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cards = Object.entries(JSON.parse(readFileSync(new URL('../advice.json', import.meta.url), 'utf8')).cards).filter(([, c]) => c.title);
const blanks = (t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

test('every action opens with a plain ask of its own', () => {
  for (const [id, c] of cards) {
    assert.ok(c.ask, `${id} has no ask`);
    assert.match(c.ask, /^[A-Z].*\.$/, id);
    assert.ok(c.ask.split(/\s+/).length <= 28, `${id} is too long`);
    assert.notEqual(c.ask.replace(/\.$/, ''), c.title, id);
  }
});
test('an ask uses only blanks the rest of the action already fills', () => {
  for (const [id, { ask, ...rest }] of cards) for (const b of blanks(ask)) assert.ok(blanks(JSON.stringify(rest)).includes(b), `${id} needs {${b}}`);
});
