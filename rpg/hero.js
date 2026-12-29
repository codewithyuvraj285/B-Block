// Loads the character parts (rpg/hero-parts.bin) and drives them with the character's own animation code.
import * as THREE from 'three';
import { createRig } from './hero-anim.js';
import { createMotion } from './motion.js';
import { buildWeapon, weaponInfo } from './gear.js';
import { createHem, createCape, HEM_N } from './cloth.js';
import { parseHero, compose, DEFAULT_LOOK } from './hero-core.js';

export async function loadHero(parent, scale = 3.8, buffer = null) {
  if (!buffer) {
    const res = await fetch(new URL('./hero-parts.bin', import.meta.url));
    if (!res.ok) throw new Error('hero-parts.bin ' + res.status);
    buffer = await res.arrayBuffer();
  }
  const data = parseHero(buffer);

  const mesh = new THREE.Group(); mesh.scale.setScalar(scale); parent.add(mesh);
  const bones = data.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .65, side: THREE.DoubleSide });
  const rig = createRig();
  const hem = createHem(), hemUniform = { value: Array.from({ length: HEM_N }, () => new THREE.Vector3()) };
  // skin: apne rang ki halki roshni, taaki chehra andhere me na dikhe
  const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide });
  skinMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .2;'); };
  // jacket / tee: hem physics
  const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, side: THREE.DoubleSide });
  fabric.onBeforeCompile = s => {
    s.uniforms.hemD = hemUniform;
    s.vertexShader = 'attribute vec4 hemW; uniform vec3 hemD[' + HEM_N + '];\n' + s.vertexShader
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n transformed += hemD[int(hemW.x)] * hemW.y + hemD[int(hemW.z)] * hemW.w;');
  };

  /* Cape (physics) */
  const cape = createCape();
  const capeGeo = new THREE.BufferGeometry();
  capeGeo.setAttribute('position', new THREE.BufferAttribute(cape.pos, 3));
  capeGeo.setAttribute('color', new THREE.BufferAttribute(cape.col, 3));
  capeGeo.setIndex(cape.idx);
  const capeMesh = new THREE.Mesh(capeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }));
  capeMesh.castShadow = true; capeMesh.frustumCulled = false; capeMesh.visible = false;

  function geometry(m, skinned) {
    const geo = new THREE.BufferGeometry(), c = new THREE.Color(), lin = new Float32Array(m.col.length);
    for (let i = 0; i < m.col.length; i += 3) { c.setRGB(m.col[i], m.col[i + 1], m.col[i + 2], THREE.SRGBColorSpace); lin.set([c.r, c.g, c.b], i); }
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(m.pos), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(m.nor), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(lin, 3));
    if (skinned) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(m.bi), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(m.bw), 4));
    }
    geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(m.idx), 1));
    return geo;
  }

  let pieces = [], look = null;
  function setLook(next) {
    look = next;
    for (const p of pieces) { mesh.remove(p); p.geometry.dispose(); }
    pieces = compose(data, look, rig.B).map(m => {
      const geo = geometry(m, true);
      if (m.cloth) geo.setAttribute('hemW', new THREE.BufferAttribute(m.hem || new Float32Array(m.pos.length / 3 * 4), 4));
      const p = new THREE.SkinnedMesh(geo, m.metal ? metal : m.cloth ? fabric : m.key === 'base' ? skinMat : cloth);
      p.name = m.key; p.castShadow = true; p.frustumCulled = false;
      p.bind(skeleton, new THREE.Matrix4()); mesh.add(p);
      return p;
    });
  }
  setLook(DEFAULT_LOOK());
  mesh.add(capeMesh);

  const local = new THREE.Matrix4();
  // sockets that follow the hands, for weapons
  const socket = () => { const g = new THREE.Group(); g.matrixAutoUpdate = false; mesh.add(g); return g; };
  const hand = socket(), offHand = socket();

  /* ---------- hathiyar (equip) aur smooth motion (animate) ---------- */
  const motion = createMotion(rig);
  const weaponMesh = m => { const w = new THREE.Mesh(geometry(m, false), metal); w.castShadow = true; return w; };
  const held = [];              // abhi haath me jo meshes hain
  let info = null, shown = true;
  const bowRoot = new THREE.Group(); mesh.add(bowRoot);
  const stringGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const string = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xf1ead8 })); string.frustumCulled = false; bowRoot.add(string);
  const arrow = makeArrow(); bowRoot.add(arrow); bowRoot.visible = false;

  function makeArrow() {
    const g = new THREE.Group();   // nock origin par, sira +Z
    const part = (geo, color, z) => { const p = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .6 })); geo.rotateX(Math.PI / 2); p.position.z = z; g.add(p); };
    part(new THREE.CylinderGeometry(.009, .009, .9, 6), 0x9a6b3f, .45);
    part(new THREE.ConeGeometry(.03, .1, 6), 0xc8d0dc, .94);
    part(new THREE.ConeGeometry(.038, .15, 3), 0xb5303f, .08);
    return g;
  }
  /* id: gear.js WEAPONS ka naam, ya null = khaali haath. custom: apna mesh (jaise dagger.glb) */
  function equip(id, custom) {
    for (const h of held) { h.parent?.remove(h); h.traverse(o => o.geometry?.dispose()); }
    held.length = 0; bowRoot.visible = false;
    info = id ? weaponInfo(id) : null;
    if (!info) return;
    const make = () => custom?.() || weaponMesh(buildWeapon(id));
    if (info.type === 'bow') { const w = make(); bowRoot.add(w); held.push(w); }
    else for (const s of info.offhand ? [hand, offHand] : [hand]) { const w = make(); s.add(w); held.push(w); }
  }
  const vec = a => new THREE.Vector3(...a);
  function placeBow(bow) {
    const w = held[0], Z = vec(bow.up), Y = vec(bow.fwd), X = new THREE.Vector3().crossVectors(Y, Z), m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(vec(bow.at));
    w.matrixAutoUpdate = false; w.matrix.copy(m); w.matrixWorldNeedsUpdate = true;
    const tip = s => new THREE.Vector3(0, -.21, s * .775).applyMatrix4(m), nock = vec(bow.nock), p = stringGeo.attributes.position;
    [tip(1), nock, tip(-1)].forEach((q, i) => p.setXYZ(i, q.x, q.y, q.z)); p.needsUpdate = true;
    arrow.visible = bow.arrow && shown; arrow.position.copy(nock); arrow.lookAt(mesh.localToWorld(vec(bow.at).addScaledVector(Y, .06)));
  }
  function apply(palette) {
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < bones.length; i++) { local.fromArray(palette, i * 16); bones[i].matrixWorld.multiplyMatrices(mesh.matrixWorld, local); }
    for (const [g, bone, x] of [[hand, rig.B.wrR, .01], [offHand, rig.B.wrL, -.01]]) {
      g.matrix.fromArray(bone.world).multiply(local.makeTranslation(x, -.12, .02));
      g.matrixWorldNeedsUpdate = true;
    }
  }
  /* inp: { speed: world units/sec, action: {name,t,id}, body: {name,e,id} }. Lautata hai: zameen ki sahi raftaar (world units) */
  function animate(dt, inp) {
    const r = motion.update(dt, { ...inp, speed: (inp.speed || 0) / mesh.scale.x, weapon: info?.type });
    apply(rig.palette);
    hem.step(dt, rig.B.hips.world, r.speed);
    hemUniform.value.forEach((v, i) => v.fromArray(hem.offsets, i * 3));
    if (capeMesh.visible) { cape.step(dt, rig.B, r.speed); capeGeo.attributes.position.needsUpdate = true; capeGeo.computeVertexNormals(); }
    // hathiyar ki disha motion.js se aati hai (kalai seedhi rehti hai)
    for (const [g, k] of [[hand, 'R'], [offHand, 'L']]) { g.matrix.fromArray(r.grips[k]); g.matrixWorldNeedsUpdate = true; }
    for (const h of held) h.visible = shown;
    bowRoot.visible = info?.type === 'bow' && shown;
    if (bowRoot.visible) placeBow(r.bow);
    return { ground: r.ground * mesh.scale.x, bow: r.bow };
  }

  return {
    mesh, hand, offHand, data, setLook, equip, animate, materials: [cloth, metal, skinMat, fabric],
    showWeapon(v) { shown = v; },
    setCape(v) { if (v && !capeMesh.visible) cape.reset(); capeMesh.visible = v; },
    get hasCape() { return capeMesh.visible; },
    get weapon() { return info; },
    get look() { return look; },
    weaponMesh
  };
}
