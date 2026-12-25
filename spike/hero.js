// Loads the pre-sculpted characters (made by tools/sculpt.js) and rebuilds their skeletons.
import * as THREE from 'three';

export function makeRig() {
  const root = new THREE.Group(), bones = [], bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
  const body = bone(root, 0, .74, 0), chest = bone(body, 0, 0, 0), head = bone(chest, 0, .425, .004), A = {};
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R', a0 = bone(chest, s * .15, .318, 0), a1 = bone(a0, 0, -.2, 0), l0 = bone(body, s * .078, -.03, 0), l1 = bone(l0, 0, -.32, 0), f = bone(l1, 0, -.3, 0); a0.rotation.z = s * .85; A[k] = { a0, a1, l0, l1, f }; }
  root.updateMatrixWorld(true);
  return { root, bones, A, skeleton: new THREE.Skeleton(bones), body, chest, head, armL: [A.L.a0, A.L.a1], armR: [A.R.a0, A.R.a1], legL: [A.L.l0, A.L.l1], legR: [A.R.l0, A.R.l1], footL: A.L.f, footR: A.R.f };
}
// warm light edge so characters pop off the background
export function rim(m, skin) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimF = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);\noutgoingLight += diffuseColor.rgb * vec3(1.0,.86,.62) * rimF * ${skin ? '.12' : '.25'};\n${skin ? 'outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.1, .97, .9), rimF * .6 + .25);' : ''}\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'rim' + !!skin; return m; }

const TYPES = { f32: Float32Array, u32: Uint32Array, i8: Int8Array, u8: Uint8Array, u16: Uint16Array };
export async function loadCharacter(name) {
  const res = await fetch(`./assets/${name}.bin`); if (!res.ok) throw new Error(name + ' file missing');
  const buf = await res.arrayBuffer(), n = new Uint32Array(buf, 0, 1)[0], info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, rig = makeRig();
  await Promise.all(info.meshes.map(async m => {
    const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(m.attrs)) { const T = TYPES[a.type], arr = new T(buf, base + a.at, a.len); if (k === 'index') g.setIndex(new THREE.BufferAttribute(arr, 1)); else if (k === 'shut') { g.morphAttributes.position = [new THREE.BufferAttribute(arr, 3)]; g.morphTargetsRelative = true; } else g.setAttribute(k, new THREE.BufferAttribute(arr, a.size, a.norm)); }
    const skin = /skin$/.test(m.tex), hair = /hair$/.test(m.tex), mat = new THREE.MeshStandardMaterial({ roughness: m.tex === 'eye' ? .08 : hair ? .62 : skin ? .55 : .85, envMapIntensity: m.tex === 'eye' ? 2.2 : 1, vertexColors: true, alphaTest: m.tex === 'pallu' ? .5 : hair ? .35 : 0, side: hair ? THREE.DoubleSide : THREE.FrontSide });
    if (m.tex) { const t = await new THREE.TextureLoader().loadAsync(`./assets/${m.tex}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; mat.map = t; if (m.tex !== 'eye' && !hair) { mat.bumpMap = t; mat.bumpScale = skin ? 1.6 : 2.2; } }
    const mesh = new THREE.SkinnedMesh(g, rim(mat, skin)); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = !skin && m.tex !== 'eye'; /* hair and clothes already give the outline */ if (hair) mat.alphaToCoverage = true; if (m.attrs.shut) rig.eyes = mesh; mesh.bind(rig.skeleton, new THREE.Matrix4()); rig.root.add(mesh);
  }));
  return rig;
}

// a small bright "sky and street" for reflections in eyes, skin and hair
export function reflections(renderer) {
  const s = new THREE.Scene(), add = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x8fb4d6); add(30, 30, 0, -6, 0, 0x6d5f52, .8); add(5, 5, -5, 6, 6, 0xfff1d6, 9); add(8, 3, 6, 3, 5, 0xcfe6ff, 2.5); add(8, 6, 0, 3, -9, 0xffdcae, 3); const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02).texture; g.dispose(); return t;
}
