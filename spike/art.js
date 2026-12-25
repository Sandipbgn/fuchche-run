// THROWAWAY DEMO. All art is generated here: one texture atlas, one material, one draw call per street piece.
import * as THREE from 'three';

export const LANE = 2.5;
export const CHUNK = 30;

// Bend the whole world down with distance (applies to every material).
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(
  'gl_Position = projectionMatrix * mvPosition;',
  'mvPosition.y -= 0.0013 * mvPosition.z * mvPosition.z;\ngl_Position = projectionMatrix * mvPosition;');

export function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];

// ---------- atlas ----------
const SIZE = 2048, regions = {};
let cv, ctx, ax = 0, ay = 0, rowH = 0;
function tile(name, w, h, draw) {
  if (ax + w > SIZE) { ax = 0; ay += rowH; rowH = 0; }
  if (ay + h > SIZE) throw new Error('atlas full at ' + name);
  ctx.save(); ctx.beginPath(); ctx.rect(ax, ay, w, h); ctx.clip(); ctx.translate(ax, ay); draw(ctx, w, h); ctx.restore();
  const p = 3; // inset hides neighbour bleed in mipmaps
  regions[name] = [(ax + p) / SIZE, 1 - (ay + h - p) / SIZE, (w - 2 * p) / SIZE, (h - 2 * p) / SIZE];
  ax += w; rowH = Math.max(rowH, h);
}
const fill = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function bricks(c, w, h, r, base = [176, 84, 56]) {
  fill(c, '#8d5a45', 0, 0, w, h);
  for (let y = 0, n = 0; y < h; y += 12, n++) for (let x = n % 2 ? -14 : 0; x < w; x += 28) {
    const k = .84 + r() * .28; fill(c, `rgb(${base.map(v => v * k | 0)})`, x + 1, y + 1, 26, 10);
  }
}
const SIGNS = [['चिया पसल', 'TEA SHOP', '#c8322b', '#fff3c9'], ['मोमो', 'MOMO', '#f2b01e', '#7a1712'], ['किराना पसल', 'GROCERY', '#1c7a4a', '#fff'],
  ['मिठाई पसल', 'SWEETS', '#d9478a', '#fff'], ['पुस्तक पसल', 'BOOKS', '#2458a6', '#ffe27a'], ['फलफूल', 'FRESH FRUIT', '#ef7a28', '#fff']];

export function makeAtlas() {
  cv = document.createElement('canvas'); cv.width = cv.height = SIZE; ctx = cv.getContext('2d');
  const r = rng(7);
  const speckle = (c, w, h, n, a) => { for (let i = 0; i < n; i++) fill(c, r() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`, r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); };
  tile('road', 512, 512, (c, w, h) => {
    fill(c, '#5d626c', 0, 0, w, h); speckle(c, w, h, 2600, .05);
    for (const x of [1 / 3, 2 / 3]) for (let y = 0; y < h; y += h / 2) fill(c, '#f3ead0', w * x - 5, y + 40, 10, 130);
    fill(c, '#e9c45a', 6, 0, 8, h); fill(c, '#e9c45a', w - 14, 0, 8, h);
  });
  tile('paver', 256, 256, (c, w, h) => { fill(c, '#a08d78', 0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = 205 + r() * 28 | 0; fill(c, `rgb(${k},${k - 18},${k - 42})`, x * 32 + 1.5, y * 32 + 1.5, 29, 29); } });
  tile('brick', 256, 256, (c, w, h) => bricks(c, w, h, r));
  const carved = (c, x, y, w, h) => {
    fill(c, '#3a2015', x - 12, y - 14, w + 24, h + 28); fill(c, '#7a4526', x - 6, y - 6, w + 12, h + 12); fill(c, '#1c1210', x, y, w, h);
    c.strokeStyle = '#96592f'; c.lineWidth = 4;
    c.save(); const clip = new Path2D(); clip.rect(x, y, w, h); c.clip(clip); c.beginPath();
    for (let i = -h; i < w; i += 15) { c.moveTo(x + i, y); c.lineTo(x + i + h, y + h); c.moveTo(x + i + h, y); c.lineTo(x + i, y + h); }
    c.stroke(); c.restore(); fill(c, '#d99a3d', x - 12, y - 18, w + 24, 5);
  };
  tile('newari', 256, 256, (c, w, h) => { bricks(c, w, h, r); carved(c, 78, 70, 100, 120); fill(c, '#5a3220', 0, 0, w, 14); fill(c, '#d9a14c', 0, 14, w, 4); });
  tile('modern', 256, 256, (c, w, h) => { fill(c, '#fff', 0, 0, w, h); speckle(c, w, h, 120, .03);
    fill(c, '#e4e0d8', 0, 0, w, 12); fill(c, '#fff', 54, 50, 148, 142); fill(c, '#32556f', 62, 58, 132, 126);
    c.fillStyle = 'rgba(190,228,245,.65)'; c.beginPath(); c.moveTo(62, 140); c.lineTo(140, 58); c.lineTo(178, 58); c.lineTo(62, 180); c.fill();
    c.strokeStyle = '#f5f5f0'; c.lineWidth = 5; for (let x = 95; x < 190; x += 33) { c.beginPath(); c.moveTo(x, 58); c.lineTo(x, 184); c.stroke(); }
    fill(c, '#c9c2b6', 46, 192, 164, 10); });
  tile('shutter', 256, 256, (c, w, h) => { fill(c, '#fff', 0, 0, w, h); for (let y = 0; y < h; y += 14) { fill(c, '#c9ced2', 0, y, w, 5); fill(c, '#8d9499', 0, y + 5, w, 2); } fill(c, '#6d757b', 110, 210, 36, 12); });
  tile('shop', 256, 256, (c, w, h) => { fill(c, '#3b2417', 0, 0, w, h); fill(c, '#ffdf9a', 12, 10, w - 24, 40);
    for (let y = 0; y < 4; y++) { for (let x = 16; x < w - 20;) { const bw = 12 + r() * 16; fill(c, `hsl(${r() * 360},75%,${48 + r() * 18}%)`, x, 62 + y * 46 + r() * 10, bw, 34); x += bw + 3; } fill(c, '#9c6234', 8, 98 + y * 46, w - 16, 6); } });
  tile('roof', 256, 256, (c, w, h) => { fill(c, '#8e3f2c', 0, 0, w, h);
    for (let y = 0; y < h; y += 16) { for (let x = 0; x < w; x += 16) { const k = .85 + r() * .3; fill(c, `rgb(${196 * k | 0},${94 * k | 0},${62 * k | 0})`, x + 1, y, 14, 13); } fill(c, 'rgba(60,20,15,.45)', 0, y + 13, w, 3); } });
  tile('white', 64, 64, (c, w, h) => fill(c, '#fff', 0, 0, w, h));
  tile('hazard', 256, 64, (c, w, h) => { fill(c, '#fff', 0, 0, w, h); c.fillStyle = '#d8382f'; for (let x = -64; x < w; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 96, 0); c.lineTo(x + 64, 0); c.fill(); } });
  tile('awning', 256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) fill(c, i % 2 ? '#fff' : '#dcdcdc', i * 32, 0, 32, h); for (let i = 1; i < 8; i += 2) fill(c, '#fff8e8', i * 32, 0, 32, h); });
  SIGNS.forEach(([np, en, bg, fg], i) => tile('sign' + i, 512, 128, (c, w, h) => {
    fill(c, bg, 0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 58px "Noto Sans Devanagari","Kohinoor Devanagari",sans-serif'; c.fillText(np, w / 2, 52);
    c.font = '800 24px sans-serif'; c.fillText(en, w / 2, 102); }));
  const flower = (c, x, y, s, a, b) => { c.fillStyle = a; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.047) * s, y + Math.sin(i * 1.047) * s, s * .62, 0, 7); c.fill(); } c.fillStyle = b; c.beginPath(); c.arc(x, y, s * .6, 0, 7); c.fill(); };
  const np = '"Noto Sans Devanagari","Kohinoor Devanagari",sans-serif', word = (c, t, x, y, px, col, w) => { c.fillStyle = col; c.font = `800 ${px}px ${np}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y, w); }, disc = (c, x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
  const plate = (c, x, y, t) => { fill(c, '#111', x - 47, y - 13, 94, 26); fill(c, '#fff', x - 45, y - 11, 90, 22); fill(c, '#111', x - 43, y - 9, 86, 18); word(c, t, x, y + 1, 15, '#fff', 80); };
  const glassy = (c, x, y, w, h) => { fill(c, '#14303d', x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = 'rgba(175,222,242,.42)'; c.beginPath(); c.moveTo(x + w * .1, y + h); c.lineTo(x + w * .42, y); c.lineTo(x + w * .66, y); c.lineTo(x + w * .34, y + h); c.fill(); c.restore(); };
  // Nepali highway truck: painted tailgate with watching eyes, Himalaya and a goodbye
  tile('truckBack', 384, 384, (c, w, h) => { fill(c, '#a3261d', 0, 0, w, h); fill(c, '#f5b82e', 9, 9, w - 18, h - 18); fill(c, '#0f6f63', 18, 18, w - 36, h - 36);
    const g = c.createLinearGradient(0, 74, 0, 200); g.addColorStop(0, '#2b7fd0'); g.addColorStop(1, '#ffc98a'); c.fillStyle = g; c.fillRect(28, 74, w - 56, 126); disc(c, 300, 108, 17, '#ffd23f');
    for (const [col, pts] of [['#5a7fb0', [28, 200, 90, 128, 150, 172, 220, 118, 300, 176, 356, 142, 356, 200]], ['#fff', [28, 200, 80, 150, 118, 176, 186, 92, 232, 150, 262, 126, 356, 200]], ['#2f7d46', [28, 200, 100, 184, 190, 192, 280, 180, 356, 194, 356, 200]]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.fill(); }
    word(c, 'जय पशुपतिनाथ', w / 2, 58, 29, '#ffe27a', w - 60);
    fill(c, '#f5b82e', 24, 208, w - 48, 66); fill(c, '#c21f2a', 29, 213, w - 58, 56); word(c, 'HORN PLEASE', w / 2, 242, 40, '#fff', w - 76);
    for (const x of [70, w - 70]) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, 308, 38, 19, 0, 0, 7); c.fill(); disc(c, x, 308, 15, '#1d4f91'); disc(c, x, 308, 7, '#000'); c.strokeStyle = '#111'; c.lineWidth = 6; c.beginPath(); c.arc(x, 330, 48, 3.9, 5.5); c.stroke(); }
    word(c, 'फेरि भेटौँला', w / 2, 306, 28, '#ffe27a', 140); for (let x = 30; x < w - 20; x += 27) flower(c, x, 356, 6, x % 2 ? '#f04f8a' : '#ff8a1e', '#fff'); });
  tile('truckSide', 512, 192, (c, w, h) => { fill(c, '#a3261d', 0, 0, w, h); for (let i = 0; i < 8; i++) { const x = i * 64; fill(c, ['#0f6f63', '#f5b82e', '#1d5fa8', '#d9482b'][i % 4], x + 5, 14, 54, h - 28); fill(c, 'rgba(255,255,255,.75)', x + 11, 20, 42, 3); fill(c, 'rgba(255,255,255,.75)', x + 11, h - 23, 42, 3); flower(c, x + 32, 58, 11, '#fff', '#e0397d'); c.fillStyle = '#ffe27a'; c.beginPath(); c.moveTo(x + 32, 92); c.lineTo(x + 50, 124); c.lineTo(x + 32, 156); c.lineTo(x + 14, 124); c.fill(); disc(c, x + 32, 124, 8, '#a3261d'); } fill(c, '#f5b82e', 0, 0, w, 8); fill(c, '#f5b82e', 0, h - 8, w, 8); });
  // Kathmandu local bus
  tile('busFront', 384, 384, (c, w, h) => { fill(c, '#1c62b7', 0, 0, w, h); fill(c, '#fff', 0, 232, w, 26); fill(c, '#d8322f', 0, 258, w, 10); fill(c, '#0c1c2c', 34, 8, w - 68, 50); word(c, 'काठमाडौं – पोखरा', w / 2, 34, 31, '#ffbe3a', w - 86);
    glassy(c, 18, 68, 168, 146); glassy(c, 198, 68, 168, 146); fill(c, 'rgba(216,50,47,.92)', 18, 68, w - 36, 26); word(c, 'नेपाल यातायात', w / 2, 82, 20, '#fff', 260);
    for (let i = 0; i < 25; i++) { const x = 22 + i * 14.2; disc(c, x, 100 + Math.sin(i / 24 * Math.PI * 3) ** 2 * 18, 7, i % 2 ? '#ffb21e' : '#ff7a1a'); }
    disc(c, 278, 150, 17, '#c98f66'); fill(c, '#e9e4d4', 254, 168, 48, 46); c.strokeStyle = '#111'; c.lineWidth = 6; c.beginPath(); c.ellipse(278, 204, 32, 13, 0, 0, 7); c.stroke(); c.strokeStyle = '#0a141c'; c.lineWidth = 4; for (const x of [60, 236]) { c.beginPath(); c.moveTo(x, 214); c.lineTo(x + 62, 150); c.stroke(); }
    for (const x of [58, w - 58]) { disc(c, x, 302, 29, '#cfd6da'); disc(c, x, 302, 23, '#fff8dc'); disc(c, x, 302, 11, '#fff'); fill(c, '#ff9a1e', x - 20, 336, 40, 11); } fill(c, '#0c2c52', 104, 274, w - 208, 58); for (let y = 280; y < 328; y += 11) fill(c, '#b9c4cc', 110, y, w - 220, 4); word(c, 'नमस्ते', w / 2, 303, 34, '#ffd23f'); fill(c, '#dfe5e8', 0, 350, w, 34); plate(c, w / 2, 367, 'बा २ ख ३४५६'); });
  tile('busSide', 512, 160, (c, w, h) => { fill(c, '#1c62b7', 0, 0, w, h); fill(c, '#fff', 0, 98, w, 14); fill(c, '#d8322f', 0, 112, w, 7); for (let i = 0; i < 7; i++) { glassy(c, 10 + i * 72, 18, 60, 62); if (i % 2) disc(c, 40 + i * 72, 56, 13, '#8a5a3c'); } word(c, 'नेपाल यातायात', w / 2, 139, 26, '#fff'); });
  // Safa tempo: white electric three-wheeler, passengers on two benches, open at the back
  tile('tempoBack', 256, 256, (c, w, h) => { fill(c, '#f4f6f2', 0, 0, w, h); fill(c, '#1d9a55', 0, 0, w, 50); word(c, 'सफा टेम्पो', w / 2, 26, 32, '#fff', 200); fill(c, '#1a2226', 62, 58, 132, 176); fill(c, '#33424a', 76, 66, 104, 60); fill(c, '#8fc3d9', 84, 72, 88, 44);
    for (const [x, col] of [[82, '#d8322f'], [174, '#2f6fd0']]) { disc(c, x, 122, 15, '#c08a62'); c.fillStyle = '#17110f'; c.beginPath(); c.arc(x, 117, 16, 3.1, 6.3); c.fill(); fill(c, col, x - 18, 137, 36, 52); fill(c, '#2a2d38', x - 18, 189, 36, 30); }
    fill(c, '#1d9a55', 0, 186, 60, 12); fill(c, '#1d9a55', 196, 186, 60, 12); for (const x of [30, 226]) { fill(c, '#d8322f', x - 13, 204, 26, 16); fill(c, '#ffab2e', x - 13, 222, 26, 9); } glassy(c, 12, 66, 40, 70); glassy(c, 204, 66, 40, 70); fill(c, '#59626a', 0, 236, w, 20); word(c, 'बा १ ह ७८९', 226, 164, 13, '#222', 54); word(c, 'ZERO SMOKE', 30, 164, 11, '#1d7a45', 54); });
  tile('tempoSide', 384, 192, (c, w, h) => { fill(c, '#f4f6f2', 0, 0, w, h); fill(c, '#1d9a55', 0, 0, w, 28); for (let i = 0; i < 4; i++) { fill(c, '#1a2a30', 14 + i * 92, 38, 80, 58); disc(c, 50 + i * 92, 76, 14, '#b98560'); fill(c, ['#d8322f', '#2f6fd0', '#f0b03a', '#7a4fb5'][i], 32 + i * 92, 88, 36, 8); } fill(c, '#1d9a55', 0, 104, w, 9); word(c, 'सफा टेम्पो  SAFA TEMPO', w / 2, 140, 28, '#1d7a45', w - 30); fill(c, '#59626a', 0, 172, w, 20); });
  // auto rickshaw
  tile('autoFront', 256, 256, (c, w, h) => { fill(c, '#17945a', 0, 0, w, h); fill(c, '#f7c52b', 0, 0, w, 44); word(c, 'अटो', w / 2, 24, 30, '#7a1712'); glassy(c, 24, 50, w - 48, 88); disc(c, 128, 96, 17, '#c08a62'); c.fillStyle = '#17110f'; c.beginPath(); c.arc(128, 91, 18, 3.1, 6.3); c.fill(); fill(c, '#7d8a5a', 102, 112, 52, 26); for (let i = 0; i < 16; i++) disc(c, 30 + i * 13, 54 + Math.sin(i / 15 * Math.PI) * 13, 5.5, i % 2 ? '#ffb21e' : '#ff7a1a');
    disc(c, 128, 178, 25, '#cfd6da'); disc(c, 128, 178, 19, '#fff8dc'); for (const x of [44, 212]) disc(c, x, 170, 10, '#ffab2e'); fill(c, '#f7c52b', 0, 146, 74, 7); fill(c, '#f7c52b', 182, 146, 74, 7); plate(c, 128, 222, 'बा ४ ह ५०५'); });
  tile('autoSide', 256, 256, (c, w, h) => { fill(c, '#17945a', 0, 0, w, h); fill(c, '#f7c52b', 0, 0, w, 58); fill(c, '#1a2226', 22, 58, 96, 116); fill(c, '#1a2226', 134, 58, 86, 82); disc(c, 176, 96, 17, '#b98560'); fill(c, '#e0397d', 152, 112, 48, 28); fill(c, '#7a3b22', 28, 132, 40, 42); fill(c, '#f7c52b', 0, 186, w, 9); word(c, 'माया नमार', w / 2, 218, 28, '#ffe27a'); });
  tile('taxiBack', 256, 128, (c, w, h) => { fill(c, '#fff', 0, 0, w, h); fill(c, '#d8382f', 12, 30, 36, 34); fill(c, '#d8382f', w - 48, 30, 36, 34); fill(c, '#222', 84, 48, 88, 34); c.fillStyle = '#fff'; c.font = '800 22px sans-serif'; c.textAlign = 'center'; c.fillText('TAXI', 128, 73); fill(c, '#555c63', 0, 98, w, 30); });
  tile('glass', 128, 64, (c, w, h) => { fill(c, '#1d3c4e', 0, 0, w, h); c.fillStyle = 'rgba(180,225,245,.5)'; c.beginPath(); c.moveTo(20, h); c.lineTo(60, 0); c.lineTo(86, 0); c.lineTo(46, h); c.fill(); });
  tile('eyes', 256, 128, (c, w, h) => { fill(c, '#f2bd3a', 0, 0, w, h); for (const s of [-1, 1]) { const x = w / 2 + s * 58;
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, 62, 40, 17, 0, 0, 7); c.fill(); c.fillStyle = '#2065ab'; c.beginPath(); c.arc(x, 60, 13, 0, 7); c.fill();
      c.strokeStyle = '#231712'; c.lineWidth = 7; c.beginPath(); c.arc(x, 78, 46, 3.75, 5.67); c.stroke(); }
    c.strokeStyle = '#231712'; c.lineWidth = 5; c.beginPath(); c.arc(w / 2, 92, 9, 2, 7.5); c.stroke(); });
  tile('banner', 512, 128, (c, w, h) => { fill(c, '#d8382f', 0, 0, w, h); fill(c, '#ffd23f', 0, 0, w, 12); fill(c, '#ffd23f', 0, h - 12, w, 12); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 66px "Noto Sans Devanagari","Kohinoor Devanagari",sans-serif'; c.fillText('स्वागतम्', w / 2, 84); });
  tile('dhaka', 256, 128, (c, w, h) => { fill(c, '#b3202c', 0, 0, w, h); const cols = ['#111', '#ffc93c', '#fff', '#1c8a55', '#ef7a28']; for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) { const X = x * 32 + (y % 2) * 16 - 8, Y = y * 32 + 16; for (let k = 0; k < 3; k++) { c.fillStyle = cols[(x + y + k * 2) % 5]; const q = 15 - k * 5; c.beginPath(); c.moveTo(X, Y - q); c.lineTo(X + q, Y); c.lineTo(X, Y + q); c.lineTo(X - q, Y); c.fill(); } } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- mesh builder: bakes many shapes into one geometry ----------
const FACES = ['px', 'nx', 'py', 'ny', 'pz', 'nz'], tmpC = new THREE.Color(), tmpM = new THREE.Matrix4(), tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion();
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  geo(g, x, y, z, color, { region = 'white', rx = 0, ry = 0, rz = 0, s = [1, 1, 1], faces, skip = '' } = {}) {
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), new THREE.Vector3(...s));
    g = g.index ? g.toNonIndexed() : g.clone(); g.applyMatrix4(tmpM);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      let reg = region, col = color;
      if (faces) { const f = FACES[Math.floor(i / 6)]; if (skip.includes(f)) continue; const v = faces[f]; if (v) [reg, col] = Array.isArray(v) ? v : [v, 0xffffff]; }
      const R = regions[reg], py = P.getY(i), ao = .72 + .28 * Math.min(1, Math.max(0, py) / 1.6); // cheap baked grounding shade
      tmpC.set(col).multiplyScalar(reg === 'road' || reg === 'paver' ? 1 : ao);
      this.p.push(P.getX(i), py, P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(tmpC.r, tmpC.g, tmpC.b);
      this.u.push(R[0] + U.getX(i) * R[2], R[1] + U.getY(i) * R[3]);
    }
    return this;
  }
  // y is the bottom of the box. Faces pointing away from the camera are dropped.
  box(x, y, z, w, h, d, color, faces = {}, rot = {}) { return this.geo(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, color, { faces, skip: rot.rx || rot.ry || rot.rz ? '' : 'nz ny', ...rot }); }
  ball(x, y, z, r, color, s, d = 1) { return this.geo(new THREE.IcosahedronGeometry(r, d), x, y, z, color, { s }); }
  cyl(x, y, z, rt, rb, h, color, o = {}, seg = 8) { return this.geo(new THREE.CylinderGeometry(rt, rb, h, seg), x, y + h / 2, z, color, o); }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); return g;
  }
}
// four-sided cone whose edges line up with the axes
const hip = (() => { const g = new THREE.CylinderGeometry(.12, .7071, 1, 4); g.rotateY(Math.PI / 4); return g; })();
Builder.prototype.roof = function (x, y, z, w, d, h) { return this.geo(hip, x, y + h / 2, z, 0xffffff, { region: 'roof', s: [w, h, d] }); };

// ---------- street pieces ----------
const PASTEL = [0xf6a5a0, 0x8fd0d8, 0xf7d779, 0xb5dba0, 0xf3b27a, 0xc9b3e6], AWN = [0xd8382f, 0x1c7a4a, 0x2458a6, 0xef7a28];
function shopfront(b, s, z, d, r) {
  const f = s < 0 ? 'px' : 'nx', n = Math.max(1, Math.round(d / 3.4)), w = d / n;
  for (let i = 0; i < n; i++) {
    const zz = z - d / 2 + w * (i + .5), open = r() > .28;
    b.box(s * 7.45, 0, zz, .3, 2.7, w - .3, 0x6b4028, { [f]: open ? 'shop' : ['shutter', pick(r, PASTEL)] });
    b.box(s * 6.45, 2.45, zz, 1.9, .1, w - .25, pick(r, AWN), { py: ['awning', pick(r, AWN)] }, { rz: s * .32 });
    b.box(s * 7.12, 2.86, zz, .16, .85, w - .5, 0x3b2a20, { [f]: 'sign' + Math.floor(r() * SIGNS.length), });
    if (open) for (let k = 0; k < 3; k++) { b.cyl(s * 6.75, 0, zz - w / 3 + k * w / 3.2, .38, .28, .5, 0xb98149, {}, 7); for (let q = 0; q < 4; q++) b.ball(s * 6.75 + (r() - .5) * .4, .56, zz - w / 3 + k * w / 3.2 + (r() - .5) * .4, .17, pick(r, [0xe5432f, 0xff9a26, 0x59a834, 0xffd23f]), [1, 1, 1], 0); }
  }
}
function house(b, s, z, d, r) {
  const f = s < 0 ? 'px' : 'nx', old = r() < .55, floors = 2 + Math.floor(r() * 3), H = 2.7, tint = pick(r, PASTEL), n = Math.round(d / 2.7), w = d / n, X = s * 10.4;
  b.box(X, 0, z, 5.9, 3.7, d - .15, old ? 0xffffff : tint, old ? { pz: 'brick', [f]: 'brick' } : {});
  shopfront(b, s, z, d - .2, r);
  let y = 3.7;
  for (let k = 0; k < floors; k++, y += H) {
    for (let i = 0; i < n; i++) { const zz = z - d / 2 + w * (i + .5), reg = old ? 'newari' : ['modern', tint];
      b.box(X, y, zz, 5.9, H, w - (i === 0 || i === n - 1 ? .08 : 0), old ? 0xb05438 : tint, i === n - 1 ? { [f]: reg, pz: reg } : { [f]: reg });
      if (old) b.box(s * 7.36, y + .5, zz, .22, .16, 1.5, 0x5a3220); }
    if (old) b.box(s * 7.35, y - .08, z, .3, .16, d - .1, 0x4a2918);
    else { b.box(s * 6.95, y - .1, z, 1.1, .14, d - .3, 0xf1ece2); // balcony
      b.box(s * 6.45, y + .62, z, .07, .07, d - .3, 0x4c5964); for (let q = 0; q <= n * 2; q++) b.box(s * 6.45, y, z - d / 2 + .2 + q * (d - .4) / (n * 2), .06, .64, .06, 0x4c5964);
      if (r() > .4) for (let q = 0; q < 3; q++) b.box(s * 6.4, y + .1, z - 1 + q * .75, .05, .62, .55, pick(r, [0xe0397d, 0x3b86d1, 0xffd23f, 0xffffff, 0x3aa56b])); // laundry
      else for (let q = 0; q < 2; q++) { b.cyl(s * 6.7, y, z - 1 + q * 2, .16, .12, .26, 0xb5582f, {}, 6); b.ball(s * 6.7, y + .42, z - 1 + q * 2, .27, 0x3f9142, [1, 1, 1], 0); } }
  }
  if (old) { b.roof(X, y - .05, z, 9, d + 1.7, 2); for (let i = 0; i <= n; i++) b.box(s * 7.0, y - .75, z - d / 2 + .3 + i * (d - .6) / n, .12, 1.05, .12, 0x8a4f28, {}, { rz: s * .6 }); }
  else { b.box(X, y, z, 6.1, .5, d, 0xf1ece2); b.cyl(X, y + .5, z - d / 5, .75, .75, 1.35, 0x23272e, {}, 10); if (r() > .5) b.box(X + s * -1, y + .5, z + d / 4, 1.8, 1.7, 1.8, tint); }
}
function tree(b, x, z, r, k = 1) { b.cyl(x, 0, z, .13 * k, .22 * k, 2.3 * k, 0x74492c, {}, 6); for (const [dx, y, dz, q] of [[0, 3, 0, 1.15], [.6, 2.6, .35, .8], [-.55, 2.75, -.3, .85]]) b.ball(x + dx * k, y * k, z + dz * k, q * k, pick(r, [0x4aa04a, 0x5bb04f, 0x3d8f4b]), [1, .85, 1], 1); }
function person(b, x, z, r) { const c = pick(r, [0xe0397d, 0x2f7fd0, 0xf2b01e, 0x7a4fb5, 0x2a9d6a, 0xd8382f]);
  b.cyl(x, 0, z, .17, .2, .75, 0x3a4258, {}, 7).cyl(x, .7, z, .2, .27, .68, c, {}, 8).ball(x, 1.62, z, .22, 0xc68a5e).ball(x, 1.71, z - .03, .225, 0x231815, [1, .8, 1]);
  for (const q of [-1, 1]) b.box(x + q * .28, .8, z, .11, .52, .12, c, {}, { rz: q * .18 }); if (r() > .6) b.box(x, .85, z + .25, .34, .45, .2, 0xd8382f); }
function cow(b, x, z) { b.box(x, .55, z, .62, .62, 1.35, 0xf0e3cf).box(x, .95, z + .82, .36, .4, .5, 0xf0e3cf).box(x, .93, z + 1.02, .3, .2, .2, 0xd9a08c).box(x + .12, .75, z - .1, .42, .36, .55, 0x8a5a3a);
  for (const i of [-1, 1]) { b.box(x + i * .2, 0, z + .48, .15, .6, .15, 0xe3d3ba).box(x + i * .2, 0, z - .48, .15, .6, .15, 0xe3d3ba).box(x + i * .17, 1.33, z + .72, .06, .22, .06, 0x5a4a3c).box(x + i * .27, 1.18, z + .72, .2, .1, .08, 0xe3d3ba); } b.cyl(x, .86, z + .72, .26, .26, .08, 0xff9a26, {}, 8); }
function stall(b, x, z, r) { const c = pick(r, AWN); b.box(x, .45, z, 1.2, .5, 1.7, 0xa8693a).cyl(x, 0, z, .04, .04, 2.6, 0x6b4028, {}, 5).geo(new THREE.ConeGeometry(1.5, .65, 8), x, 2.75, z, c);
  for (let i = 0; i < 12; i++) b.ball(x + (r() - .5) * .95, 1.05, z + (r() - .5) * 1.4, .17, pick(r, [0xff9a26, 0xe5432f, 0x59a834, 0xffd23f]), [1, 1, 1], 0); }
function pagoda(b, s, z) { const X = s * 11; b.box(X, 0, z, 7.4, .5, 7.4, 0xc7b49c).box(X, .5, z, 6.2, .5, 6.2, 0xb8a48b).box(X, 1, z, 4, 2.6, 4, 0xffffff, { pz: 'newari', px: 'newari', nx: 'newari' });
  b.roof(X, 3.4, z, 7, 7, 1.7).box(X, 4.7, z, 2.8, 1.8, 2.8, 0xffffff, { pz: 'newari', px: 'newari', nx: 'newari' }).roof(X, 6.3, z, 5, 5, 1.5).box(X, 7.5, z, 1.8, 1.4, 1.8, 0xffffff, { pz: 'newari', px: 'newari', nx: 'newari' }).roof(X, 8.7, z, 3.4, 3.4, 1.5).cyl(X, 10.1, z, .05, .24, 1.1, 0xffc531); }
function stupa(b, s, z) { const X = s * 12; b.cyl(X, 0, z, 5.2, 5.5, .8, 0xf2ece0, {}, 20).cyl(X, .8, z, 4.5, 4.7, .7, 0xffffff, {}, 20).geo(new THREE.SphereGeometry(4.1, 20, 8, 0, 7, 0, 1.571), X, 1.5, z, 0xffffff, { s: [1, .85, 1] });
  b.box(X, 4.8, z, 1.9, 1.4, 1.9, 0xf2bd3a, { pz: 'eyes', px: 'eyes', nx: 'eyes' }); for (let i = 0; i < 9; i++) b.cyl(X, 6.2 + i * .28, z, .75 - i * .075, .82 - i * .075, .24, i % 2 ? 0xe5a823 : 0xffc531, {}, 10); b.cyl(X, 8.7, z, .55, .55, .1, 0xffc531, {}, 10).cyl(X, 8.8, z, .02, .15, .8, 0xffc531); }

const FLAG = [0x2f6fd0, 0xffffff, 0xd8382f, 0x2a9d5a, 0xffd23f];
function flagLine(f, x0, y0, z0, x1, y1, z1, n, sag) { // f = raw arrays; sway weight 0 at the string, 1 at the hem
  const at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t];
  for (let i = 0; i < n; i++) { const a = at((i + .08) / n), b = at((i + .92) / n), h = .56; tmpC.set(FLAG[i % 5]);
    for (const [q, w] of [[a, 1], [b, 1], [b, 0], [a, 1], [b, 0], [a, 0]]) { f.p.push(q[0], q[1] - h * w, q[2]); f.n.push(0, .4, 1); f.c.push(tmpC.r, tmpC.g, tmpC.b); f.w.push(w); } }
}

export function makeChunk(i, mat, flagMat) {
  const r = rng(100 + i * 17), b = new Builder(), f = { p: [], n: [], c: [], w: [] };
  for (let k = 0; k < 3; k++) { const z = -5 - k * 10;
    b.geo(new THREE.PlaneGeometry(8.7, 10, 1, 4), 0, 0, z, 0xffffff, { region: 'road', rx: -Math.PI / 2 });
    for (const s of [-1, 1]) for (let q = 0; q < 2; q++) b.box(s * 5.95, 0, z - 2.5 + q * 5, 3.3, .2, 5, 0xd8d2c6, { py: 'paver', [s < 0 ? 'px' : 'nx']: ['white', k % 2 ? 0xf5f1e6 : 0xf0bf3a] });
    for (const s of [-1, 1]) b.geo(new THREE.PlaneGeometry(26, 10, 1, 3), s * 20.5, .02, z, 0x86a85c, { rx: -Math.PI / 2 }); }
  for (const s of [-1, 1]) {
    const landmark = (i % 4 === 1 && s < 0) ? 'pagoda' : (i % 4 === 3 && s > 0) ? 'stupa' : null;
    let z = 0; const stops = landmark ? [8, 14, 8] : pick(r, [[8, 6, 9, 7], [7, 9, 6, 8], [10, 8, 12]]);
    for (const d of stops) { const c = z - d / 2; z -= d;
      if (landmark && d === 14) { landmark === 'pagoda' ? pagoda(b, s, c) : stupa(b, s, c); tree(b, s * 7.6, c + 5.6, r, 1.1); tree(b, s * 7.7, c - 5.6, r, .9);
        for (const q of [-1, 1]) flagLine(f, s * (landmark === 'stupa' ? 12 : 11), landmark === 'stupa' ? 8.7 : 10.6, c, s * 5, 3.2, c + q * 6.4, 16, .7); }
      else house(b, s, c, d, r); }
    for (let z = -7.5; z > -30; z -= 15) { // poles and the famous tangle of wires
      b.cyl(s * 4.75, .2, z, .09, .13, 7, 0x7d776e, {}, 6).box(s * 4.75, 6.4, z, 1.3, .1, .1, 0x5b554d).box(s * 4.75, 5, z + .15, .4, .55, .3, 0x9aa3a8);
      for (let q = 0; q < 4; q++) for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, sg = .5 + q * .16, Y = t => 6.5 - q * .28 - Math.sin(t * Math.PI) * sg, dy = Y(t1) - Y(t0);
        b.box(s * 4.75 + (q - 1.5) * .3, (Y(t0) + Y(t1)) / 2, z + 7.5 - (t0 + t1) / 2 * 15 - 0, .035, .035, Math.hypot(2.5, dy), 0x22252b, {}, { rx: Math.atan2(dy, 2.5) }); } }
    for (let k = 0; k < 6; k++) { const z = -2.5 - k * 5 + r() * 2, x = s * (5.2 + r() * .5), q = r();
      if (q < .42) person(b, x, z, r); else if (q < .6) stall(b, s * 5.75, z, r); else if (q < .74) tree(b, s * 5.3, z, r, .85); else if (q < .8) cow(b, s * 5.6, z); }
  }
  flagLine(f, -7, 8.6, -9, 7, 8.2, -12, 20, 1.2); if (i % 2) flagLine(f, -7, 8.3, -24, 7, 8.8, -20, 20, 1.2);
  const g = new THREE.Group(); g.add(new THREE.Mesh(b.build(), mat));
  const fg = new THREE.BufferGeometry(), A = (n, a, k) => fg.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); A('position', f.p, 3); A('normal', f.n, 3); A('color', f.c, 3); A('sway', f.w, 1);
  g.add(new THREE.Mesh(fg, flagMat)); g.children.forEach(m => m.frustumCulled = false); // the curve moves vertices, so bounds are wrong
  return g;
}

// ---------- obstacles. Front (nearest the player) is at z=0, body extends to -len ----------
export function makeObstacles() {
  const wheels = (b, zs, r, w) => { for (const z of zs) for (const s of [-1, 1]) b.geo(new THREE.CylinderGeometry(r, r, .3, 12), s * w, r, z, 0x1d1f24, { rz: Math.PI / 2 }).geo(new THREE.CylinderGeometry(r * .45, r * .45, .32, 8), s * w, r, z, 0xc9ced2, { rz: Math.PI / 2 }); };
  const shade = (b, l, w = 2.5) => b.box(0, .005, -l / 2, w, .02, l + .4, 0x33363d);
  const T = {}; let b;
  const tube = (b, x0, y0, z0, x1, y1, z1, r, col) => { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), l = d.length(), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return b.geo(new THREE.CylinderGeometry(r, r, l, 7), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, col, { rx: q.x, ry: q.y, rz: q.z }); };
  const garland = (b, x0, x1, y, z, sag, n = 13) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); b.ball(x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z, .07, i % 2 ? 0xffb21e : 0xff7a1a, [1, 1, 1], 0); } };
  b = shade(new Builder(), 8); b.box(0, .78, -3.2, 2.15, 2.12, 6.4, 0xa3261d, { pz: 'truckBack', px: 'truckSide', nx: 'truckSide', py: ['white', 0xb98f57] }).box(0, .6, -7.2, 2, 1.95, 1.5, 0xf5b82e).box(0, 2.45, -7.1, 2.2, .45, 1.3, 0xd9482b).box(0, .48, -3.6, 1.7, .3, 7.2, 0x2a2d33).box(0, .5, .04, 2.15, .2, .12, 0xffffff, { pz: 'hazard' });
  for (const s of [-1, 1]) { b.box(s * 1.05, .78, .04, .12, 2.12, .1, 0xf5b82e).box(s * .85, .74, .06, .24, .15, .08, 0xff3b30).box(s * .85, .1, -.55, .5, .42, .04, 0x15171b); for (let i = 0; i < 5; i++) b.box(s * 1.1, .78, -.6 - i * 1.3, .07, 2.12, .1, 0xf5b82e); tube(b, s * .95, .5, .1, s * .95, .16, .1, .018, 0x15171b); } b.box(0, 2.86, .02, 2.2, .06, .1, 0xf5b82e); garland(b, -1, 1, 2.86, .12, .1, 15);
  wheels(b, [-1.5, -2.6, -7], .5, .9); T.T = { len: 8, w: 2.1, y0: 0, y1: 2.9, stand: true, geo: b.build() };
  b = shade(new Builder(), 9); b.box(0, .42, -4.5, 2.15, 2.45, 9, 0x1c62b7, { pz: 'busFront', px: 'busSide', nx: 'busSide', py: ['white', 0xeef2f4] }).box(0, .4, .05, 2.2, .24, .16, 0xdfe5e8); for (const s of [-1, 1]) { tube(b, s * 1.05, 2.45, .02, s * 1.24, 2.2, .3, .025, 0x1d1f24); b.box(s * 1.24, 1.78, .3, .15, .42, .07, 0x1d1f24).box(s * .95, 2.87, -5.2, .05, .16, 5.6, 0xc9ced2); for (let i = 0; i < 6; i++) b.box(s * .95, 2.87, -2.6 - i, .07, .16, .05, 0xc9ced2); }
  wheels(b, [-1.6, -7.2], .48, .94); T.M = { len: 9, w: 2.1, y0: 0, y1: 2.9, stand: true, move: 8, geo: b.build() };
  // Safa tempo, seen from behind
  b = shade(new Builder(), 4.7); b.box(0, .4, -1.75, 1.9, 2.12, 3.5, 0xf4f6f2, { pz: 'tempoBack', px: 'tempoSide', nx: 'tempoSide', py: ['white', 0xdfe8e2] }).box(0, .42, -4, 1.35, 1.75, 1.1, 0xf4f6f2, { px: 'glass', nx: 'glass' }).box(0, .42, -4.1, 1.4, .8, 1.2, 0x1d9a55).box(0, .3, .16, 1.1, .08, .34, 0x59626a).box(0, 2.5, -1.75, 1.98, .1, 3.6, 0x1d9a55);
  for (const s of [-1, 1]) tube(b, s * .54, .4, .1, s * .54, 2.05, .1, .025, 0xc9ced2); wheels(b, [-.75], .36, .84); b.geo(new THREE.CylinderGeometry(.34, .34, .22, 12), 0, .34, -4.4, 0x1d1f24, { rz: Math.PI / 2 }); T.S = { len: 4.7, w: 1.9, y0: 0, y1: 2.6, stand: true, geo: b.build() };
  // auto rickshaw, coming the other way
  b = shade(new Builder(), 3.2); b.box(0, .42, -1.9, 1.7, 1.85, 2.4, 0x17945a, { px: 'autoSide', nx: 'autoSide', pz: ['white', 0x17945a], py: ['white', 0xf7c52b] }).box(0, .52, -.55, 1.45, 1.72, .5, 0x17945a, { pz: 'autoFront', px: ['white', 0x17945a], nx: ['white', 0x17945a], py: ['white', 0xf7c52b] }).box(0, 2.24, -1.7, 1.76, .16, 2.7, 0xf7c52b);
  b.geo(new THREE.CylinderGeometry(.33, .33, .2, 14), 0, .33, -.32, 0x1d1f24, { rz: Math.PI / 2 }).geo(new THREE.CylinderGeometry(.15, .15, .22, 10), 0, .33, -.32, 0xc9ced2, { rz: Math.PI / 2 }).box(0, .6, -.2, .34, .12, .5, 0xf7c52b).ball(0, 1.03, -.28, .15, 0xfff6d0, [1, 1, .5], 2); for (const s of [-1, 1]) { tube(b, s * .74, 1.75, -.3, s * .92, 1.7, -.15, .02, 0x1d1f24); b.box(s * .94, 1.56, -.14, .13, .22, .05, 0x1d1f24); }
  wheels(b, [-2.6], .34, .74); T.A = { len: 3.2, w: 1.7, y0: 0, y1: 2.4, stand: true, move: 8, geo: b.build() };
  // motorbikes: way = 1 faces the camera, -1 faces away
  const bike = (b, x, z, col, way, rider) => { const Z = v => z - .95 + v * way, at = (yy, v, r2, c2, w2) => b.geo(new THREE.CylinderGeometry(r2, r2, w2, 16), x, yy, Z(v), c2, { rz: Math.PI / 2 });
    for (const v of [.72, -.66]) { at(.33, v, .33, 0x17191d, .13); at(.33, v, .22, 0x9aa3aa, .14); at(.33, v, .07, 0x33373d, .2); }
    b.ball(x, .84, Z(.14), .23, col, [.78, .72, 1.35], 2).ball(x, .8, Z(-.4), .2, 0x1b1c20, [.85, .42, 2.1], 2).ball(x, .82, Z(-.72), .15, col, [.7, .6, 1.5], 1).ball(x, .47, Z(.02), .21, 0x7b838a, [.8, .95, 1.2], 1).ball(x, .92, Z(.6), .15, col, [1.05, 1.1, .7], 2).ball(x, .92, Z(.69), .105, 0xfff6d0, [1, 1, .5], 2).ball(x, .8, Z(-.93), .07, 0xff2d22, [1.4, .7, .5], 1);
    for (const s of [-1, 1]) { tube(b, x + s * .1, .33, Z(.72), x + s * .09, .98, Z(.5), .028, 0xc9ced2); tube(b, x + s * .06, 1.02, Z(.48), x + s * .37, 1.07, Z(.36), .022, 0x1b1c20); tube(b, x + s * .3, 1.07, Z(.4), x + s * .36, 1.24, Z(.42), .012, 0x1b1c20); b.ball(x + s * .37, 1.27, Z(.42), .065, 0x1b1c20, [1, .7, .4], 1); } tube(b, x + .16, .3, Z(-.1), x + .17, .42, Z(-.85), .05, 0xb9c1c6); b.box(x, .56, Z(.72) - .1, .16, .05, .5, col);
    if (!rider) return b; const J = 0x2d5f9a, P = 0x2b2f3a; b.ball(x, 1.3, Z(-.2), .25, J, [1, 1.35, .75], 2).ball(x, 1.78, Z(-.12), .185, 0xd8322f, [1, 1.05, 1.08], 2).ball(x, 1.76, Z(.02), .13, 0x11161c, [1.05, .6, .7], 2); for (const s of [-1, 1]) { tube(b, x + s * .23, 1.48, Z(-.16), x + s * .37, 1.2, Z(.1), .066, J); tube(b, x + s * .37, 1.2, Z(.1), x + s * .35, 1.08, Z(.36), .055, J); tube(b, x + s * .1, .95, Z(-.3), x + s * .25, .82, Z(.16), .095, P); tube(b, x + s * .25, .82, Z(.16), x + s * .2, .4, Z(-.02), .07, P); b.ball(x + s * .21, .34, Z(.06), .09, 0x15171b, [.8, .7, 1.6], 1); } return b; };
  b = shade(new Builder(), 1.9, 1); bike(b, 0, 0, 0xd8322f, 1, true); T.B = { len: 1.9, w: .9, y0: 0, y1: 1.85, move: 12, geo: b.build() };
  b = shade(new Builder(), 1.9, 2.1); bike(b, -.55, 0, 0x1d5fa8, -1); bike(b, .5, -.12, 0x1b1c20, -1); T.b = { len: 1.9, w: 1.9, y0: 0, y1: 1.15, geo: b.build() };
  b = shade(new Builder(), 4, 2.2); b.box(0, .3, -2, 1.8, .62, 4, 0xffffff, { pz: 'taxiBack' }).box(0, .92, -2.1, 1.55, .55, 2.2, 0xffffff, { pz: 'glass', px: 'glass', nx: 'glass' }).box(0, 1.47, -2.1, .55, .17, .25, 0xffd23f); wheels(b, [-.75, -3.2], .33, .8); T.c = { len: 4, w: 1.8, y0: 0, y1: 1.5, stand: true, geo: b.build() };
  b = shade(new Builder(), .5); b.box(0, .62, -.2, 2.2, .36, .1, 0xffffff, { pz: 'hazard' }).box(0, .2, -.2, 2.2, .24, .1, 0xffffff, { pz: 'hazard' }); for (const s of [-1, 1]) b.box(s * .85, 0, -.2, .12, 1.05, .16, 0xf0bf3a).box(s * .85, 0, -.2, .2, .1, .7, 0x4a4f57).ball(s * .85, 1.12, -.2, .1, 0xff8a1e); T.j = { len: .4, w: 2.2, y0: 0, y1: .95, geo: b.build() };
  b = shade(new Builder(), .4); for (const s of [-1, 1]) b.cyl(s * 1.12, 0, -.2, .07, .09, 2.75, 0xc99a4b, {}, 6).cyl(s * 1.12, 0, -.2, .25, .3, .25, 0x8d8579, {}, 7); b.box(0, 1.25, -.2, 2.2, 1.0, .08, 0xd8382f, { pz: 'banner' }).box(0, 2.3, -.2, 2.5, .1, .1, 0xc99a4b);
  for (let i = 0; i < 9; i++) b.ball(-1 + i * .25, 1.24 - (i % 2) * .05, -.13, .09, i % 2 ? 0xffd23f : 0xff8a1e, [1, 1, 1], 0); T.r = { len: .4, w: 2.2, y0: 1.2, y1: 2.6, geo: b.build() };
  const rl = 5.5; b = new Builder(); b.box(0, 2.9 / 2 - .08, -rl / 2, 1.9, .14, Math.hypot(rl, 2.9), 0xc48a4c, {}, { rx: Math.atan2(2.9, rl) }); for (let i = 1; i < 7; i++) b.box(0, 2.9 * i / 7 + .02, -rl * i / 7, 1.9, .08, .12, 0x8f5a2c); for (const s of [-1, 1]) b.box(s * .8, 0, -rl + .5, .12, 2.5, .12, 0x6b4028); T.ramp = { len: rl, w: 1.9, y0: 0, y1: 2.9, stand: true, ramp: true, geo: b.build() };
  return T;
}

// ---------- Nepali power-ups and props. All centred on the origin ----------
export function makeProps() {
  const up = f => { const b = new Builder(); f(b); return b.build().translate(0, -10, 0); }, Y = 10, O = {}; // built high up so the ground shade does not darken them
  O.momo = up(b => { b.cyl(0, Y - .3, 0, .62, .42, .1, 0xf2f5f7, {}, 20); for (let i = 0; i < 7; i++) { const a = i * 1.047, q = i === 6 ? 0 : .33, x = Math.cos(a) * q, z = Math.sin(a) * q; b.ball(x, Y - .08 + (i === 6 ? .12 : 0), z, .19, 0xfff3dc, [1, .8, 1], 2); for (let k = 0; k < 6; k++) b.box(x + Math.cos(k * 1.047) * .06, Y + .02 + (i === 6 ? .12 : 0), z + Math.sin(k * 1.047) * .06, .03, .08, .09, 0xe9cfa4, {}, { ry: -k * 1.047 + 1.57 }); } b.ball(.42, Y - .1, .3, .13, 0xd8321f, [1, .6, 1], 1); });
  O.chiya = up(b => { b.cyl(0, Y - .42, 0, .3, .22, .7, 0xc9793a, {}, 14).cyl(0, Y + .24, 0, .31, .305, .08, 0xf0c48e, {}, 14).cyl(0, Y - .46, 0, .25, .25, .07, 0xe7f3f5, {}, 14); for (let i = 0; i < 7; i++) b.box(Math.cos(i * .9) * .28, Y - .4, Math.sin(i * .9) * .28, .03, .55, .03, 0xe7a566); for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) b.ball(-.1 + k * .2 + Math.sin(i * 1.4) * .06, Y + .42 + i * .1, 0, .065 - i * .01, 0xffffff, [1, 1, 1], 1); });
  O.kite = up(b => { const g = new THREE.PlaneGeometry(.95, .95); b.geo(g, 0, Y + .05, 0, 0xe8323c, { rz: Math.PI / 4 }).geo(g, 0, Y + .05, -.01, 0xe8323c, { rz: Math.PI / 4, ry: Math.PI }); const h = new THREE.PlaneGeometry(.5, .5); for (const q of [.012, -.022]) b.geo(h, 0, Y + .05, q, 0xffd23f, { rz: Math.PI / 4, ry: q < 0 ? Math.PI : 0 }); b.box(0, Y - .62, 0, .025, 1.34, .025, 0x6b4028); for (let i = 0; i < 4; i++) b.box(Math.sin(i) * .08, Y - .85 - i * .13, 0, .16, .09, .02, [0x2f6fd0, 0xffffff, 0x2a9d5a, 0xffd23f][i], {}, { rz: i }); });
  O.topi = up(b => { b.geo(new THREE.CylinderGeometry(.24, .33, .3, 20, 1, true), 0, Y, 0, 0xffffff, { region: 'dhaka', s: [1, 1, 1.15] }).geo(new THREE.CylinderGeometry(.33, .33, .1, 20, 1, true), 0, Y - .16, 0, 0xffffff, { region: 'dhaka', s: [1.02, 1, 1.17] }).geo(new THREE.CylinderGeometry(.24, .24, .03, 20), 0, Y + .15, 0, 0x7d1620, { s: [1, 1, 1.15] }); });
  O.selroti = up(b => { b.geo(new THREE.TorusGeometry(.38, .12, 10, 24), 0, Y, 0, 0xc9762c); for (let i = 0; i < 26; i++) b.ball(Math.cos(i * .242) * (.38 + Math.sin(i * 5) * .08), Y + Math.sin(i * .242) * (.38 + Math.sin(i * 5) * .08), i % 2 ? .1 : -.1, .035, i % 3 ? 0xe39a4a : 0xa9591c, [1, 1, 1], 0); });
  // Hawai chappal: white footbed on a blue sole, blue Y-strap. Toe points to +z, .35 long
  const chappal = (thick, arch) => up(b => { const sh = (k, dx = 0) => { const q = new THREE.Shape(), P = [[-.012, -.17], [.03, -.166], [.05, -.13], [.047, -.05], [.052, .03], [.071, .1], [.062, .152], [.024, .178], [-.02, .17], [-.052, .125], [-.06, .07], [-.045, 0], [-.041, -.06], [-.049, -.13], [-.034, -.165]].map(([x, y]) => new THREE.Vector2(x * k + dx, y * k)); q.setFromPoints(new THREE.CatmullRomCurve3(P.map(v => new THREE.Vector3(v.x, v.y, 0)), true).getPoints(48).map(v => new THREE.Vector2(v.x, v.y))); return q; };
    const slab = (k, y, h, col, bev) => { const g = new THREE.ExtrudeGeometry(sh(k), { depth: h * thick, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 1 }); g.attributes.uv.array.fill(.5); return b.geo(g, 0, Y + y * thick, 0, col, { rx: Math.PI / 2, s: [1, 1, 1] }); }; // the shape is drawn flat, then laid down
    slab(.97, 0, .012, 0x1c5fc4, .004); slab(.97, .017, .009, 0x2f7be0, .003); slab(.95, .031, .007, 0xf4f3ec, .003);
    for (let i = 0; i < 9; i++) for (let j = -2; j <= 2; j++) b.box(j * .016, Y + .031 * thick + .0025, -.13 + i * .033, .007, .0015, .014, 0xd8d6cb); // tread marks on the footbed
    const strap = pts => b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1] * (p[1] > .04 ? arch : thick), p[2]))), 18, .0085, 7), 0, Y, 0, 0x1c5fc4, { s: [1, 1, 1] }); strap([[.006, .03, .112], [.012, .062, .1], [.036, .07, .045], [.052, .05, -.012], [.05, .028, -.035]]); strap([[.006, .03, .112], [.002, .062, .1], [-.024, .07, .045], [-.045, .05, -.012], [-.044, .028, -.035]]); b.ball(.006, Y + .034 * thick, .113, .011, 0x1c5fc4, [1, .5, 1], 1); }); O.slipper = chappal(1, 1); O.worn = chappal(.6, 1.25);
  return O;
}
// The lilac five-rupee note, drawn by hand after the real one: Everest and a temple in front, a yak behind.
export function makeNote() {
  const cv = document.createElement('canvas'), W = 1024, H = 598; cv.width = W; cv.height = H * 2; const c = cv.getContext('2d'), np = '"Noto Sans Devanagari","Kohinoor Devanagari",sans-serif', r = rng(5);
  const poly = (col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }, text = (t, x, y, px, col, al = 'center', f = np) => { c.font = `800 ${px}px ${f}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); }, INK = '#5b2a5e', serif = 'Georgia,serif';
  const paper = () => { const g = c.createLinearGradient(0, 0, W, 0); for (const [k, q] of [[0, '#d9b4d6'], [.28, '#eed3dc'], [.55, '#e3d7b8'], [.78, '#efdce2'], [1, '#cfa6d0']]) g.addColorStop(k, q); c.fillStyle = '#f7eef0'; c.fillRect(0, 0, W, H); c.fillStyle = g; c.fillRect(22, 22, W - 44, H - 44);
    c.save(); c.beginPath(); c.rect(22, 22, W - 44, H - 44); c.clip(); c.lineWidth = 1.3; for (const [X, Y, R, n, col] of [[230, 300, 215, 15, 'rgba(136,64,132,.3)'], [560, 300, 270, 18, 'rgba(92,120,72,.26)'], [880, 300, 170, 12, 'rgba(136,64,132,.26)']]) for (let k = 0; k < 13; k++) { c.strokeStyle = col; c.beginPath(); for (let a = 0; a <= 6.3; a += .03) { const q = R * (.35 + k * .055) * (1 + .13 * Math.sin(a * n + k * .55)); c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q * .86); } c.stroke(); } // fine engraved rosettes
    c.restore(); for (const y of [22, H - 52]) { c.fillStyle = '#8d5a92'; c.fillRect(22, y, W - 44, 30); for (let x = 30; x < W - 30; x += 22) poly(x % 44 ? '#f0dcea' : '#d8b9d6', x + 9, y + 4, x + 18, y + 15, x + 9, y + 26, x, y + 15); } c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(22, 22, W - 44, H - 44); };
  const mount = (x0, x1, y0, pk, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, y0); for (const [x, y] of pk) c.lineTo(x, y); c.lineTo(x1, y0); c.fill(); }, etch = (x0, x1, y0, y1, n, col) => { c.strokeStyle = col; c.lineWidth = 1.5; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = 10 + r() * 26; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * .55, y + l); c.stroke(); } };
  paper(); // front
  mount(420, 960, 420, [[500, 330], [560, 300], [640, 210], [690, 150], [740, 118], [790, 176], [830, 214], [880, 262], [920, 330]], '#8a78a8'); poly('#fbf7fb', 640, 210, 690, 150, 740, 118, 790, 176, 830, 214, 800, 232, 770, 204, 748, 250, 720, 212, 690, 262, 668, 222); poly('#6d5b8c', 740, 118, 790, 176, 880, 262, 900, 420, 800, 420, 770, 300, 752, 210); poly('#efe6f2', 752, 160, 790, 200, 812, 250, 780, 236); etch(520, 860, 250, 400, 120, 'rgba(60,34,84,.4)'); mount(420, 960, 440, [[480, 398], [580, 408], [700, 386], [820, 402], [930, 390]], '#7c8a5a');
  const T = 420; for (let k = 0; k < 3; k++) { const w = 150 - k * 40, y = 372 - k * 58; poly('#7b3f2e', T - w, y, T - w * .42, y - 44, T + w * .42, y - 44, T + w, y); poly('#a8634a', T - w * .94, y - 5, T - w * .42, y - 38, T, y - 38, T, y - 5); c.fillStyle = '#c99a6a'; c.fillRect(T - w * .5, y, w, 26); c.fillStyle = INK; for (let x = -3; x <= 3; x++) c.fillRect(T + x * w * .14 - 2, y, 4, 26); } c.fillStyle = '#d9b14a'; c.fillRect(T - 5, 186, 10, 30); c.fillStyle = '#b89a86'; c.fillRect(T - 120, 398, 240, 20); c.fillRect(T - 150, 418, 300, 22); etch(300, 540, 320, 430, 40, 'rgba(60,34,40,.35)');
  c.fillStyle = 'rgba(250,244,248,.82)'; c.beginPath(); c.ellipse(158, 300, 104, 134, 0, 0, 7); c.fill(); for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? 'rgba(206,92,128,.5)' : 'rgba(224,122,150,.5)'; c.beginPath(); c.ellipse(158 + Math.cos(k * 1.047) * 38, 300 + Math.sin(k * 1.047) * 38, 34, 24, k * 1.047, 0, 7); c.fill(); } c.fillStyle = 'rgba(150,50,90,.6)'; c.beginPath(); c.arc(158, 300, 12, 0, 7); c.fill(); // rhododendron watermark
  text('नेपाल राष्ट्र बैंक', W / 2, 92, 58, INK); text('रुपैयाँ पाँच', 560, 484, 50, INK); text('५', 88, 112, 92, '#7a2f6e'); text('५', 930, 474, 118, '#7a2f6e'); text('५', 938, 112, 70, '#7a2f6e'); text('०३४५६७', 800, 92, 26, '#a3202c', 'left'); text('०३४५६७', 84, 492, 28, '#a3202c', 'left'); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(300, 480); c.bezierCurveTo(320, 440, 330, 520, 350, 474); c.bezierCurveTo(362, 452, 372, 500, 404, 470); c.stroke();
  c.save(); c.translate(0, H); paper(); // back
  mount(120, 900, 420, [[210, 300], [300, 214], [350, 250], [440, 150], [520, 238], [600, 190], [700, 290], [800, 330]], '#a08cba'); poly('#fbf7fb', 390, 206, 440, 150, 490, 206, 462, 226, 440, 200, 416, 232); poly('#fbf7fb', 268, 246, 300, 214, 330, 236, 300, 256); poly('#fbf7fb', 566, 212, 600, 190, 640, 230, 604, 236); etch(220, 720, 240, 390, 110, 'rgba(60,34,84,.35)'); mount(60, 960, 462, [[120, 400], [300, 414], [520, 396], [760, 410], [920, 396]], '#7f8f58'); etch(100, 900, 412, 450, 70, 'rgba(50,70,30,.45)');
  c.fillStyle = '#3a2620'; c.beginPath(); c.moveTo(352, 316); c.bezierCurveTo(372, 246, 442, 236, 482, 262); c.bezierCurveTo(540, 250, 610, 262, 636, 306); c.bezierCurveTo(664, 330, 660, 390, 648, 410); c.lineTo(384, 414); c.bezierCurveTo(360, 396, 344, 356, 352, 316); c.fill(); c.beginPath(); c.ellipse(334, 322, 50, 40, .5, 0, 7); c.fill(); c.beginPath(); c.ellipse(306, 352, 24, 20, .4, 0, 7); c.fill(); for (const x of [392, 432, 574, 620]) c.fillRect(x, 400, 24, 48); for (let x = 372; x < 650; x += 9) { c.strokeStyle = x % 2 ? '#22130f' : '#6a4a3c'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, 330 + r() * 30); c.lineTo(x - 5, 418 + r() * 16); c.stroke(); } c.beginPath(); c.moveTo(640, 300); c.bezierCurveTo(690, 320, 686, 390, 672, 424); c.lineWidth = 17; c.strokeStyle = '#3a2620'; c.stroke(); c.strokeStyle = '#d9cbb0'; c.lineWidth = 11; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(338 + s * 20, 288); c.bezierCurveTo(338 + s * 64, 280, 338 + s * 62, 236, 338 + s * 38, 222); c.stroke(); }
  text('NEPAL RASTRA BANK', W / 2, 92, 46, INK, 'center', serif); text('RUPEES FIVE', W / 2, 504, 42, INK, 'center', serif); text('5', 92, 116, 92, '#7a2f6e', 'center', serif); text('5', 922, 470, 130, '#7a2f6e', 'center', serif); text('5', 930, 116, 70, '#7a2f6e', 'center', serif); text('५', 92, 474, 82, '#7a2f6e'); c.restore();
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const a = new THREE.PlaneGeometry(1.08, .63, 8, 1), P = a.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 5) * .045); a.computeVertexNormals(); const b = a.clone().rotateY(Math.PI); for (const [g, o] of [[a, .5], [b, 0]]) for (let i = 0, u = g.attributes.uv; i < u.count; i++) u.setY(i, u.getY(i) / 2 + o); const g2 = new THREE.BufferGeometry(); 
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g2.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], n)); g2.setIndex([...a.index.array, ...Array.from(b.index.array, v => v + P.count)]);
  return [g2, new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .22 })];
}

// ---------- sky and Himalaya, painted to fit the screen ----------
export function paintSky(w, h, horizon) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), r = rng(5), H = h * horizon;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3f9fe0'); g.addColorStop(.6, '#8fd0ee'); g.addColorStop(1, '#ffe6bd'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const u = Math.min(h, w * 1.5);
  x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 7; i++) { const cx = r() * w, cy = H * (.12 + r() * .5), s = u * (.02 + r() * .02); for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + (k - 2) * s, cy - Math.sin(k / 4 * 3.14) * s * .6, s * 1.1, s * .7, 0, 0, 7); x.fill(); } }
  const ridge = (base, amp, step, col, snow) => { const p = []; for (let i = -1; i * step < w + step * 2; i++) p.push([i * step, base - (i % 2 ? amp * (.6 + r() * .4) : amp * r() * .3)]);
    x.fillStyle = col; x.beginPath(); x.moveTo(-step, h); p.forEach(q => x.lineTo(...q)); x.lineTo(w + step, h); x.fill();
    if (snow) for (let i = 1; i < p.length - 1; i++) if (p[i][1] < p[i - 1][1]) { const [a, b, d] = [p[i - 1], p[i], p[i + 1]], m = (q, t) => [b[0] + (q[0] - b[0]) * t, b[1] + (q[1] - b[1]) * t]; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(...b); x.lineTo(...m(a, .5)); x.lineTo(b[0] - step * .2, b[1] + amp * .32); x.lineTo(b[0], b[1] + amp * .5); x.lineTo(b[0] + step * .2, b[1] + amp * .32); x.lineTo(...m(d, .5)); x.fill(); x.fillStyle = 'rgba(120,160,205,.4)'; x.beginPath(); x.moveTo(...b); x.lineTo(...m(d, .5)); x.lineTo(b[0] + step * .2, b[1] + amp * .32); x.fill(); } };
  ridge(H, u * .17, u * .13, '#8fb4d6', true); ridge(H + u * .02, u * .09, u * .11, '#7fae9a'); ridge(H + u * .05, u * .07, u * .08, '#6da070');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
