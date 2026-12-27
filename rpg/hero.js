// Loads the pre-built v67 character (rpg/hero.bin) and drives it with its own animation code.
import * as THREE from 'three';
import { createRig } from './hero-anim.js';

export async function loadHero(parent, scale = 3.8) {
  const res = await fetch(new URL('./hero.bin', import.meta.url));
  if (!res.ok) throw new Error('hero.bin ' + res.status);
  const buf = await res.arrayBuffer(), headLen = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLen)));
  let at = 4 + headLen;
  const take = (T, n) => { const a = new T(buf, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; };
  const pos = take(Int16Array, h.verts * 3), nor = take(Int8Array, h.verts * 3), col = take(Uint8Array, h.verts * 3);
  const bi = take(Uint8Array, h.verts * 4), bw = take(Uint8Array, h.verts * 4), idx = take(h.wide ? Uint32Array : Uint16Array, h.indices);

  const geo = new THREE.BufferGeometry(), c = new THREE.Color();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, v => v / h.posScale), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  const lin = new Float32Array(h.verts * 3); // the character's colours are sRGB
  for (let i = 0; i < h.verts; i++) { c.setRGB(col[i * 3] / 255, col[i * 3 + 1] / 255, col[i * 3 + 2] / 255, THREE.SRGBColorSpace); lin.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(lin, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(bi), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));

  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }));
  mesh.castShadow = true; mesh.frustumCulled = false; mesh.scale.setScalar(scale);
  const bones = h.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  parent.add(mesh);

  const rig = createRig(), local = new THREE.Matrix4();
  // a socket that follows the right hand, for weapons
  const hand = new THREE.Group(); hand.matrixAutoUpdate = false; mesh.add(hand);
  const wr = rig.B.wrR;

  return {
    mesh, hand,
    update(dt, action, elapsed) {
      rig.set(action);
      rig.step(dt, elapsed);
      mesh.updateWorldMatrix(true, false);
      for (let i = 0; i < bones.length; i++) { local.fromArray(rig.palette, i * 16); bones[i].matrixWorld.multiplyMatrices(mesh.matrixWorld, local); }
      hand.matrix.fromArray(wr.world).multiply(local.makeTranslation(.01, -.12, .02));
      hand.matrixWorldNeedsUpdate = true;
    }
  };
}
