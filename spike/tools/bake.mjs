// node tools/bake.mjs : rebuilds assets/ (needs playwright-core, Chrome, and the demo served on :8123)
import fs from 'fs';
const { chromium } = await import(process.env.PW || 'playwright-core');
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage(); p.on('pageerror', e => console.log(e.stack));
await p.goto('http://localhost:8123/tools/bake.html');
p.on('console', m => console.log(m.text()));
const dirH = new URL('../../character/heads/', import.meta.url), f64 = f => 'data:image/png;base64,' + fs.readFileSync(new URL(f, dirH), 'base64');
for (const who of ['boy', 'mom']) await p.evaluate(async ([who, d, skin, eye, hair]) => { const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }; (window.HEADS ||= {})[who] = { ...d, img: await load(skin), eye2: await load(eye), hairImg: await load(hair) }; }, [who, JSON.parse(fs.readFileSync(new URL(who + '.json', dirH))), f64(who + '-skin.png'), f64('boy-eye.png'), f64(who + '-hair.png')]);
const out = await p.evaluate(async () => { const s = await import('./sculpt.js'), o = {}, b64 = async x => { const a = new Uint8Array(await x.arrayBuffer()); let t = ''; for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(t); };
  for (const [n, f] of [['boy', s.sculptHero], ['mom', s.sculptMom]]) { const r = await s.bake(f()); o[n + '.bin'] = await b64(r.bin); for (const [k, v] of Object.entries(r.images)) o[k + '.webp'] = await b64(v); } return o; });
const dir = process.env.OUT ? new URL('file://' + process.env.OUT + '/') : new URL('../assets/', import.meta.url); fs.mkdirSync(dir, { recursive: true });
for (const [k, v] of Object.entries(out)) { const d = Buffer.from(v, 'base64'); fs.writeFileSync(new URL(k, dir), d); console.log(k, (d.length / 1024 | 0) + ' KB'); } await b.close();
