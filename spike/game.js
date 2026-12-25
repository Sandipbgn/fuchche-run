// THROWAWAY DEMO: judges look, feel and phone performance. Not the real codebase.
import * as THREE from 'three';
import { LANE, CHUNK, rng, makeAtlas, makeChunk, makeObstacles, makeProps, makeNote, paintSky } from './art.js';
import { loadCharacter, reflections } from './hero.js';
import { LINES, BOY } from './lines.js';

const $ = id => document.getElementById(id), rand = Math.random, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const show = (id, on) => { $(id).hidden = !on; };

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio, 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 220);
scene.fog = new THREE.Fog(0xf3dcb8, 60, 150);
scene.add(new THREE.HemisphereLight(0xdcefff, 0xd9b48c, 2.1));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.2); sun.position.set(-3, 7, 7); scene.add(sun, sun.target); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 22 });

function resize() {
  const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 68 : 54; camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  scene.background?.dispose(); scene.background = paintSky(Math.min(1600, w * dpr | 0), Math.min(1600, h * dpr | 0), .47);
}

// ---------- sound: recorded music, voices and effects, plus a few generated touches ----------
let ac, master, musicGain, street, muted = false;
const clips = {}, SOUNDS = ['step0', 'step1', 'step2', 'step3', 'coin', 'swish', 'roll', 'chop', 'slap', 'pot', 'clang', 'smash', 'crash'];
const LOOP = [.2, 58.9948]; // music.m4a repeats seamlessly between these seconds
// Everything is decoded while loading, so nothing is late once the game starts.
async function loadSounds() {
  const dec = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100), get = async (into, k, url) => { const q = await fetch(url); if (q.ok) into[k] = await new Promise(async (ok, no) => dec.decodeAudioData(await q.arrayBuffer(), ok, no)); };
  await Promise.all([get(clips, 'music', './assets/music.m4a'), ...SOUNDS.map(k => get(clips, k, `./assets/sfx/${k}.m4a`)), ...Object.keys({ ...LINES, ...BOY }).map(k => get(voices, k, `./assets/voice/${k}.m4a`))]);
}
function clip(k, v = 1, rate = 1, t = 0) { if (!ac || !clips[k]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clips[k]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(master); s.start(t); }
function initAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .6;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .15; master.connect(lim).connect(ac.destination); // stops coins + music from clipping
  musicGain = ac.createGain(); musicGain.gain.value = 0; musicGain.connect(master); const s = ac.createBufferSource(); s.buffer = clips.music; s.loop = true; [s.loopStart, s.loopEnd] = LOOP; s.connect(musicGain); s.start(0, LOOP[0]);
  // short echo off the houses, so voices sound outdoors
  const n = ac.sampleRate * .45 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lo = 0; for (let i = 0; i < n; i++) { lo += ((rand() * 2 - 1) - lo) * .35; d[i] = i < n * .03 ? 0 : lo * Math.exp(-7 * i / n); } } const wet = ac.createGain(); wet.gain.value = .3; street = ac.createConvolver(); street.buffer = ir; street.connect(wet).connect(master);
}
const music = v => musicGain?.gain.setTargetAtTime(v, ac.currentTime, .12);
function env(node, t, d, v) { const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); node.connect(g).connect(master); node.start(t); node.stop(t + d); }
function tone(f, d, type, v, to, t = ac?.currentTime) { if (!ac) return; const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(o, t, d, v); }
let nbuf; function noise(d, v, freq, t = ac?.currentTime, to) { if (!ac) return; if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nbuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = rand() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(f); const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); f.connect(g).connect(master); s.start(t); s.stop(t + d); }

// Each power-up has its own sound: [picked up]. All generated, no files.
const madal = (t, hi) => { tone(hi ? 420 : 170, .22, 'sine', .8, hi ? 300 : 70, t); noise(.04, .4, hi ? 2400 : 900, t); };
const notes = (t, list, step, type, v, d = .22) => list.forEach((n, i) => tone(523 * 2 ** (n / 12), d, type, v, 0, t + i * step));
const SFX = {
  momo(t) { noise(.45, .5, 5000, t, 2500); for (const i of [0, 1, 2, 3]) clip('chop', .9, 1.25 + i % 2 * .2, t + .1 + i * .14); notes(t + .62, [0, 7, 12, 19], .06, 'triangle', .2);  },
  chiya(t) { noise(.35, 2, 500, t, 3200); tone(300, .3, 'sine', .4, 900, t); noise(.9, 2.2, 300, t + .32, 5000);  clip('swish', 1.2, .8, t + .3); },
  kite(t) { for (let i = 0; i < 9; i++) clip(i % 2 ? 'roll' : 'swish', .5, 1.3 + i * .08, t + i * .075); [[0, 4], [4, 7], [7, 12], [12, 16]].forEach(([a, b], i) => tone(784 * 2 ** (a / 12), .32, 'sine', .32, 784 * 2 ** (b / 12), t + i * .16)); },
  topi(t) { [0, 1, 1, 0, 1].forEach((h, i) => madal(t + [0, .13, .26, .42, .55][i], h)); notes(t + .55, [12, 19, 24], .04, 'triangle', .25, .7); },
  selroti(t) { noise(.5, 1.2, 6500, t); for (let i = 0; i < 6; i++) clip('coin', .8, .9 + i * .1, t + .1 + i * .08); notes(t + .62, [7, 12, 16], .06, 'triangle', .28); },
};
const sfx = k => ac && SFX[k](ac.currentTime + .01), powerEnd = () => ac && [12, 7, 3, 0].forEach((n, i) => tone(392 * 2 ** (n / 12), .16, 'triangle', .28, 0, ac.currentTime + i * .07));
const shieldSave = () => { if (!ac) return; const t = ac.currentTime; clip('pot', 1); madal(t, 0); [2093, 2794, 3520].forEach((f, i) => tone(f, .7, 'sine', .22, 0, t + i * .04)); };

// Cartoon shouting: a buzzy voice through two mouth resonances. Real recorded lines can replace this later.
function shout(n = 8) { if (!ac) return; const t0 = ac.currentTime + .02; for (let i = 0; i < n; i++) { const t = t0 + i * .125, o = ac.createOscillator(), g = ac.createGain(), f = 300 + rand() * 130 + (i === n - 1 ? 110 : 0); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (rand() < .5 ? 1.18 : .85), t + .11);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + .015); g.gain.linearRampToValueAtTime(0, t + .115); const [a, b] = [[850, 1500], [480, 2100], [600, 1050], [380, 2500]][rand() * 4 | 0]; for (const q of [a, b]) { const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 7; bp.frequency.value = q; o.connect(bp).connect(g); } g.connect(master); o.start(t); o.stop(t + .12); } }
const voices = {}, SCOLDS = Object.keys(LINES).filter(k => k.startsWith('scold')); let speaking;
function speak(k) { if (!ac) return; try { speaking?.stop(); } catch {} const v = voices[k]; if (!v) return BOY[k] ? chirp() : shout(8); // no recording
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = v; g.gain.value = 1.5; s.connect(g).connect(master); g.connect(street); s.start(); speaking = s; if (state === 'run') { musicGain.gain.setTargetAtTime(.3, ac.currentTime, .06); musicGain.gain.setTargetAtTime(.6, ac.currentTime + v.duration, .25); } }
const chirp = () => [0, 5, 3, 9].forEach((n, i) => tone(620 * 2 ** (n / 12), .1, 'triangle', .3, 760 * 2 ** (n / 12), ac.currentTime + i * .1));
// The boy speaks after `wait` seconds of game time. Mom talking again cancels it.
let boyNext = null, boyWait = 0, replyT = 0;
const boy = (k, wait = 0) => { boyNext = k; boyWait = wait; };
function boyTick(dt) {
  if (replyT > 0 && (replyT -= dt) <= 0) $('reply').hidden = true;
  if (!boyNext || (boyWait -= dt) > 0) return; const k = boyNext; boyNext = null; bubble('reply', BOY[k]); replyT = Math.max(1.6, voices[k]?.duration || 0); speak(k);
}
function hush() { boyNext = null; replyT = bubbleT = 0; $('reply').hidden = $('bubble').hidden = true; }
function bubble(id, [np, en]) { const b = $(id); b.hidden = true; void b.offsetWidth; b.textContent = np; const s = document.createElement('small'); s.lang = 'en'; s.textContent = en; b.append(s); b.hidden = false; }
function say(k) { hush(); bubble('bubble', LINES[k]); const d = voices[k]?.duration || 1; bubbleT = Math.max(2.6, d); speak(k); if (BOY['re_' + k]) boy('re_' + k, d + .15); }
function scold() { let k; do k = SCOLDS[rand() * SCOLDS.length | 0]; while (k === lastWord); lastWord = k; say(k); momNear = 2.8; }
function toast(a, b) { const t = $('toast'); t.className = ''; void t.offsetWidth; t.textContent = a; const s = document.createElement('small'); s.textContent = b; t.append(s); t.className = 'on'; }

// ---------- state ----------
let state = 'load', chunks = [], types, hero, mat, coinMesh, fx, shadow;
let dist, speed, score, coins, mult, nextRow, laneI, prevLane, px, py, vy, grounded, rollT, stumbleT, deadT, phase = 0, shake = 0, streak = 0, streakT = 0, spin = 0;
let mom, props, pickup = null, nextPick, momZ = 9, momNear = 0, scoldT = 0, bubbleT = 0, grace = 0, slip = null, slipT = 0, slipMesh, mark, handSlip, heldKite, wornTopi, debris = [], lastWord = -1;
const PW = { momo: { t: 10, icon: '🥟', name: 'मोमो पावर!', en: 'Momo: double score' }, chiya: { t: 5, icon: '🍵', name: 'चिया बुस्ट!', en: 'Tea boost: smash through' }, kite: { t: 7, icon: '🪁', name: 'चङ्गा उड्यो!', en: 'Kite: fly over the street' }, topi: { t: 25, icon: '🧢', name: 'ढाका टोपी!', en: 'Topi: saves you once' }, selroti: { t: 10, icon: '🍩', name: 'सेल रोटी!', en: 'Sel roti: coin magnet' } };
const power = { momo: 0, chiya: 0, kite: 0, topi: 0, selroti: 0 };
let obs = [], coinList = []; const time = { value: 0 };
const MAXC = 160, MAXFX = 90, fxs = Array.from({ length: MAXFX }, () => ({ life: 0 })); let fxI = 0;
let best = 0; try { best = +localStorage.getItem('fuchche-best') || 0; } catch {}

// '.' free, j jump, r roll, c taxi or parked bikes, T truck or Safa tempo, M oncoming bus, auto or motorbike, R truck with ramp. Every pattern must leave one way through.
const EASY = ['j..', 'c..', 'T..', 'r..', 'jj.', 'c.j', 'R..'], HARD = ['TT.', 'RT.', 'T.r', 'M..', 'jrj', 'TjT', 'RTT', 'TrT', 'M.T', 'cjc', 'MM.', 'rrj', 'RcT'], BRUTAL = ['TjT', 'TrT', 'MjM', 'MrM', 'jrj', 'rjr', 'TRT', 'cjM', 'Mrc', 'T.M', 'rTj'];
for (const p of [...EASY, ...HARD, ...BRUTAL]) if (!/[.jrR]/.test(p)) throw new Error('unfair pattern ' + p);

const MIX = { T: ['T', 'S', 'S'], M: ['M', 'A', 'B', 'A'], c: ['c', 'b'] };
function put(type, lane, z) { const T = types[type], m = new THREE.Mesh(T.geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.position.set((lane - 1) * LANE, 0, z); scene.add(m); obs.push({ T, m, z, lane }); }
function spawnRow() {
  const k = rand(), pool = dist < 40 ? EASY : k < Math.min(.8, .15 + dist / 900) ? BRUTAL : k < .97 ? HARD : EASY, p = [...pool[rand() * pool.length | 0]];
  for (let i = 2; i > 0; i--) { const j = rand() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  if (p.includes('M')) nextRow += 18; // room for the bus to drive forward without passing through the previous row
  const z = -(nextRow - dist); let len = 0;
  p.forEach((ch, l) => { if (ch === '.') return; if (ch === 'R') { put('ramp', l, z); put('T', l, z - 5.5); len = Math.max(len, 13.5); } else { const k = MIX[ch] ? MIX[ch][rand() * MIX[ch].length | 0] : ch; put(k, l, z); len = Math.max(len, types[k].len); } });
  const gap = 9 + speed * .56, R = p.indexOf('R'), free = p.indexOf('.'), j = p.indexOf('j'), add = (l, y, zz) => { if (coinList.length < MAXC) coinList.push({ x: (l - 1) * LANE, y, z: zz }); };
  if (R >= 0) for (let i = 0; i < 9; i++) { const d = i * 1.5; add(R, .75 + Math.min(1, d / 5.5) * 2.9, z - d); }
  else if (j >= 0 && rand() < .7) for (let i = -3; i <= 3; i++) add(j, .8 + 1.7 * (1 - (i / 3.6) ** 2), z - .2 + i * 1.35);
  else if (free >= 0) for (let i = 0; i < 7; i++) add(free, .75, z + 3 - i * 1.6);
  if (rand() < .5) { const l = rand() * 3 | 0; for (let i = 0; i < 5; i++) add(l, .75, z - len - 7 - i * 1.6); }
  if (!pickup && dist > nextPick) { const l = free >= 0 ? free : 1, kinds = Object.keys(PW).filter(k => !power[k]), k = kinds[rand() * kinds.length | 0]; const m = new THREE.Mesh(props[k], mat); m.frustumCulled = false; scene.add(m); pickup = { k, m, x: (l - 1) * LANE, z: z - len - gap * .5 }; nextPick = dist + 110 + rand() * 70; }
  nextRow += len + gap;
}
function reset() {
  obs.forEach(o => scene.remove(o.m)); debris.forEach(o => scene.remove(o.m)); debris = []; obs = []; if (pickup) scene.remove(pickup.m); pickup = null; nextPick = 0; for (const k in power) power[k] = 0; momZ = 2.6; momNear = 3.2; scoldT = 13; hush(); grace = slipT = 0; slip = null; $('busted').hidden = true; $('reply').className = ''; $('powers').textContent = ''; slipMesh.visible = mark.visible = false; coinList = []; dist = 0; speed = 20; score = coins = 0; mult = 1; nextRow = 45; laneI = prevLane = 1; px = py = vy = 0; grounded = true; rollT = stumbleT = deadT = 0; shake = 0;
  $('coins').textContent = 0;
}
// Pause: the whole game stands still and the sound stops. Resuming counts 3-2-1 so nobody is thrown back in.
let paused = false, countdown = 0;
function pause() { if (state !== 'run') return; clearTimeout(countdown); paused = true; down = false; ac?.suspend(); $('count').hidden = true; show('paused', true); show('pause', false); $('resume').focus(); }
function unpause() { clearTimeout(countdown); if (!paused) return; paused = false; last = performance.now(); if (ac) ac.resume(); $('count').hidden = true; show('paused', false); show('pause', true); }
function resume() { if (!paused || $('paused').hidden) return; show('paused', false); show('pause', true); document.activeElement?.blur(); const c = $('count'); const step = n => { if (!n) return unpause(); c.hidden = true; void c.offsetWidth; c.textContent = n; c.hidden = false; countdown = setTimeout(step, 650, n - 1); }; step(3); }
function start() { unpause(); show('pause', true); initAudio(); music(.6); reset(); state = 'run'; setTimeout(() => state === 'run' && say('scold0'), 500); show('menu', false); show('over', false); show('hud', true); document.activeElement?.blur(); }
function burst(x, y, z, n, col, v) { for (let i = 0; i < n; i++) { const f = fxs[fxI = (fxI + 1) % MAXFX]; Object.assign(f, { x, y, z, vx: (rand() - .5) * v, vy: rand() * v * .8, vz: (rand() - .3) * v, life: .5, s: .05 + rand() * .07 }); fx.setColorAt(fxI, new THREE.Color(col)); } fx.instanceColor.needsUpdate = true; }
// Caught: tyre-screech, grab, comic lines round the edge, stars over his head, a sad "wah wah wah", then he says sorry.
let overAt = 3;
function caughtShow() {
  overAt = Math.min(4.6, 1.3 + (voices.caught?.duration || 1) + (voices.busted?.duration || .8)); // card waits for both voices; a tap skips
  toast(...LINES.caught); speak('caught'); boy('busted', (voices.caught?.duration || 1) + .1); $('busted').hidden = false; $('reply').className = 'end'; shake = .35; navigator.vibrate?.([60, 40, 60]);
  for (let i = 0; i < 3; i++) burst(px, py + 1.5, .1, 10, i % 2 ? 0xff5a5a : 0xffe27a, 5);
  if (!ac) return; const t = ac.currentTime; clip('slap', 1.3, .9);
  const t1 = t + (voices.caught?.duration || 1) + (voices.busted?.duration || .8) + .15; [466, 440, 415, 370].forEach((f, i) => { const d = i === 3 ? .8 : .22; for (const [ty, v] of [['sawtooth', .13], ['triangle', .3]]) tone(f / 2, d, ty, v, f / 2 * (i === 3 ? .84 : .97), t1 + i * .24); });
}
const invincible = () => power.chiya > 0 || power.kite > 0 || grace > 0;
function smash(o) { o.gone = true; o.vx = (rand() - .5) * 14; o.vy = 9 + rand() * 5; o.life = 1; debris.push(o); shake = Math.max(shake, .2); clip('smash', 1.1, .85 + rand() * .3); clip('chop', 1, .6); burst(px, py + 1, -1, 12, 0xffe27a, 7); score += 25 * mult; }
function stumble() { stumbleT = 4; momNear = 4; shake = .3; clip('slap', 1, .8); burst(px, py + .8, 0, 8, 0xffe27a, 4); say('stumble'); boy('ouch', (voices.stumble?.duration || 1) + .1); }
function crash(o) {
  if (power.topi > 0) { power.topi = 0; grace = 1.2; if (o) smash(o); shieldSave(); toast('बच्यो!', 'The topi saved you'); return; }
  state = 'dead'; show('pause', false); $('powers').textContent = ''; slipMesh.visible = mark.visible = false; if (pickup) pickup.m.visible = false; music(0); hush(); tone(1500, .35, 'sawtooth', .16, 300); noise(.35, .7, 3000, undefined, 700); deadT = 0; shake = .6; clip('crash', 1.2, .8); clip('clang', .7); burst(px, py + 1, -.4, 24, 0xffe27a, 7); navigator.vibrate?.(120); }

function act(a) {
  if (paused) return;
  if (state !== 'run') return;
  if (a === 'left' || a === 'right') { const n = clamp(laneI + (a === 'left' ? -1 : 1), 0, 2); if (n !== laneI) { prevLane = laneI; laneI = n; clip('swish', .35, 1.5); } }
  if (a === 'up' && grounded) { vy = 12.4; grounded = false; rollT = 0; clip('swish', .6, 1.15); clip('step1', .5, 1.2); burst(px, py + .1, .2, 5, 0xe6d3b3, 2); }
  if (a === 'down') { if (power.kite > 0) return; if (!grounded) vy = -22; rollT = .62; clip('roll', .8); }
}

// ---------- one fixed-size simulation step ----------
function step(dt) {
  speed = Math.min(38, 20 + dist / 55) * (power.chiya > 0 ? 1.55 : 1); const dz = speed * dt; dist += dz;
  mult = Math.min(9, 1 + Math.floor(dist / 300)) * (power.momo > 0 ? 2 : 1); score += dz * mult;
  while (nextRow < dist + 150) spawnRow();
  const tx = (laneI - 1) * LANE; px += clamp(tx - px, -dt * 15, dt * 15);
  rollT = Math.max(0, rollT - dt); stumbleT = Math.max(0, stumbleT - dt); streakT -= dt;
  grace = Math.max(0, grace - dt); for (const k in power) if (power[k] > 0) { const was = power[k]; power[k] = Math.max(0, was - dt); if (power[k] && was < 2.001 && Math.ceil(was * 2) !== Math.ceil(power[k] * 2)) tone(988, .07, 'sine', .22); if (!power[k]) powerEnd(); if (!power[k] && (k === 'kite' || k === 'chiya')) grace = 1.3; }
  if (power.kite > 0) { grounded = false; vy = 0; rollT = 0; py += (3.1 - py) * Math.min(1, dt * 4); }
  else if (!grounded) { vy -= 38 * dt; py += vy * dt; }
  stepMom(dt); stepPickup(dt, dz);
  const h = rollT > 0 ? .8 : 1.6; let floor = 0;
  for (const o of obs) {
    const was = o.z; o.z += dz + (o.T.move && o.z > -45 ? o.T.move * dt : 0); o.m.position.z = o.z;
    const T = o.T; if (o.z < -.3 || o.z - T.len > .3 || Math.abs(px - o.m.position.x) > T.w / 2 + .22) continue;
    const top = T.ramp ? T.y1 * clamp(o.z / T.len, 0, 1) : T.y1;
    if (o.gone) continue;
    if (T.stand && py >= top - .55) { floor = Math.max(floor, top); continue; }
    if (T.stand ? false : py > top - .2 || py + h < T.y0) continue;
    if (invincible()) { smash(o); continue; }
    if (was >= -.3 && laneI === o.lane && prevLane !== laneI && Math.abs(px - tx) > .05) { // clipped the side: bounce back, second time soon is a crash
      if (stumbleT > 0) { if (power.topi > 0) { crash(o); continue; } return crash(o); }
      laneI = prevLane; prevLane = o.lane; px += Math.sign((laneI - 1) * LANE - px) * .25; stumble(); continue;
    }
    if (was >= -.3 && laneI !== o.lane) continue; // still sliding out after a bounce
    crash(o); if (state === 'dead') return;
  }
  if (grounded) { if (floor < py - .3) { grounded = false; vy = 0; } else py = floor; }
  else if (vy <= 0 && py <= floor) { py = floor; grounded = true; vy = 0; clip('step0', .7, .85); burst(px, py + .05, .1, 5, 0xe6d3b3, 2); }
  obs = obs.filter(o => !o.gone).filter(o => o.z - o.T.len < 12 || (scene.remove(o.m), false));
  coinList = coinList.filter(c => { c.z += dz; if (power.selroti > 0 && c.z > -13 && c.z < 3) { const q = Math.min(1, dt * 9); c.x += (px - c.x) * q; c.y += (py + .8 - c.y) * q; c.z += (0 - c.z) * q * .6; } if (Math.abs(c.z) < .7 && Math.abs(c.x - px) < .9 && c.y > py - .3 && c.y < py + h + .5) {
    coins++; score += 5 * mult; streak = streakT > 0 ? Math.min(streak + 1, 12) : 0; streakT = .6; $('coins').textContent = coins * 5; const f = 880 * 2 ** (streak / 12); clip('coin', .5, 1 + streak * .03); tone(f, .22, 'sine', .16); tone(f * 2.76, .1, 'sine', .05); if (power.momo > 0) tone(f * 2, .14, 'triangle', .16, 0, ac?.currentTime + .11); burst(c.x, c.y, c.z, 5, 0xf08cc0, 4); return false; } return c.z < 8; });
  for (const c of chunks) { c.position.z += dz; }
  while (chunks[0].position.z - CHUNK > 14) { const c = chunks.shift(); const j = chunks.length - (rand() * 3 | 0); chunks.splice(Math.max(6, j), 0, c); layChunks(chunks[0].position.z); }
}
function stepPickup(dt, dz) {
  if (!pickup) return; pickup.z += dz; pickup.m.position.set(pickup.x, 1.15 + Math.sin(time.value * 4) * .12, pickup.z); pickup.m.rotation.y = pickup.k === 'topi' || pickup.k === 'kite' ? Math.sin(time.value * 3) * .6 : time.value * 2.4; pickup.m.scale.setScalar(1.25);
  if (Math.abs(pickup.z) < 1 && Math.abs(pickup.x - px) < 1.1 && py < 2.4) { const k = pickup.k, P = PW[k]; power[k] = P.t; toast(P.name, P.en); sfx(k); if (bubbleT <= 0) boy(k, .75); burst(px, py + 1, 0, 18, 0xff8ac0, 6);
    if (k === 'kite') for (let i = 0; i < 40 && coinList.length < MAXC; i++) coinList.push({ x: Math.sin(i * .28) * LANE, y: 3.9, z: -14 - i * speed * .15 }); scene.remove(pickup.m); pickup = null; }
  else if (pickup.z > 8) { scene.remove(pickup.m); pickup = null; }
}
function stepMom(dt) {
  momNear = Math.max(0, momNear - dt); if (power.chiya > 0 || power.kite > 0) momNear = 0; momZ += ((momNear > 0 ? 1.9 : 9) - momZ) * Math.min(1, dt * (momNear > 0 ? 4 : 1.3));
  scoldT -= dt; if (scoldT <= 0) { scoldT = 8 + rand() * 7; if (dist > 150 && rand() < .65 && !invincible() && !slip) { slip = { lane: laneI, t: 1.05, z: 2.4 }; momNear = 2.6; say('slipper'); } else scold(); }
  if (!slip) return; const x = (slip.lane - 1) * LANE; slip.t -= dt; mark.visible = slip.t > 0 && Math.sin(slip.t * 26) > -.3; mark.position.set(x, .06, -5); if (slip.t > 0) return;
  if (!slip.thrown) { slip.thrown = true; clip('swish', 1.4, .7); }
  slip.z -= 30 * dt; slipMesh.visible = true; slipMesh.position.set(x, 1.05, slip.z); slipMesh.rotation.set(time.value * 17, time.value * 9, 0);
  if (!slip.hit && Math.abs(slip.z) < .5 && Math.abs(px - x) < .8 && py < 1 && rollT <= 0 && !invincible()) { slip.hit = true; clip('slap', 1.6, 1.1); stumble(); } if (!slip.hit && !slip.passed && slip.z < -4) { slip.passed = true; if (!invincible()) boy('missed'); } if (slip.z < -45) { slip = null; slipMesh.visible = false; }
}
// Only chunks past the visible five are reshuffled, so nothing changes on screen.
function layChunks(z0) { chunks.forEach((c, i) => { c.position.z = z0 - i * CHUNK; c.visible = i < 6; }); }

// ---------- animation ----------
const ease = (o, k, v, dt, s = 14) => { o[k] += (v - o[k]) * Math.min(1, dt * s); };
function pose(dt) {
  const H = hero, run = state === 'run', s = Math.sin(phase), c = Math.cos(phase);
  const set = (hL, kL, hR, kR, aL, eL, aR, eR, lean, y, q = 18) => { ease(H.legL[0].rotation, 'x', hL, dt, q); ease(H.legL[1].rotation, 'x', kL, dt, q); ease(H.legR[0].rotation, 'x', hR, dt, q); ease(H.legR[1].rotation, 'x', kR, dt, q); ease(H.armL[0].rotation, 'x', aL, dt, q); ease(H.armL[1].rotation, 'x', eL, dt, q); ease(H.armR[0].rotation, 'x', aR, dt, q); ease(H.armR[1].rotation, 'x', eR, dt, q); ease(H.chest.rotation, 'x', lean, dt, q); ease(H.body.position, 'y', y, dt, q); };
  let armOut = .14, waveZ = 0, elbowZ = 0, waveE = 0; H.root.position.set(px, py, 0);
  if (state === 'menu' || state === 'load') { const t = time.value; set(-.03, .03, -.2, .34, .06, -.32, -.2, -.3, Math.sin(t * 2) * .012, .738 + Math.sin(t * 2) * .004); H.body.rotation.z = .035 + Math.sin(t * .9) * .012; H.chest.rotation.z = -.05; H.chest.rotation.y = Math.sin(t * .6) * .07; waveZ = -1.95; waveE = -.75 + Math.sin(t * 7) * .4; H.root.rotation.y = Math.sin(t * .8) * .25; H.head.rotation.z = .03 + Math.sin(t * 1.1) * .035; H.head.rotation.y = Math.sin(t * .7) * .14; H.body.rotation.x = 0; }
  else if (run) {
    H.head.rotation.z = H.head.rotation.y = H.body.rotation.z = H.chest.rotation.z = 0; const ph0 = phase; phase += dt * (9 + speed * .42); if (grounded && rollT <= 0 && Math.floor(phase / Math.PI) !== Math.floor(ph0 / Math.PI)) clip('step' + (rand() * 4 | 0), .28, .9 + rand() * .25); ease(H.root.rotation, 'y', Math.PI + ((laneI - 1) * LANE - px) * -.22, dt, 14); H.root.rotation.x = 0;
    if (power.kite > 0) { spin = 0; H.body.rotation.x = 0; set(.35, .7, .15, .9, -2.9, -.1, -2.9, -.1, .25, .74 + Math.sin(time.value * 5) * .02); armOut = .12; H.chest.rotation.y = 0; }
    else if (rollT > 0) { set(-2.1, 2.2, -2.1, 2.2, -1, -1.6, -1, -1.6, .75, .4, 30); spin += dt * Math.PI * 2 / .62; H.body.rotation.x = spin; }
    else { spin = 0; H.body.rotation.x = 0;
      if (!grounded) { set(-1.25, 1.5, .35, .9, -2.3, -.5, -2.1, -.6, .1, .8); armOut = .6; }
      else set(-s * 1.0 - .22, .3 + Math.max(0, c) * 1.45, s * 1.0 - .22, .3 + Math.max(0, -c) * 1.45, s * .95, -1.55, -s * .95, -1.55, .2, .72 + Math.abs(c) * .07, 40);
      H.chest.rotation.y = grounded ? s * .16 : 0; }
  } else if (deadT < .55) { set(-1.2, .3, -1.0, .5, -1.6, -.3, -1.7, -.2, .3, .3, 12); H.body.rotation.x = lerp(H.body.rotation.x % (Math.PI * 2), -.35, Math.min(1, dt * 12)); armOut = .8; }
  else { // caught: he turns round and holds his ears to say sorry
    H.body.rotation.x = 0; H.chest.rotation.y = 0; ease(H.root.rotation, 'y', .25, dt, 9); elbowZ = 2.1; waveE = -2.1; set(-.12, .24, -.12, .24, 0, -.25, 0, -.25, .06, .7 + Math.abs(Math.sin(time.value * 5)) * .02, 10); armOut = 1.75; H.head.rotation.x = .12; H.head.rotation.z = Math.sin(time.value * 5) * .07; }
  if (state !== 'dead') H.head.rotation.x = 0;
  H.armL[1].rotation.z = elbowZ; H.armR[1].rotation.z = waveE; H.armL[0].rotation.z = armOut; H.armR[0].rotation.z = waveZ || -armOut;
  for (const k of ['L', 'R']) { const l = H['leg' + k]; H['foot' + k].rotation.x = run && grounded && !rollT ? clamp(-(l[0].rotation.x + l[1].rotation.x) * .55, -.7, .35) : 0; }
  heldKite.visible = run && power.kite > 0; heldKite.position.set(px, py + 2.45 + Math.sin(time.value * 4) * .06, -.7); heldKite.rotation.set(-.35, 0, Math.sin(time.value * 3) * .12); wornTopi.visible = run && power.topi > 0;
  let gy = 0; for (const o of obs) if (o.T.stand && o.z > 0 && o.z < o.T.len && Math.abs(px - o.m.position.x) < 1) gy = Math.max(gy, Math.min(py, o.T.ramp ? o.T.y1 * o.z / o.T.len : o.T.y1));
  shadow.position.set(px, gy + .04, 0); shadow.scale.setScalar(Math.max(.4, 1 - (py - gy) * .2));
}
let momPh = 0, momY = 0;
function poseMom(dt) {
  const m = mom, caught = state === 'dead' && deadT > .3; m.root.visible = state === 'menu' || caught || (state === 'run' && momZ < 6); if (!m.root.visible) return;
  const t = time.value, L = (o, v) => ease(o, 'x', v, dt, 22); momPh += dt * 15; const s = Math.sin(momPh), c = Math.cos(momPh); let shakeIt = -2.5 + Math.sin(t * 13) * .4;
  if (state === 'run') { let fy = 0; for (const o of obs) if (Math.abs(o.m.position.x - m.root.position.x) < 1.4 && o.z > momZ - .8 && o.z - o.T.len < momZ + .4 && o.T.y0 === 0) fy = Math.max(fy, o.T.y1); momY += (fy - momY) * Math.min(1, dt * 12); // she hops over whatever is in her way
    const side = px > 1 ? -1 : 1; m.root.position.set(lerp(m.root.position.x, px + side * .95, Math.min(1, dt * 5)), momY + Math.abs(c) * .06, momZ); m.root.rotation.y = Math.PI; L(m.legL[0].rotation, -s * .85 - .15); L(m.legL[1].rotation, .3 + Math.max(0, c) * 1.2); L(m.legR[0].rotation, s * .85 - .15); L(m.legR[1].rotation, .3 + Math.max(0, -c) * 1.2); L(m.armL[0].rotation, s); L(m.armL[1].rotation, -1.4); m.chest.rotation.x = .16; }
  else { momY = 0; const menu = state === 'menu'; m.root.position.set(menu ? .85 : px + .95, 0, menu ? -1.7 : lerp(3, .05, Math.min(1, (deadT - .3) * 2.6))); m.root.rotation.y = menu ? -.35 + Math.sin(t) * .06 : -.75; L(m.legL[0].rotation, -.05); L(m.legL[1].rotation, .05); L(m.legR[0].rotation, .05); L(m.legR[1].rotation, 0); L(m.armL[0].rotation, .35); L(m.armL[1].rotation, -1.75); m.chest.rotation.x = .1 + Math.sin(t * 13) * .02; }
  m.head.rotation.z = Math.sin(t * 9) * .06; m.head.rotation.x = .05; m.armL[0].rotation.z = state === 'run' ? .25 : 1.05; m.armR[0].rotation.x = shakeIt; m.armR[0].rotation.z = -.35; m.armR[1].rotation.x = -.5 + Math.sin(t * 13 + 1) * .35; handSlip.visible = !(slip && slip.t <= 0);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), look = new THREE.Vector3(0, 1, -4);
function draw(dt) {
  coinList.forEach((c, i) => coinMesh.setMatrixAt(i, M.compose(V.set(c.x, c.y, c.z), Q.setFromAxisAngle(UP, Math.sin(time.value * 3 + c.z * .3) * .75), SC.set(1, 1, 1)))); coinMesh.count = coinList.length; coinMesh.instanceMatrix.needsUpdate = true;
  fxs.forEach((f, i) => { if (f.life > 0) { f.life -= dt; f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; } fx.setMatrixAt(i, M.compose(V.set(f.x || 0, f.y || 0, f.z || 0), Q.identity(), SC.setScalar(f.life > 0 ? f.s * f.life * 2 : 0))); }); fx.instanceMatrix.needsUpdate = true;
  const tall = innerWidth < innerHeight, k = Math.min(1, dt * (state === 'menu' ? 20 : 6)); shake = Math.max(0, shake - dt);
  if (state === 'menu') { camera.position.lerp(V.set(0, 1.3, tall ? 3.1 : 3.4), k); look.lerp(V.set(0, tall ? .98 : .95, 0), k); }
  else if (state === 'dead' && deadT > .45) { const q = Math.min(1, dt * 4); camera.position.lerp(V.set(px + .4, 1.55, tall ? 4.9 : 4.1), q); look.lerp(V.set(px + .42, tall ? .55 : .75, 0), q); }
  else { camera.position.lerp(V.set(px * .72, 3.75 + py * .65, tall ? 6.1 : 5.6), k); look.lerp(V.set(px * .82, 1.45 + py * .6, -5), k); }
  sun.target.position.set(px, py + .8, .3); sun.position.set(px - 3, py + 7.8, 7.3); // the shadow light follows him
  { const t = time.value % 3.7, u = (time.value + 1.3) % 4.9; hero.eyes.morphTargetInfluences[0] = Math.max(0, 1 - Math.abs(t - .1) / .1); mom.eyes.morphTargetInfluences[0] = Math.max(0, 1 - Math.abs(u - .1) / .1); } // blinking
  const S = shake * .35; camera.position.x += (rand() - .5) * S; camera.position.y += (rand() - .5) * S; camera.lookAt(look);
  renderer.render(scene, camera);
}

const pwEls = {};
function drawPowers() { for (const k in power) { let e = pwEls[k]; if (!power[k]) { e?.remove(); delete pwEls[k]; continue; } if (!e || !e.isConnected) { e = pwEls[k] = document.createElement('div'); e.className = 'pw'; e.innerHTML = `<em>${PW[k].icon}</em><span>${{ momo: '2x', chiya: 'Boost', kite: 'Fly', topi: 'Shield', selroti: 'Magnet' }[k]}<u><s></s></u></span>`; $('powers').append(e); } e.querySelector('s').style.width = power[k] / PW[k].t * 100 + '%'; } }
let last = 0, slow = 0, frames = 0, fpsT = 0, uiScore = -1;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); if (document.hidden || paused) return;
  time.value += dt;
  if (state === 'run') { for (let n = Math.ceil(dt / .017), i = 0; i < n && state === 'run'; i++) step(dt / n); }
  else if (state === 'dead') { const was = deadT; deadT += dt; if (was <= .5 && deadT > .5) { for (const o of obs) if (o.z > -7 && o.z - o.T.len < 6) o.m.visible = false; coinList = coinList.filter(c => c.z < -7); caughtShow(); } if (deadT > overAt && $('over').hidden) { $('busted').hidden = true; music(.12); const sc = Math.floor(score), nb = sc > best; if (nb) { best = sc; try { localStorage.setItem('fuchche-best', best); } catch {} }
    $('overtitle').textContent = nb ? 'New best!' : 'Mom caught you!'; $('final').textContent = sc.toLocaleString(); $('detail').textContent = `रु ${coins * 5} collected, best ${best.toLocaleString()}`; show('over', true); } }
  boyTick(dt);
  if (bubbleT > 0 && (bubbleT -= dt) <= 0) $('bubble').hidden = true;
  debris = debris.filter(o => { o.life -= dt; o.vy -= 25 * dt; o.m.position.x += o.vx * dt; o.m.position.y += o.vy * dt; o.m.position.z -= 9 * dt; o.m.rotation.x -= dt * 5; o.m.rotation.z += o.vx * dt * .4; return o.life > 0 || (scene.remove(o.m), false); });
  if (state === 'run') drawPowers();
  if (!grounded || state === 'dead') { if (state === 'dead') { py = Math.max(0, py - dt * 6); } }
  pose(dt); poseMom(dt); draw(dt);
  const sc = Math.floor(score || 0); if (sc !== uiScore) { uiScore = sc; $('score').textContent = sc; $('mult').textContent = 'x' + mult; }
  // drop resolution on phones that cannot keep up
  // 30 fps is often just Low Power Mode, so only slower than that counts
  slow = raw > .038 && raw < .2 ? slow + 1 : Math.max(0, slow - 1); if (slow > 50 && dpr <= 1 && sun.castShadow) { sun.castShadow = false; slow = 0; } // last resort on slow phones
  if (slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - .35); slow = 0; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); }
  frames++; fpsT += raw; if (fpsT > 1) { $('fps').textContent = `${Math.round(frames / fpsT)} fps  ${renderer.info.render.calls} draws  ${Math.round(renderer.info.render.triangles / 1000)}k tris  dpr ${dpr.toFixed(2)}`; frames = fpsT = 0; }
}

// ---------- input ----------
const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ' ': 'up', ArrowDown: 'down', s: 'down' };
addEventListener('keydown', e => { if (e.repeat) return; if (e.key === 'Escape' || e.key.toLowerCase() === 'p') { e.preventDefault(); return $('paused').hidden ? pause() : resume(); } if (paused) { if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.tagName !== 'BUTTON') resume(); return; } if (state === 'dead' && deadT > 1) overAt = 0; if ((e.key === 'Enter' || e.key === ' ') && (state === 'menu' || !$('over').hidden)) { e.preventDefault(); return start(); } const a = KEYS[e.key] || KEYS[e.key.toLowerCase()]; if (a) { e.preventDefault(); act(a); } });
let sx, sy, down = false;
addEventListener('pointerdown', e => { if (state === 'dead' && deadT > 1) overAt = 0; down = true; sx = e.clientX; sy = e.clientY; });
addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')); down = false; });
addEventListener('pointerup', () => { down = false; }); addEventListener('pointercancel', () => { down = false; });
$('play').onclick = $('again').onclick = start;
$('mute').onclick = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .6; $('mute').style.opacity = muted ? .45 : 1; $('mute').setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); ac?.suspend(); } else if (!paused) ac?.resume(); });
$('pause').onclick = pause; $('resume').onclick = resume; $('restart').onclick = start; addEventListener('blur', pause);

// ---------- load everything, then let the player in ----------
const COUNT = 9, TOTAL = COUNT + 6; let done = 0;
const tick = msg => { done++; $('bar').style.width = done / TOTAL * 100 + '%'; $('loadmsg').textContent = msg; return new Promise(r => setTimeout(r)); };
async function load() {
  await document.fonts.ready; await tick('Painting shop signs');
  mat = new THREE.MeshLambertMaterial({ map: makeAtlas(), vertexColors: true });
  const flagMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  flagMat.onBeforeCompile = s => { s.uniforms.uTime = time; s.vertexShader = 'attribute float sway; uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = uTime * 5.0 + position.x * 1.7 + position.z;\ntransformed.z += sway * sin(ph) * 0.16; transformed.y += sway * cos(ph) * 0.05;'); };
  await tick('Building the street');
  for (let i = 0; i < COUNT; i++) { const c = makeChunk(i, mat, flagMat); c.traverse(o => { o.receiveShadow = true; }); scene.add(c); chunks.push(c); await tick('Building the street'); }
  layChunks(10);
  types = makeObstacles(); await tick('Waking up Fuchche'); [hero, mom] = await Promise.all([loadCharacter('boy'), loadCharacter('mom')]); await tick('Mom is looking for her slipper');
  hero.root.scale.setScalar(.95); mom.root.scale.setScalar(1.14); scene.add(hero.root, mom.root); { const env = reflections(renderer); for (const c of [hero, mom]) c.root.traverse(o => { if (o.material) { o.material.envMap = env; o.material.envMapIntensity *= .4; } }); } props = makeProps();
  const prop = (k, s) => { const m = new THREE.Mesh(props[k], mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.scale.setScalar(s); return m; };
  // the slipper lies in her fist, toe outwards, and its twin is on her left foot
  handSlip = prop('slipper', .95); handSlip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0))); handSlip.position.set(0, -.39, -.022); mom.armR[1].add(handSlip); const worn = prop('worn', .8); worn.position.set(0, -.084, .055); mom.footL.add(worn); slipMesh = prop('slipper', 2.6); heldKite = prop('kite', 1.15); wornTopi = prop('topi', .56); wornTopi.position.set(0, .385, -.03); wornTopi.rotation.x = -.12; hero.head.add(wornTopi); scene.add(slipMesh, heldKite); slipMesh.visible = heldKite.visible = wornTopi.visible = false;
  mark = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 14, 1, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .42, depthWrite: false })); mark.frustumCulled = false; mark.visible = false; scene.add(mark);
  coinMesh = new THREE.InstancedMesh(...makeNote(), MAXC); coinMesh.frustumCulled = false; coinMesh.count = 0; scene.add(coinMesh);
  fx = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), MAXFX); fx.frustumCulled = false; for (let i = 0; i < MAXFX; i++) fx.setColorAt(i, new THREE.Color(1, 1, 1)); scene.add(fx);
  shadow = new THREE.Mesh(new THREE.CircleGeometry(.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1d2a, transparent: true, opacity: .16, depthWrite: false })); scene.add(shadow);
  await tick('Tuning the music'); await loadSounds();
  resize(); addEventListener('resize', () => { resize(); if (paused) renderer.render(scene, camera); }); reset(); await renderer.compileAsync(scene, camera); await tick('Ready');
  state = 'menu'; show('menu', true); if (new URLSearchParams(location.search).has('fps')) show('fps', true);
  last = performance.now(); requestAnimationFrame(frame); $('loading').classList.add('out'); setTimeout(() => show('loading', false), 500);
}
// used by the automated smoke test
window.__game = { act, start, dbg: { power, give(k) { power[k] = PW[k].t; }, throwSlipper() { slip = { lane: laneI, t: 1.05, z: 2.4 }; momNear = 2.6; say('slipper'); }, get slip() { return slip; }, get hero() { return hero; }, get mom() { return mom; }, scene, camera, renderer, clips, set state(v) { state = v; } }, get s() { return { state, dist, speed, score, coins, laneI, px, py, grounded, rollT, stumbleT, momZ, power: { ...power }, invincible: invincible(), slipLane: slip && slip.z > -1 ? slip.lane : -1, pickup: pickup && { k: pickup.k, x: pickup.x, z: pickup.z }, obs: obs.map(o => ({ z: o.z, lane: o.lane, len: o.T.len, y0: o.T.y0, y1: o.T.y1, stand: !!o.T.stand, ramp: !!o.T.ramp, move: o.T.move || 0 })) }; } };
load();
