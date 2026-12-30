#!/usr/bin/env node
// Shows the finished report in the founder's browser. Every button on it, for an action or a change to the report, sends its prompt back to the agent.
// Ends at the first press, printing the prompt, so the agent that started it can carry on from there.
//   node scripts/serve.mjs --run DIR [--minutes 120]
import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args, fail, need, readJson, runDir } from './lib.mjs';

const o = args({ minutes: '120' });
const dir = runDir(o);
const minutes = Number(o.minutes);
if (!(minutes > 0 && minutes <= 1440)) fail('--minutes takes a number from 1 to 1440.');

// The words come from the page the founder is reading, never from what the browser sends.
const page = readFileSync(need(join(dir, 'report.html'), 'Run page.mjs first.'), 'utf8');
const { cards, changes } = JSON.parse(page.slice(page.indexOf('const DATA=') + 11, page.lastIndexOf(';', page.indexOf('\n/*END*/'))));
const version = createHash('sha256').update(page).digest('hex').slice(0, 16);

// The same address after a restart, so a page left open keeps working.
const keep = join(dir, '.serve.json');
const last = existsSync(keep) ? readJson(keep) : {};
const secret = last.secret || randomBytes(24).toString('hex');

// The template draws the buttons. This is what a press does here.
const button = `<script>addSend(async(press)=>{let s=0;
  try{s=(await fetch('choose',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...press,version:'${version}'})})).status}catch{}
  return s===200?'':s===409?'Report changed. Reload':'No agent listening. Copy prompt'})
</script></body>`;

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
let origin;
let done = false;
const finish = (text) => { console.log(text); process.exit(0); };

const server = createServer((req, res) => {
  const end = (code, body = '', type = 'text/plain') => {
    res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' });
    res.end(body);
  };
  // Another site can point its own name at this computer, so the name asked for has to be this address.
  if (`http://${req.headers.host}` !== origin) return end(403);
  const [, given = '', what] = req.url.split('?')[0].split('/');
  if (!same(Buffer.from(given).toString('hex'), Buffer.from(secret).toString('hex'))) return end(404);
  if (req.method === 'GET' && what === '') return end(200, page.replace('</body>', () => button), 'text/html');
  if (req.method !== 'POST' || what !== 'choose') return end(404);
  // Only a press on the page above: a browser always says which site a press came from.
  if (req.headers.origin !== origin || !/^application\/json/.test(req.headers['content-type'] || '')) return end(403);
  let body = '';
  req.on('data', (d) => { body += d; if (body.length > 200) { end(413); req.destroy(); } });
  req.on('end', () => {
    if (res.writableEnded) return;
    let press;
    try { press = JSON.parse(body); } catch { return end(400); }
    const at = (list, i) => (Number.isInteger(i) ? list[i] : undefined);
    const card = at(cards, press?.card);
    const option = card && at(card.options, press.option);
    const change = !card && typeof press?.change === 'string' && Object.hasOwn(changes, press.change) && changes[press.change];
    if (press?.version !== version) return end(409);
    if (!option && !change) return end(400);
    if (done) return end(410);
    done = true;
    if (change) res.on('finish', () => finish(`CHANGE: they pressed "${change[0]}"${press.change === 'stage' ? ' beside the company stage' : ''}. The prompt they sent:\n\n${change[1]}\n\nNEXT: follow it, then start serve.mjs again so the other buttons work.`));
    else res.on('finish', () => finish(`CHOSE: card ${press.card + 1}, "${card.title}", ${option[0].toLowerCase()}. The prompt they sent:\n\n${option[1]}\n\nNEXT: take it on the way the last step of guide/run.md says, then start serve.mjs again so the other buttons work.`));
    end(200, 'ok');
  });
});
server.on('error', (e) => { if (e.code === 'EADDRINUSE' || e.code === 'EACCES') server.listen(0, '127.0.0.1'); else fail(e.message); });
server.on('listening', () => {
  const { port } = server.address();
  origin = `http://127.0.0.1:${port}`;
  writeFileSync(keep, JSON.stringify({ port, secret }), { mode: 0o600 });
  console.log(`OPEN: ${origin}/${secret}/`);
});
server.listen(last.port || 0, '127.0.0.1');
setTimeout(() => finish(`OK: nobody pressed a button in ${minutes} minutes. The report can still copy each prompt, and starting serve.mjs again brings the buttons back.`), minutes * 60000);
