import fs from 'node:fs';import assert from 'node:assert/strict';
for(const old of ['dist/data.json','dist/docs','dist/app.js','dist/style.css'])fs.rmSync(old,{recursive:true,force:true});
const data=JSON.parse(fs.readFileSync('private/data.json'));
assert.equal(data.weeks.length,15);
assert.deepEqual(data.weeks.map(w=>w.number),Array.from({length:15},(_,i)=>i+1));
for(const w of data.weeks){assert(w.start<=w.end);for(const f of w.files||[])assert(/^https:\/\//.test(f.url)||fs.existsSync('private/'+f.url),f.url);assert(w.summary&&w.support&&w.steps.length)}
assert.equal(data.events.length,18);assert.equal(data.events.filter(e=>e.kind==='Palestra').length,4);
assert(data.events.every(e=>!JSON.stringify(e).includes('mailto:')));
assert(!fs.readFileSync('dist/mentoras/app.js','utf8').includes('service_role'));
console.log('15 semanas, 18 eventos e todos os anexos conferidos.');

assert.equal(data.weeks.filter(w=>w.publication).length,11);
for(const w of data.weeks.filter(w=>w.publication)){for(const k of ['activity','support','mentor']){assert(w.publication[k].length>80);assert(!w.publication[k].includes('[INSERIR'));}for(const n of w.guide_refs)assert(data.guide_catalog.some(g=>g.number===n));}
assert(fs.existsSync('private/docs/publicacoes-classroom.md'));
