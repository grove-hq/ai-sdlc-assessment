import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { askAbout, toolsIn } from '../scripts/links.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the tools a team’s pull requests point to are counted by pull request, most first', () => {
  const texts = ['Fixes https://linear.app/acme/issue/ENG-12 and https://linear.app/acme/issue/ENG-13', 'See https://linear.app/acme/issue/ENG-14', 'Spec: https://www.notion.so/acme/Plan-0123456789abcdef0123456789abcdef', '<!-- grove:project P-042 -->', 'https://acme.atlassian.net/browse/PAY-7', 'Nothing here'];
  assert.deepEqual(toolsIn(texts), [['Linear', 2], ['Jira', 1], ['Grove', 1], ['Notion', 1]]);
  assert.deepEqual(toolsIn(texts, new Set(['linear', 'grove'])), [['Jira', 1], ['Notion', 1]]);
});

test('the agent is told what to ask about before it opens anything, even when nothing is linked', () => {
  assert.match(askAbout([['Linear', 412], ['Notion', 1]], ['ENG'], 1200), /^TRACKERS: Linear in 412 of the 1200 pull requests, Notion in 1\. .*ENG.*Ask before you open any/);
  assert.match(askAbout([], ['SCH', 'PART'], 50), /^TRACKERS: none linked\. .*SCH, PART.*Ask before you open any/);
  assert.match(askAbout([], [], 50), /^TRACKERS: none linked\. Ask before you open any/);
});

test('the prompt asks for no tracker, since the agent finds them and asks', () => {
  const prompt = read('README.md').match(/```text\n([\s\S]*?)```/)[1];
  assert.match(prompt, /^Repositories: .*\nStrategy: /m);
  assert.doesNotMatch(prompt, /^Projects:/m);
  assert.match(read('guide/run.md'), /`TRACKERS`/);
});
