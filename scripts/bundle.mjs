#!/usr/bin/env node
// Packs the kit into one HTML page, for an agent whose sandbox cannot clone this repository.
//   node scripts/bundle.mjs > software-factory-audit.html
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const files = {};
for (const d of ['guide', 'scripts', 'templates']) for (const f of readdirSync(new URL(d, root))) if (f !== 'bundle.mjs') files[`${d}/${f}`] = readFileSync(new URL(`${d}/${f}`, root), 'utf8');
for (const f of ['benchmarks.json', 'advice.json']) files[f] = readFileSync(new URL(f, root), 'utf8');
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const unpack = `node -e "const fs=require('fs'),p=require('path'),h=fs.readFileSync(process.argv[1],'utf8'),a=h.indexOf('>',h.indexOf('id='+'kit'))+1,j=JSON.parse(h.slice(a,h.indexOf('</scr'+'ipt>',a)));for(const[f,c]of Object.entries(j)){const t=p.join(process.argv[2],f);fs.mkdirSync(p.dirname(t),{recursive:true});fs.writeFileSync(t,c)}" THIS_FILE software-factory-audit/kit`;
process.stdout.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Software factory audit ${version}</title></head><body style="font:16px/1.5 system-ui;max-width:720px;margin:40px auto;padding:0 20px">
<h1>Software factory audit ${version}</h1><p>This page carries the scripts, guides and templates of the software factory audit (${Object.keys(files).length} files) for an agent that cannot clone the repository. To unpack it:</p>
<pre style="white-space:pre-wrap;background:#f4f4ec;padding:12px;border-radius:8px">${unpack.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>
<script type="application/json" id=kit>${JSON.stringify(files).replace(/<\//g, '<\\/')}</script></body></html>\n`);
