// hero-parts.bin ko padhna aur "look" (kapde + armour) se mesh banana. No three.js.
import { buildArmour, ARMOUR_SLOTS } from './gear.js';
import { fitClothes } from './cloth.js';

export const DEFAULT_LOOK = () => ({ wear: { top: 'Emblem Tee', jacket: 'Jacket', bottom: 'Cargo Pants', shoes: 'High-tops', gloves: 'Gloves', neck: 'Pendant' }, armour: {} });
const ARM = /^(sh|el|wr|fg|ft|th)/;

export function parseHero(buf) {
  const headLen = new DataView(buf).getUint32(0, true), start = 4 + headLen;
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLen)));
  const parts = {};
  for (const [name, p] of Object.entries(h.parts)) {
    const view = (T, k, n) => new T(buf, start + p.at[k], n), v = p.verts;
    parts[name] = {
      name,
      pos: Float32Array.from(view(Int16Array, 'pos', v * 3), x => x / h.posScale),
      nor: Float32Array.from(view(Int8Array, 'nor', v * 3), x => x / 127),
      col: Float32Array.from(view(Uint8Array, 'col', v * 3), x => x / 255),
      bi: Uint16Array.from(view(Uint8Array, 'bi', v * 4)),
      bw: Float32Array.from(view(Uint8Array, 'bw', v * 4), x => x / 255),
      skin: view(Uint8Array, 'skin', v),
      idx: view(p.wide ? Uint32Array : Uint16Array, 'idx', p.indices)
    };
  }
  return { bones: h.bones, slots: h.slots, outfits: h.outfits, parts };
}

function armWeight(data, m, i) { let a = 0; for (let j = 0; j < 4; j++) if (ARM.test(data.bones[m.bi[i * 4 + j]])) a += m.bw[i * 4 + j]; return a; }

// kapdon ke andar chhupi skin hatao (poke-through nahi hoga); gloves pehne ho to hath kaale
function dressSkin(data, worn) {
  const base = data.parts.base, rules = [];
  const has = n => worn.includes(n), torso = (from, to) => rules.push((y, a) => a < .3 && y > from && y < to);
  if (has('Cargo Pants') || has('Fight Pants')) torso(695, 1400);
  if (has('Jeans')) torso(690, 1455);
  if (has('Joggers')) torso(695, 1430);
  if (has('Emblem Tee') || has('T-shirt')) torso(385, 690);
  // Fight Vest saamne se khuli hai: poori skin hatane se seene me aar-paar chhed dikhta tha.
  // Sirf kamar ka dhaka hissa hatao, baaki cloth.js ka under() sambhalta hai.
  if (has('Fight Vest')) torso(600, 690);
  if (has('Jacket')) rules.push((y, a) => (a > .5 && y > 365 && y < 625) || (y > 392 && y < 625));      // bagal bhi
  if (has('Hoodie')) rules.push((y, a) => a > .5 ? y > 360 && y < 715 : y > 365 && y < 720);
  if (worn.some(n => data.slots[n] === 'shoes')) rules.push(y => y > 1475);
  const n = base.skin.length, hidden = new Uint8Array(n), col = base.col.slice(), gloves = has('Gloves');
  for (let i = 0; i < n; i++) {
    if (!base.skin[i]) continue;
    const y = 1565 - base.pos[i * 3 + 1] * 530, a = armWeight(data, base, i);
    if (rules.some(r => r(y, a))) hidden[i] = 1;
    else if (gloves && a > .5 && y > 706 && y < 792) col.set([.07, .07, .08], i * 3);   // fingerless glove
  }
  for (let i = 0; i < n; i++) if (base.skin[i] && base.pos[i * 3 + 1] > 2.35) for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.pow(col[i * 3 + k], .86);
  const idx = [];
  for (let t = 0; t < base.idx.length; t += 3) {
    const a = base.idx[t], b = base.idx[t + 1], c = base.idx[t + 2];
    if (!(hidden[a] && hidden[b] && hidden[c])) idx.push(a, b, c);
  }
  return { ...base, col, idx: Uint32Array.from(idx) };
}

function headBox(data) {
  const m = data.parts.base, head = data.bones.indexOf('head'), lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let i = 0; i < m.skin.length; i++) {
    let w = 0; for (let j = 0; j < 4; j++) if (m.bi[i * 4 + j] === head) w += m.bw[i * 4 + j];
    if (w < .9) continue;
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.pos[i * 3 + k]); hi[k] = Math.max(hi[k], m.pos[i * 3 + k]); }
  }
  const h = hi[1] - lo[1];
  // khopdi ka upar wala hissa: chehre ke upar baalon ko dhakne layak
  return { c: [(lo[0] + hi[0]) / 2, hi[1] - h * .4, (lo[2] + hi[2]) / 2], r: [(hi[0] - lo[0]) / 2 * 1.04, h * .43, (hi[2] - lo[2]) / 2 * 1.06] };
}

/* restBones: createRig().B  ->  list of {key, pos, nor, col, bi, bw, idx, metal} */
export function compose(data, look, restBones) {
  const worn = Object.values(look.wear).filter(n => data.parts[n]);
  const meshes = [{ key: 'base', ...dressSkin(data, worn) }, ...worn.map(n => ({ key: n, ...data.parts[n] }))];
  fitClothes(meshes, data.bones, data.slots);      // kapde ek doosre ke aar-paar nahi
  const bySlot = s => meshes.find(m => m.key === look.wear[s]);
  const ctx = {
    bones: data.bones, rest: n => restBones[n].w, head: headBox(data),
    torso: [bySlot('jacket') || bySlot('top') || meshes[0]],
    hands: [meshes[0]], legs: [bySlot('bottom') || meshes[0]], shoes: [bySlot('shoes') || meshes[0]]
  };
  for (const slot of ARMOUR_SLOTS) {
    const style = look.armour[slot];
    if (style) meshes.push({ key: 'armour-' + slot, metal: style === 'iron', ...buildArmour(slot, style, ctx) });
  }
  return meshes;
}
