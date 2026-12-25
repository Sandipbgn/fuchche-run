// AUTHORING TOOL, not shipped to players. Run tools/bake.mjs to regenerate assets/.
// Heads come from character/heads (made in Blender, handed over by bake.mjs as globalThis.HEADS); hair and clothes are sculpted here. Faces +z.
import * as THREE from 'three';
import { makeRig } from '../hero.js';
const { sin, cos, abs, max, min, hypot, PI, sqrt, exp } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const curve = pts => x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]]; return mix(a[1], b[1], sstep(a[0], b[0], x)); } return pts.at(-1)[1]; };

// ---------- shapes ----------
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const ell = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), q = hypot(x / a / a, y / b / b, z / c / c); return q < 1e-9 ? -min(a, b, c) : k * (k - 1) / q; };
const cap = (p, a, b, ra, rb) => { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, px = p[0] - a.x, py = p[1] - a.y, pz = p[2] - a.z, t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t); };
function net(f, lo, hi, h) { // surface nets
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, F = new Float32Array(nx * ny * nz), I = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => (k * ny + j) * nx + i, P = [], N = [], X = [];
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[q++] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, sx = 0, sy = 0, sz = 0, n = 0; const v = []; for (let c = 0; c < 8; c++) { v[c] = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (!m || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const e = a | b; if ((v[a] < 0) === (v[e] < 0)) continue; const t = v[a] / (v[a] - v[e]); sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); n++; }
    const x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h, e = h * .6, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = hypot(gx, gy, gz) || 1;
    I[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx / l, gy / l, gz / l); }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? X.push(a, c, b, a, d, c) : X.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(I[at(i, j - 1, k - 1)], I[at(i, j, k - 1)], I[at(i, j, k)], I[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(I[at(i - 1, j, k - 1)], I[at(i - 1, j, k)], I[at(i, j, k)], I[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(I[at(i - 1, j - 1, k)], I[at(i, j - 1, k)], I[at(i, j, k)], I[at(i - 1, j, k)], !s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(X); return g;
}
function workshop() {
  const rig = makeRig(), { A, bones, body, chest, head } = rig, id = b => bones.indexOf(b), wp = (b, y = 0, x = 0, z = 0) => b.localToWorld(new THREE.Vector3(x, y, z));
  const J = {}; for (const k of 'LR') { const q = A[k]; J[k] = { sh: wp(q.a0), el: wp(q.a1), wr: wp(q.a1, -.185), hand: wp(q.a1, -.215), hip: wp(q.l0), kn: wp(q.l1), an: wp(q.f, .03) }; }
  const parts = []; // { geo, color } or { geo, tex, name }
  const rigid = (geo, b, look) => { const n = geo.attributes.position.count, si = new Array(n * 4).fill(0), sw = new Array(n * 4).fill(0); for (let i = 0; i < n; i++) { si[i * 4] = id(b); sw[i * 4] = 1; } geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); parts.push({ geo, ...look }); };
  // mesh a set of bone-tagged shapes; skin weights come from the same distances
  const dress = (prims, blend, lo, hi, h, look, tweak, uvf) => {
    look = typeof look === 'number' ? { color: look } : look;
    const f = (x, y, z) => { const p = [x, y, z]; let d = 9; for (const [, fn] of prims) d = smin(d, fn(p), blend); return tweak ? tweak(d, p) : d; };
    if (h > .006 && !look.name) h *= 1.2; // plain parts can be coarser
    const g = net(f, lo, hi, h), P = g.attributes.position, si = [], sw = [], uv = [], N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const p = [P.getX(i), P.getY(i), P.getZ(i)], ws = {}; for (const [b, fn] of prims) ws[id(b)] = max(ws[id(b)] || 0, exp(-fn(p) / .022)); const e = Object.entries(ws).sort((a, b) => b[1] - a[1]).slice(0, 4); while (e.length < 4) e.push([0, 0]); const t = e.reduce((a, q) => a + q[1], 0) || 1; e.forEach(q => { si.push(+q[0]); sw.push(q[1] / t); });
      uv.push(...(uvf ? uvf(p) : [clamp((p[0] + .3) / .6, .01, .99) / 2 + (N.getZ(i) < 0 ? .5 : 0), (p[1] - .6) / .6])); }
    const jump = { daura: .5, sari: 1 }[look.name]; // cut the mesh where the picture wraps round, so nothing smears across the seam
    if (jump) { const I = Array.from(g.index.array), pa = Array.from(P.array), na = Array.from(N.array), made = {}; for (let i = 0; i < I.length; i += 3) { const u = [0, 1, 2].map(k => uv[I[i + k] * 2]), hiN = u.filter(v => v >= .5).length; if (max(...u) - min(...u) < (jump === 1 ? .5 : .02) || !hiN || hiN === 3) continue; const up = jump === 1 || hiN > 1; for (let k = 0; k < 3; k++) if (up ? u[k] < .5 : u[k] >= .5) { const v = I[i + k], key = v + (up ? 'u' : 'd'); if (!(key in made)) { made[key] = pa.length / 3; for (let q = 0; q < 3; q++) { pa.push(pa[v * 3 + q]); na.push(na[v * 3 + q]); } for (let q = 0; q < 4; q++) { si.push(si[v * 4 + q]); sw.push(sw[v * 4 + q]); } uv.push(uv[v * 2] + (up ? jump : -jump), uv[v * 2 + 1]); } I[i + k] = made[key]; } } g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(na, 3)); }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); parts.push({ geo: g, ...look }); };
  // real hands: the wrist, fingers and thumb of the human model, bent a little and hung from the forearm
  const hand = (k, h, size, grip) => { const m = h.D.hand, V = a => new THREE.Vector3(...a), W = V(m.j.wrist), Y = V(m.j.mid).sub(W), L = Y.length(); Y.normalize(); const Z = V(m.j.index).sub(V(m.j.pinky)); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); const X = Y.clone().cross(Z), s = k === 'L' ? 1 : -1, pos = [], q = new THREE.Vector3(), a1 = A[k].a1;
    for (let i = 0; i < m.p.length; i += 3) { q.fromArray(m.p, i).sub(W).divideScalar(L); let y = q.dot(Y), x = q.dot(X), z = q.dot(Z); const B = grip ? .7 : 1.5, t = max(0, y - .42), a = t * B * (grip ? sstep(.75, .3, sstep(.3, .5, z) * sstep(.05, .3, y)) : 1), thumb = sstep(.3, .5, z) * sstep(.05, .3, y); if (t > 0 && a > 0) { const c = cos(a), n = sin(a); y = .42 + n / B - x * n; x = -(1 - c) / B + x * c; } z -= thumb * .12; if (grip) { if (thumb) { x -= thumb * .5; z -= thumb * .3; } const e = 1.35, c = cos(e), n = sin(e), X2 = x * c - z * n * -1; z = z * c - x * n * -1; x = X2; } const w = wp(a1, -.19 - y * size, s * x * size * 1, z * size); pos.push(w.x, w.y, w.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g.setIndex(m.i); const n3 = [0, 1, 2].map(i => m.i[i]); g.computeVertexNormals();
    { const c = new THREE.Vector3(), P = g.attributes.position, N = g.attributes.normal; let out = 0; for (let i = 0; i < P.count; i++) c.add(q.fromBufferAttribute(P, i)); c.divideScalar(P.count); for (let i = 0; i < P.count; i++) out += q.fromBufferAttribute(P, i).sub(c).normalize().dot(new THREE.Vector3().fromBufferAttribute(N, i)); if (out < 0) { flip(g); g.computeVertexNormals(); } } rigid(g, a1, { tex: h.tex, name: h.who + 'skin' }); };
  const mitt = (k, col) => { const s = k === 'L' ? 1 : -1, a1 = A[k].a1, at = (x, y, z) => wp(a1, y, x, z), pr = [[a1, p => cap(p, at(0, -.2, 0), at(0, -.24, .002), .025, .029)]].map(([b, fn]) => [b, fn]);
    const P0 = at(0, -.2, 0), P1 = at(0, -.24, .002); pr[0] = [a1, p => cap(p, P0, P1, .025, .029)];
    for (let i = 0; i < 4; i++) { const z = .025 - i * .0165, c = abs(i - 1.3) * .004, a = at(0, -.25, z), b = at(s * -.008, -.287 + c, z), d = at(s * -.028, -.299 + c, z); pr.push([a1, p => cap(p, a, b, .0108, .0098)], [a1, p => cap(p, b, d, .0098, .0088)]); }
    const a = at(s * -.008, -.222, .022), b = at(s * -.022, -.262, .04); pr.push([a1, p => cap(p, a, b, .0115, .0095)]); const h = J[k].hand; dress(pr, .008, [h.x - .11, h.y - .13, -.07], [h.x + .11, h.y + .06, .07], .0062, col); };
  return { rig, A, body, chest, head, J, wp, parts, dress, rigid, hand };
}


// ---------- heads ----------
const canvas = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d', { willReadFrequently: true }), w, h); return cv; };
function makeHead(rigid, bone, who, H, at, skinColor) {
  const D = globalThis.HEADS[who], put = p => [p[0] * H + at[0], p[1] * H + at[1], p[2] * H + at[2]];
  const trim = m => { const I = [], q = m.p; for (let i = 0; i < m.i.length; i += 3) { const t = [0, 1, 2].map(k => m.i[i + k]); if (t.some(v => q[v * 3 + 1] < -.24 || (q[v * 3 + 1] < .1 && q[v * 3 + 2] < -.5 && hypot(q[v * 3], q[v * 3 + 2] + .46) > .33) || (q[v * 3 + 1] < -.13 && abs(q[v * 3]) > .3))) continue; I.push(...t); } return { ...m, i: I }; }; // neck only, no shoulders
  const slim = m => { const p = [...m.p];  for (let i = 0; i < p.length; i += 3) { const k = 1 - .42 * sstep(.12, -.12, p[i + 1]) * sstep(-.1, -.4, p[i + 2]); p[i] *= k; p[i + 2] = -.44 + (p[i + 2] + .44) * k; } return { ...m, p }; }; // the neck narrows into the collar
  const geo = m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g.setIndex(m.i); if (m.shut) g.morph = Float32Array.from(m.shut, v => v * H); return g.scale(H, H, H).translate(...at); };
  // keep only the used part of the skin picture, so the file stays small
  const im = D.img, tex = canvas(2048, 2048, (c, w, h) => { const u = D.skin.u, I = D.skin.i; c.fillStyle = skinColor; c.fillRect(0, 0, w, h); c.beginPath(); for (let i = 0; i < I.length; i += 3) { for (let k = 0; k < 3; k++) c[k ? 'lineTo' : 'moveTo'](u[I[i + k] * 2] * w, (1 - u[I[i + k] * 2 + 1]) * h); c.closePath(); } c.save(); c.lineWidth = 14; c.lineJoin = 'round'; c.strokeStyle = c.createPattern(im, 'no-repeat'); c.stroke(); c.clip(); c.drawImage(im, 0, 0, w, h); c.restore(); });
  rigid(geo(slim(trim(D.skin))), bone, { tex, name: who + 'skin' }); rigid(geo(D.eyes), bone, { tex: canvas(256, 256, c => c.drawImage(D.eye2, 0, 0, 256, 256)), name: 'eye' });
  if (D.teeth) rigid(geo({ ...D.teeth, p: D.teeth.p.map((v, i) => i % 3 === 2 ? v - .05 : i % 3 ? v + .045 : v * .8) }), bone, { color: 0xfff1df });
  // strand hair, slightly fuller than the skull; a long plait hangs from the chest so it does not swing through the back
  const hg = geo(D.hair), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const y = (hp.getY(i) - at[1]) / H; if (y > .3) { hp.setX(i, at[0] + (hp.getX(i) - at[0]) * 1.005); hp.setY(i, hp.getY(i) + .002); hp.setZ(i, at[2] - .4 * H + (hp.getZ(i) - at[2] + .4 * H) * 1.005); } }
  rigid(hg, bone, { tex: canvas(1024, 1024, c => c.drawImage(D.hairImg, 0, 0, 1024, 1024)), name: who + 'hair' });
  return { put, H, D, tex, who };
}
const flip = g => { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return g; };
const hash = n => { const v = sin(n * 127.1) * 43758.5; return v - Math.floor(v); }, noise = x => { const i = Math.floor(x), f = x - i; return mix(hash(i), hash(i + 1), f * f * (3 - 2 * f)); };
// creases: soft ridges that wander, strongest where cloth bunches up
const wob = (x, y, z) => sin(x * 13 + 1.7 * sin(y * 9 + z * 7)) + sin(y * 15 + 1.3 * sin(z * 11 - x * 8)) + sin(z * 14 + 1.5 * sin(x * 10 + y * 6));
const crease = (u, p, amp) => { const v = .5 + .5 * sin(u + 1.5 * wob(p[0], p[1], p[2])); return amp * (v * v * v - .3); };
const dhaka = (c, x0, y0, w, h, q = 30) => { c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); c.fillStyle = '#a81c2b'; c.fillRect(x0, y0, w, h); const cols = ['#15110f', '#f6b92f', '#fff4dc', '#1c8a55', '#ee7424']; for (let r = 0; r * q < h + q; r++) for (let i = -1; i * q < w + q; i++) { const X = x0 + i * q + (r % 2) * q / 2, Y = y0 + r * q; for (let k = 0; k < 4; k++) { c.fillStyle = k === 3 ? '#a81c2b' : cols[(r + k * 2 + (r % 3 ? i & 1 : 0)) % 5]; const d = q * (.5 - k * .13); c.beginPath(); c.moveTo(X, Y - d); c.lineTo(X + d, Y); c.lineTo(X, Y + d); c.lineTo(X - d, Y); c.fill(); } } c.restore(); };
const weave = (c, w, h, a) => { for (let i = 0; i < h; i += 4) { c.fillStyle = `rgba(90,60,20,${a})`; c.fillRect(0, i, w, 1); } for (let i = 0; i < w; i += 4) { c.fillStyle = `rgba(255,255,255,${a * 1.4})`; c.fillRect(i, 0, 1, h); } };

// ---------- the boy: an invented Nepali kid in daura suruwal ----------
const SKIN = 0xd9a277, CREAM = 0xf3e6c8;
export function sculptHero() {
  const { A, body, chest, head, J, wp, parts, dress, rigid, hand } = workshop();
  const h = makeHead(rigid, head, 'boy', .315, [0, 1.148, .135], '#c98f66');
  // daura: crossed front, tied at the side, flared below the waist
  const Rt = curve([[.46, .186], [.56, .172], [.68, .15], [.78, .138], [.92, .142], [1.05, .12], [1.1, .078], [1.14, .06]]), ring = p => hypot(p[0] / 1.1, p[2] / .84);
  const top = p => max(ring(p) - Rt(p[1]), .7 - p[1], p[1] - 1.125) * .9, flare = p => max(ring(p) - Rt(p[1]) - .007 * sin(Math.atan2(p[0], p[2]) * 11) * sstep(.74, .5, p[1]), .47 - p[1], p[1] - .8) * .9, sl = [], under = [];
  for (const k of 'LR') { const j = J[k], cr = (q, t) => q; sl.push([A[k].a0, p => cap(p, j.sh, j.el, .056, .045)], [A[k].a1, p => cr(cap(p, j.el, j.wr, .045, .034), hypot(p[0] - j.el.x, p[1] - j.el.y, p[2] - j.el.z))]); under.push([A[k].l0, p => cap(p, j.hip, j.kn, .088, .085)]); }
  const S = 1024, X = x => (x + .3) / .6 * S, Y = y => (1.16 - y) / .72 * S, tex = canvas(S * 2, S, (c, w, H) => { c.fillStyle = '#f3e6c8'; c.fillRect(0, 0, w, H); weave(c, w, H, .05);
    c.lineCap = 'round'; const seam = (pts, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
    const cross = [[X(.045), Y(1.12)], [X(.0), Y(1.06)], [X(-.07), Y(.98)], [X(-.115), Y(.86)], [X(-.13), Y(.7)], [X(-.14), Y(.44)]]; seam(cross.map(([x, y]) => [x + 7, y + 7]), 'rgba(110,75,30,.35)', 10); seam(cross, '#c9a25a', 7); seam([[X(-.05), Y(1.12)], [X(-.01), Y(1.07)]], '#c9a25a', 7);
    // waistcoat, painted on so its edges stay clean
    for (const o of [0, S]) { const V = [[.05, 1.13], [.052, 1.06], [.03, .97], [.012, .88], [.012, .74], [.045, .7]], arm = [[.2, .72], [.2, .9], [.132, .94], [.118, 1.0], [.122, 1.13]], P = (pts, s) => pts.map(([x, y]) => [o + X(o ? -s * x : s * x), Y(y)]), path = (pts, close) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); if (close) c.closePath(); };
      c.save(); c.beginPath(); c.rect(o, 0, S, H); c.clip(); for (const s of [-1, 1]) { const front = o ? [[0, 1.13], [0, .71]] : V; path([...P(front, s), ...P(arm, s)], true); c.save(); c.clip(); dhaka(c, o, 0, S, H, 46); c.restore(); c.strokeStyle = '#d6a848'; c.lineWidth = 11; if (!o) { path(P(V, s)); c.stroke(); } path(P(arm.slice(1), s)); c.stroke(); path(P(o ? [[0, .715], [.2, .725]] : [[.045, .705], [.2, .725]], s)); c.stroke(); }
      if (o) { c.fillStyle = '#1a1412'; c.fillRect(o + X(-.075), Y(.84), S * .25, 26); c.fillStyle = '#d6a848'; c.fillRect(o + X(-.012), Y(.845), 40, 40); c.fillStyle = '#1a1412'; c.fillRect(o + X(-.005), Y(.838), 17, 17); } c.restore(); }
    for (const o of [0, S]) { c.fillStyle = '#c9a25a'; c.fillRect(o, Y(.487), S, 9); c.fillRect(o, Y(.5), S, 3); for (let i = 0; i < 2; i++) seam([[o + S * (.24 + i * .52), Y(.68)], [o + S * (.22 + i * .56), Y(.45)]], 'rgba(120,85,35,.45)', 7); } });
  dress([[chest, top], [body, flare], ...sl, ...under], .035, [-.45, .44, -.2], [.45, 1.16, .2], .0112, { tex, name: 'daura' }, (d, p) => { const ax = abs(p[0]), arm = sstep(.15, .2, ax) * sstep(.74, .8, p[1]); return max(d + crease(p[1] * 95 + ax * 70, p, .0036) * arm + (1 - arm) * (crease(p[1] * 60 + p[0] * 50, p, .003) * sstep(.98, .76, p[1]) * sstep(.62, .74, p[1]) + crease(Math.atan2(p[0], p[2]) * 10, p, .009) * sstep(.72, .55, p[1])), .47 - p[1]); }, p => [clamp((p[0] + .3) / .6, .01, .99) / 2 + (p[2] < 0 ? .5 : 0), 1 - (1.16 - p[1]) / .72]);
  const torso = p => smin(top(p), min(sl[0][1](p), sl[2][1](p)), .035);
  dress([[chest, p => { const q = hypot(p[0], p[2] - .002) - .061; return hypot(q, (p[1] - 1.122 + p[2] * .35) * .5) - .0095; }]], .001, [-.09, 1.08, -.09], [.09, 1.18, .09], .006, CREAM); // stand-up collar
  for (const [x, y] of [[-.022, 1.045], [-.108, .87]]) for (const s of [-1, 1]) { const z = sqrt(max(0, (Rt(y) + .004) ** 2 - (x / 1.1) ** 2)) * .84 + .008; dress([[chest, p => cap(p, { x, y, z }, { x: x + s * .016, y: y - .042, z: z + .002 }, .0055, .004)]], .001, [x - .04, y - .06, z - .02], [x + .04, y + .02, z + .02], .0045, 0xc0392f); }
  for (const k of 'LR') hand(k, h, .13);
  for (const y of [.79, .84, .89]) { const z = sqrt(max(0, (Rt(y) + .012) ** 2 - (.028 / 1.1) ** 2)) * .84 + .004; dress([[chest, p => hypot(p[0] - .032, p[1] - y, p[2] - z) - .008]], .001, [.01, y - .02, z - .02], [.055, y + .02, z + .02], .004, 0xe8b84a); }
  // suruwal: roomy thighs, gathered tight on the calf
  const legs = [[body, p => ell(p[0], p[1] - .7, p[2] + .004, .125, .085, .1)]]; for (const k of 'LR') { const j = J[k]; legs.push([A[k].l0, p => cap(p, j.hip, j.kn, .08, .066)], [A[k].l1, p => cap(p, { x: j.kn.x, y: j.kn.y - .02, z: 0 }, j.an, .066, .034) ]); }
  dress(legs, .03, [-.2, .07, -.15], [.2, .8, .15], .009, 0xefe1bf, (d, p) => d + crease(p[1] * 150 + p[0] * 60, p, .0026) * sstep(.42, .25, p[1]) + crease(Math.atan2(p[2], p[0] - Math.sign(p[0]) * .078) * 4, p, .004) * sstep(.3, .45, p[1]));
  for (const k of 'LR') { const x = J[k].hip.x, F = A[k].f, lo = [x - .09, -.01, -.1], hi = [x + .09, .15, .2], upper = p => smin(ell(p[0] - x, p[1] - .05, p[2] + .012, .046, .05, .064), ell(p[0] - x, p[1] - .035, p[2] - .07, .046, .036, .078), .04), foot = p => ell(p[0] - x, 0, p[2] - .04, .052, 1, .13);
    dress([[F, p => max(upper(p), .02 - p[1])]], .001, lo, hi, .0068, 0x6b3a22); dress([[F, p => max(foot(p), abs(p[1] - .013) - .011) - .002]], .001, lo, hi, .0068, 0x2a1a12); dress([[F, p => max(upper(p) - .004, abs(p[1] - .062 - (p[2] - .03) * .3) - .009, abs(p[2] - .035) - .03)]], .001, lo, hi, .0055, 0x8f5532); }
  return parts;
}

// ---------- Mom: an invented Nepali mum in a red sari, one slipper on, one in the hand ----------
const GOLD = 0xf0b83a, GREEN = 0x137a5c;
const sari = (c, x, y) => { c.fillStyle = '#f3c04a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + cos(i * 1.047) * 9, y + sin(i * 1.047) * 9, 4.6, 0, 7); c.fill(); } c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); };
export function sculptMom() {
  const { A, body, chest, head, J, wp, parts, dress, rigid, hand } = workshop(), mid = 0xc98c60;
  const h = makeHead(rigid, head, 'mom', .305, [0, 1.165, .13], '#b97e56');
  { const P = h.put;
    const E = h.D.ear, ex = (E[0][0] * .45 + E[1][0] * .55), ey = E[0][1] + .05, ez = E[1][2] - .17; for (const s of [-1, 1]) { const q = P([s * ex, ey, ez]); dress([[head, p => min(hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - .009, max(hypot(p[0] - q[0], p[2] - q[2]) - .004 - (q[1] - p[1]) * .42, abs(p[1] - q[1] + .02) - .014))]], .001, [q[0] - .025, q[1] - .05, q[2] - .025], [q[0] + .025, q[1] + .02, q[2] + .025], .005, GOLD); }
    const K = h.D.skull, front = y => { const j = Math.round(Math.acos(clamp((y - K.c[1]) / .55, -1, 1)) / PI * K.nv); let best = 0, bd = 9; for (let n = 0; n <= K.nv; n++) { const r = K.r[n * K.nu], yy = K.c[1] + cos(PI * n / K.nv) * r; if (abs(yy - y) < bd) { bd = abs(yy - y); best = K.c[2] + sin(PI * n / K.nv) * r; } } return best; };
    const t = P([0, .605, front(.605) + .004]); dress([[head, p => ell(p[0] - t[0], p[1] - t[1], p[2] - t[2], .0105, .0125, .005)]], .001, [-.02, t[1] - .02, t[2] - .015], [.02, t[1] + .02, t[2] + .015], .0035, 0xd3121f);
  }
  { const p = h.D.hair.p; let lo = [0, 9, 0], n = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < lo[1]) lo = p.slice(i, i + 3); const q = h.put(lo); for (let i = 0; i < 5; i++) { const a = i * 1.257; dress([[head, v => cap(v, { x: q[0], y: q[1] + .05, z: q[2] }, { x: q[0] + cos(a) * .018, y: q[1] - .05, z: q[2] + sin(a) * .012 - .012 }, .013, .017)]], .001, [q[0] - .045, q[1] - .08, q[2] - .04], [q[0] + .045, q[1] + .07, q[2] + .04], .006, 0xd3121f); } }
  const Rt = curve([[.14, .222], [.3, .205], [.5, .186], [.66, .172], [.8, .136], [.95, .146], [1.05, .122], [1.1, .076], [1.14, .056]]), ring = p => hypot(p[0] / 1.1, p[2] / .86);
  const top = p => max(ring(p) - Rt(p[1]), .76 - p[1], p[1] - 1.11) * .9, pleat = p => .008 * sin(Math.atan2(p[0], p[2]) * 15) * sstep(.74, .5, p[1]), skirt = p => max(ring(p) - Rt(p[1]) + pleat(p), .15 - p[1], p[1] - .84) * .9, arms = [], legs = [];
  for (const k of 'LR') { const j = J[k], m = wp(A[k].a1, -.03); arms.push([A[k].a0, p => cap(p, j.sh, j.el, .06, .052)], [A[k].a1, p => cap(p, j.el, m, .052, .047)]); legs.push([A[k].l0, p => cap(p, j.hip, j.kn, .094, .096)], [A[k].l1, p => cap(p, j.kn, { x: j.kn.x, y: .2, z: j.kn.z }, .096, .1)]); }
  dress([[chest, top], ...arms], .03, [-.42, .74, -.2], [.42, 1.15, .2], .0088, GREEN, (d, p) => d + crease(p[1] * 70 + abs(p[0]) * 40, p, .0055) * max(sstep(.15, .2, abs(p[0])), sstep(.98, .85, p[1]) * .7));
  for (const k of 'LR') { const w = wp(A[k].a1, -.04), n = wp(A[k].a1, -1.04).sub(w); dress([[A[k].a1, p => { const x = p[0] - w.x, y = p[1] - w.y, z = p[2] - w.z, t = x * n.x + y * n.y + z * n.z; return max(hypot(x - t * n.x, y - t * n.y, z) - .053, abs(t) - .012); }]], .001, [w.x - .07, w.y - .07, -.07], [w.x + .07, w.y + .07, .07], .007, GOLD); }
  const S = 1024, skirtTex = canvas(S * 2, S, (c, w, H) => { c.fillStyle = '#c4182f'; c.fillRect(0, 0, w, H); weave(c, w, H, .05); for (let y = 40, n = 0; y < H - 170; y += 74, n++) for (let x = n % 2 * 37; x < w; x += 74) sari(c, x, y); c.fillStyle = '#137a5c'; c.fillRect(0, H - 140, w, 140); c.fillStyle = '#f0b83a'; c.fillRect(0, H - 146, w, 12); c.fillRect(0, H - 22, w, 22); for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, H - 34); c.lineTo(x + 32, H - 122); c.lineTo(x + 64, H - 34); c.fill(); c.fillStyle = '#c4182f'; c.beginPath(); c.arc(x + 32, H - 58, 11, 0, 7); c.fill(); c.fillStyle = '#f0b83a'; } });
  dress([[body, skirt], ...legs], .05, [-.27, .13, -.22], [.27, .86, .22], .0118, { tex: skirtTex, name: 'sari' }, (d, p) => max(d + crease(Math.atan2(p[0], p[2]) * 12, p, .009) * sstep(.78, .5, p[1]), .15 - p[1], p[1] - .835), p => [Math.atan2(p[0], p[2]) / (2 * PI) + .5, (p[1] - .15) / .69]);
  dress([[chest, p => max(ring(p) - Rt(p[1]) - .013 - .003 * sin(p[1] * 170 + p[0] * 9), abs(p[1] - .8 - p[0] * .05) - .042 - .004 * sin(p[0] * 40))]], .001, [-.22, .73, -.18], [.22, .87, .18], .009, GOLD); // patuka
  // pallu: across the chest, over the left shoulder, down the back
  const shell = p => smin(min(max(ring(p) - Rt(p[1]) - (p[2] < 0 ? .012 * sstep(.8, .55, p[1]) : 0), p[1] - 1.11), 9), arms[0][1](p), .03), across = p => mix(p[0] - .09 + .02 * sin(p[1] * 14), (p[0] - .085) * .787 - (p[1] - 1.1) * .617, sstep(-.05, .05, p[2]));
  const palluTex = canvas(512, 1024, (c, w, H) => { c.beginPath(); c.rect(36, 0, w - 72, H - 24); c.clip(); c.fillStyle = '#d32239'; c.fillRect(0, 0, w, H); weave(c, w, H, .05); for (let y = 30, n = 0; y < H; y += 74, n++) for (let x = 142 + n % 2 * 37; x < w - 120; x += 74) sari(c, x, y); for (const x of [36, w - 110]) { c.fillStyle = '#137a5c'; c.fillRect(x, 0, 74, H); c.fillStyle = '#f0b83a'; c.fillRect(x, 0, 12, H); c.fillRect(x + 62, 0, 12, H); for (let y = 0; y < H; y += 40) { c.beginPath(); c.arc(x + 37, y + 20, 9, 0, 7); c.fill(); } } c.fillStyle = '#f0b83a'; c.fillRect(0, H - 74, w, 50); });
  dress([[chest, shell]], .001, [-.22, .42, -.22], [.24, 1.17, .19], .0098, { tex: palluTex, name: 'pallu' }, (d, p) => max(d - .017 - .003 * sin(across(p) * 95), abs(across(p)) - .1, p[2] > 0 ? .8 - p[1] : .44 - p[1], hypot(p[0], p[2]) - .064 < 0 ? .064 - hypot(p[0], p[2]) : -1), p => [clamp(across(p) / .2 + .5, .01, .99), clamp((p[1] - .45) / .72, .01, .99)]);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, x = sin(a) * .083, z = cos(a) * .075 + .006, y = 1.108 - max(0, cos(a)) * .05; dress([[chest, p => hypot(p[0] - x, p[1] - y, p[2] - z) - .0095]], .001, [x - .014, y - .014, z - .014], [x + .014, y + .014, z + .014], .0055, i % 13 === 0 ? GOLD : 0x1fa05a); } // green pote beads
  for (const k of 'LR') { const a = wp(A[k].a1, -.02), b = wp(A[k].a1, -.21); dress([[A[k].a1, p => cap(p, a, b, .036, .025)]], .001, [min(a.x, b.x) - .06, min(a.y, b.y) - .06, -.06], [max(a.x, b.x) + .06, max(a.y, b.y) + .06, .06], .008, mid); hand(k, h, .125, k === 'R'); if (k === 'R') { const q = [[.03, -.2, -.004], [.04, -.232, -.05], [.024, -.262, -.071], [.002, -.292, -.069]].map(([x, y, z]) => wp(A.R.a1, y, x, z)), c = q[2]; dress([[A.R.a1, p => smin(smin(cap(p, q[0], q[1], .0165, .0135), cap(p, q[1], q[2], .0135, .0125), .008), cap(p, q[2], q[3], .0125, .0098), .006)]], .001, [c.x - .1, c.y - .1, c.z - .07], [c.x + .1, c.y + .12, c.z + .11], .0045, 0xd59b70); } // thumb across the slipper
   
    for (const [q, col] of [[-.15, 0xd3121f], [-.163, GOLD], [-.176, 0x12a05a], [-.189, 0xd3121f]]) { const w = wp(A[k].a1, q), n = wp(A[k].a1, q - 1).sub(w); dress([[A[k].a1, p => { const x = p[0] - w.x, y = p[1] - w.y, z = p[2] - w.z, t = x * n.x + y * n.y + z * n.z; return hypot(hypot(x - t * n.x, y - t * n.y, z) - .034, t) - .0056; }]], .001, [w.x - .06, w.y - .06, -.06], [w.x + .06, w.y + .06, .06], .005, col); } }
  for (const k of 'LR') { const j = J[k]; dress([[A[k].l1, p => cap(p, { x: j.kn.x, y: .3, z: 0 }, j.an, .05, .036)]], .001, [j.kn.x - .08, .05, -.08], [j.kn.x + .08, .36, .08], .009, mid);
    { const m = h.D.foot, g = new THREE.BufferGeometry(), x = J[k].hip.x, sgn = k === 'L' ? 1 : -1, pos = []; let lo = 9; for (let i = 1; i < m.p.length; i += 3) lo = min(lo, m.p[i]); const q = .215; for (let i = 0; i < m.p.length; i += 3) pos.push(x + sgn * (m.p[i] - m.ankle[0]) * q, .022 + (m.p[i + 1] - lo) * q, (m.p[i + 2] - m.ankle[2]) * q); // left foot, mirrored for the right
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g.setIndex([...m.i]); if (sgn < 0) flip(g); g.computeVertexNormals(); rigid(g, A[k].f, { tex: h.tex, name: 'momskin' }); } }
  return parts;
}

// Packs parts into one compact file: flat-coloured parts are merged into a single mesh.
function shade(parts) { // how crowded the space just off the surface is = how dark
  const c = .022, key = (x, y, z) => ((x / c + 60) | 0) + ((y / c + 10) | 0) * 200 + ((z / c + 60) | 0) * 40000, grid = new Map(); for (const { geo: g } of parts) { const P = g.attributes.position.array, I = g.index.array; for (let i = 0; i < I.length; i += 3) { const [a, b, d] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; grid.set(key((P[a] + P[b] + P[d]) / 3, (P[a + 1] + P[b + 1] + P[d + 1]) / 3, (P[a + 2] + P[b + 2] + P[d + 2]) / 3), 1); } }
  const dirs = []; for (let i = 0; i < 26; i++) { const y = 1 - (i + .5) / 13, q = sqrt(1 - y * y), a = i * 2.39996; dirs.push([cos(a) * q, y, sin(a) * q]); }
  for (const p of parts) { const g = p.geo, P = g.attributes.position.array, N = g.attributes.normal.array, own = g.attributes.color?.array, base = new THREE.Color(p.tex ? 0xffffff : p.color), out = new Float32Array(P.length), hair = /hair$/.test(p.name || ''); for (let i = 0; i < P.length; i += 3) { let hit = 0, all = 0; for (const [x, y, z] of dirs) { const w = x * N[i] + y * N[i + 1] + z * N[i + 2]; if (w < .15) continue; all += w; for (const r of [.05, .085, .13]) if (grid.has(key(P[i] + N[i] * .02 + x * r, P[i + 1] + N[i + 1] * .02 + y * r, P[i + 2] + N[i + 2] * .02 + z * r))) { hit += w * (r < .06 ? 1 : r < .1 ? .75 : .5); break; } } const o = hair ? 1 : 1 - .72 * hit / (all || 1); for (let k = 0; k < 3; k++) out[i + k] = (own ? own[i + k] : [base.r, base.g, base.b][k]) * (o ** [.85, 1.05, 1.1][k]); } g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3)); } }
export async function bake(parts) {
  shade(parts);
  const chunks = [], meshes = [], images = {}; let at = 0;
  const put = (type, arr, size, norm) => { while (at % 4) { chunks.push(new Uint8Array(1)); at++; } const a = { type, at, len: arr.length, size, norm }; chunks.push(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength)); at += arr.byteLength; return a; };
  const cat = (T, list) => { const o = new T(list.reduce((a, l) => a + l.length, 0)); let i = 0; for (const l of list) { o.set(l, i); i += l.length; } return o; };
  const add = (ps, tex) => { const attrs = {}, G = ps.map(p => p.geo), A = n => G.map(g => g.attributes[n].array), n255 = (a, k) => Float32Array.from(a, v => Math.round(v * k)); let off = 0;
    attrs.position = put('f32', cat(Float32Array, A('position')), 3); attrs.normal = put('i8', cat(Int8Array, A('normal').map(a => n255(a, 127))), 3, true); attrs.skinIndex = put('u8', cat(Uint8Array, A('skinIndex')), 4); attrs.skinWeight = put('u8', cat(Uint8Array, A('skinWeight').map(a => n255(a, 255))), 4, true);
    if (tex) attrs.uv = put('f32', cat(Float32Array, A('uv')), 2); attrs.color = put('u8', cat(Uint8Array, A('color').map(a => Array.from(a, v => clamp(v) * 255))), 3, true);
    if (G.some(g => g.morph)) attrs.shut = put('f32', cat(Float32Array, G.map(g => g.morph || new Float32Array(g.attributes.position.count * 3))), 3); attrs.index = put('u32', cat(Uint32Array, G.map(g => { const x = Uint32Array.from(g.index.array, v => v + off); off += g.attributes.position.count; return x; })), 1); meshes.push({ attrs, tex }); };
  const named = {}; for (const p of parts) if (p.tex) (named[p.name] ||= []).push(p);
  for (const [name, ps] of Object.entries(named)) { const p = ps[0]; add(ps, name); images[name] = await new Promise(r => p.tex.toBlob(r, 'image/webp', .9)); } add(parts.filter(p => !p.tex));
  let js = JSON.stringify({ meshes }); while ((new TextEncoder().encode(js).length) % 4) js += ' '; const head = new TextEncoder().encode(js);
  return { bin: new Blob([new Uint32Array([head.length]), head, ...chunks]), images };
}
