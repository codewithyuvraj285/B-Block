// Weapons and armour as plain geometry data (no three.js), so the game and the preview page share them.
// NAYA HATHIYAR: WEAPONS me ek line jodo. Naya type chahiye to TYPES me bhi ek entry.
// Units: character approx 2.95 unchai. Hathiyar: pakad (grip) origin par, blade +Z ki taraf.

export const TYPES = {
  dagger: { len: .46, width: .09, combo: ['dagger1', 'dagger2', 'dagger3'], range: 12, cooldown: .34 },
  dual:   { len: .46, width: .09, combo: ['dual1', 'dual2', 'dual3'], range: 12, cooldown: .34, offhand: true },
  sword:  { len: 1.0, width: .13, combo: ['sword1', 'sword2', 'sword3'], range: 14, cooldown: .45 },
  great:  { len: 1.4, width: .24, combo: ['great1', 'great2'], range: 17, cooldown: .7 },
  hammer: { len: 1.0, width: .3, combo: ['hammer1', 'hammer2', 'hammer3'], range: 16, cooldown: .8 },
  bow:    { len: 1.0, width: .04, combo: ['shoot'], range: 85, cooldown: .9 },
  staff:  { len: 1.3, width: .06, combo: ['cast1', 'cast2'], range: 85, cooldown: .6 }
};

export const WEAPONS = {
  basic_dagger:       { type: 'dagger', blade: 0x9aa2ad, trim: 0x6b5138 },
  iron_dagger:        { type: 'dagger', blade: 0xc4ccda, trim: 0x8a8f99 },
  dual_daggers:       { type: 'dual',   blade: 0x93d0e0, trim: 0x2f5866 },
  iron_sword:         { type: 'sword',  blade: 0xb9c3d3, trim: 0xb08d3c },
  shadow_sword:       { type: 'sword',  blade: 0x8a55e0, trim: 0x2a2140 },
  blood_reaper:       { type: 'sword',  blade: 0xc8324f, trim: 0x3a1018 },
  void_blade:         { type: 'sword',  blade: 0x6a40d0, trim: 0x17102c },
  ancient_greatsword: { type: 'great',  blade: 0xa9977c, trim: 0x5a4a30 },
  rebirth_blade:      { type: 'great',  blade: 0xf2c56b, trim: 0x8a2b2b },
  iron_hammer:        { type: 'hammer', blade: 0x8e99a8, trim: 0xb08d3c },
  titan_hammer:       { type: 'hammer', blade: 0x4a3d6b, trim: 0xf2c56b },
  hunter_bow:         { type: 'bow',    blade: 0x8a5a32, trim: 0x3a2a20 },
  shadow_bow:         { type: 'bow',    blade: 0x5e38b8, trim: 0x17102c },
  arcane_staff:       { type: 'staff',  blade: 0x63c8d9, trim: 0x4a3123 }
};
export const weaponInfo = id => { const w = WEAPONS[id] || WEAPONS.basic_dagger; return { id, ...w, ...TYPES[w.type] }; };

const rgb = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

// loft: har ring me barabar points; flat shading ke liye har triangle ke apne vertex
function loft(out, rings, color) {
  const c = rgb(color);
  const tri = (a, b, d) => {
    const n = unit(cross(sub(b, a), sub(d, a)));
    for (const p of [a, b, d]) { out.idx.push(out.pos.length / 3); out.pos.push(...p); out.nor.push(...n); out.col.push(...c); }
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1], n = A.length;
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; tri(A[j], A[k], B[j]); tri(A[k], B[k], B[j]); }
  }
  for (const [r, flip] of [[rings[0], true], [rings[rings.length - 1], false]])
    for (let j = 1; j < r.length - 1; j++) flip ? tri(r[0], r[j + 1], r[j]) : tri(r[0], r[j], r[j + 1]);
}
const ring = (z, rx, ry, n = 8) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * ry, z]; });
// blade ka chapta hissa: chaudai Y me, motai X me
const diamond = (z, w, t) => [[t, 0, z], [0, w, z], [-t, 0, z], [0, -w, z]];

export function buildWeapon(id) {
  const w = weaponInfo(id), out = { pos: [], nor: [], col: [], idx: [] };
  if (w.type === 'staff') {
    loft(out, [ring(-.55, .028, .028), ring(.95, .034, .034)], w.trim);
    loft(out, [ring(.92, .02, .02, 6), ring(1.04, .11, .11, 6), ring(1.2, .02, .02, 6)], w.blade);
  } else if (w.type === 'hammer') {
    loft(out, [ring(-.36, .034, .034), ring(.86, .034, .034)], 0x4a3123);
    loft(out, [ring(-.42, .02, .02), ring(-.37, .055, .055), ring(-.3, .036, .036)], w.trim);
    // sir: handle ke aar-paar (Y axis)
    const block = (y, rx, rz) => [[rx, y, .84 - rz], [rx, y, .84 + rz], [-rx, y, .84 + rz], [-rx, y, .84 - rz]].reverse();
    loft(out, [block(-.27, .1, .1), block(-.21, .14, .14), block(.21, .14, .14), block(.27, .1, .1)], w.blade);
    loft(out, [block(-.06, .152, .152), block(.06, .152, .152)], w.trim);
  } else if (w.type === 'bow') {
    // kaman: lambai Z, teer ki disha +Y (sire teerandaaz ki taraf mude hue)
    loft(out, [ring(-.09, .034, .04), ring(.09, .034, .04)], w.trim);
    for (const s of [-1, 1]) {
      const rings = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, z = s * (.08 + t * .72), y = -.24 * t * t + (t > .85 ? (t - .85) * .5 : 0), r = .03 * (1 - t * .6); rings.push(ring(z, r * .8, r).map(p => [p[0], p[1] + y, p[2]])); }
      loft(out, s > 0 ? rings : rings.reverse(), w.blade);
    }
  } else {
    const L = w.len, W = w.width / 2, grip = w.type === 'great' ? .3 : .17;
    loft(out, [ring(-grip + .07, .03, .036), ring(.07, .03, .036)], 0x3a2a20);
    loft(out, [ring(-grip + .01, .02, .02), ring(-grip + .04, .048, .048), ring(-grip + .08, .02, .02)], w.trim);
    const gw = w.width * 1.25;
    loft(out, [diamond(.07, gw, .03), diamond(.105, gw * .8, .035)], w.trim);
    loft(out, [diamond(.1, W, .018), diamond(.1 + L * .7, W * .85, .015), diamond(.1 + L * .9, W * .55, .01), diamond(.1 + L, .002, .002)], w.blade);
  }
  return out;
}

export const ARMOUR = {
  leather: { name: 'Leather', main: 0x7b4f2c, trim: 0xc59a5a },
  iron:    { name: 'Iron Knight', main: 0x8e99a8, trim: 0xd9b65c },
  shadow:  { name: 'Shadow', main: 0x221c33, trim: 0x9b5cff },
  royal:   { name: 'Royal Gold', main: 0xd8a93a, trim: 0x7a1f2b },
  crimson: { name: 'Crimson', main: 0x8c1f2e, trim: 0x202028 }
};
export const ARMOUR_SLOTS = ['helmet', 'chest', 'gloves', 'legs', 'boots'];

const PX = 530, TOP = 1565;                     // character file ke pixel measurements
const rows = y => TOP - y * PX;
const ARM = /^(sh|el|wr|fg|ft|th)/;

/* Armour = pehne hue surface ki hi parat, thodi bahar -> har animation me fit, andar se kuch nahi nikalta */
function shell(out, sources, bones, keep, thick, color) {
  for (const m of sources) {
    const map = new Map();
    const vert = i => {
      let k = map.get(i);
      if (k === undefined) {
        k = out.pos.length / 3; map.set(i, k);
        const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
        let arm = 0; for (let j = 0; j < 4; j++) if (ARM.test(bones[m.bi[i * 4 + j]])) arm += m.bw[i * 4 + j];
        const v = { x: x * PX, y: rows(y), z: z * PX, arm };
        for (let j = 0; j < 3; j++) { out.pos.push(m.pos[i * 3 + j] + m.nor[i * 3 + j] * thick); out.nor.push(m.nor[i * 3 + j]); }
        out.col.push(...rgb(color(v)));
        for (let j = 0; j < 4; j++) { out.bi.push(m.bi[i * 4 + j]); out.bw.push(m.bw[i * 4 + j]); }
        out.ok.push(keep(v));
      }
      return k;
    };
    for (let t = 0; t < m.idx.length; t += 3) {
      const a = vert(m.idx[t]), b = vert(m.idx[t + 1]), c = vert(m.idx[t + 2]);
      if (out.ok[a] && out.ok[b] && out.ok[c]) out.idx.push(a, b, c);
    }
  }
}

// rigid tukda (pauldron, helmet) ek hi haddi se juda
function dome(out, bone, centre, radius, from, to, color, trim, open = () => false) {
  const U = 24, V = 8, base = out.pos.length / 3;
  for (let i = 0; i <= V; i++) for (let j = 0; j <= U; j++) {
    const a = from + (to - from) * i / V, b = j / U * Math.PI * 2;
    const n = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)];
    for (let k = 0; k < 3; k++) out.pos.push(centre[k] + n[k] * radius[k]);
    out.nor.push(...unit(n.map((v, k) => v / radius[k])));
    out.col.push(...rgb(i >= V - 1 ? trim : color)); out.bi.push(bone, 0, 0, 0); out.bw.push(1, 0, 0, 0);
  }
  for (let i = 0; i < V; i++) for (let j = 0; j < U; j++) {
    const p = base + i * (U + 1) + j, q = p + U + 1, b = (j + .5) / U * Math.PI * 2;
    if (!open(i / V, Math.cos(b))) out.idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
}

/* slot: helmet|chest|gloves|legs|boots. ctx: {bones, rest(name), torso[], hands, legs[], shoes[], head{c,r}} */
export function buildArmour(slot, style, ctx) {
  const s = ARMOUR[style], out = { pos: [], nor: [], col: [], idx: [], bi: [], bw: [], ok: [] };
  const id = n => ctx.bones.indexOf(n), band = (y, at, w = 7) => Math.abs(y - at) < w;
  if (slot === 'chest') {
    shell(out, ctx.torso, ctx.bones, v => v.arm < .35 && v.y > 345 && v.y < 690, .042,
      v => band(v.y, 672, 16) || band(Math.abs(v.x), 0, 5) && v.z > 0 || band(v.y, 470 + Math.abs(v.x) * .35, 8) && v.z > 0 ? s.trim : s.main);
    for (const [k, sx] of [['L', -1], ['R', 1]]) {
      const p = ctx.rest('sh' + k);
      dome(out, id('sh' + k), [p[0] + sx * .02, p[1] + .005, p[2]], [.15, .13, .15], 0, 1.75, s.main, s.trim);
    }
  }
  if (slot === 'gloves') shell(out, ctx.hands, ctx.bones, v => v.arm > .5 && v.y > 600 && v.y < 870, .014, v => v.y < 625 || band(v.y, 712) ? s.trim : s.main);
  if (slot === 'legs') shell(out, ctx.legs, ctx.bones, v => v.arm < .2 && v.y > 790 && v.y < 1370, .028, v => band(v.y, 1090, 34) || v.y < 812 || v.y > 1350 ? s.trim : s.main);
  if (slot === 'boots') shell(out, ctx.shoes, ctx.bones, v => v.y > 1330, .022, v => v.y > 1530 || v.y < 1352 ? s.trim : s.main);
  if (slot === 'helmet') {
    const { c, r } = ctx.head;
    // aage se chehra khula rahe
    dome(out, id('head'), c, r, 0, 2.05, s.main, s.trim, (i, front) => front > .35 && i > .5);
    loftCrest(out, id('head'), c, r, s.trim);
  }
  delete out.ok;
  return out;
}
function loftCrest(out, bone, c, r, color) {
  const tmp = { pos: [], nor: [], col: [], idx: [] };
  const rings = [-1.2, -.6, 0, .6, 1.0].map(a => [[.012, 0], [0, .06], [-.012, 0], [0, -.02]].map(([x, h]) =>
    [c[0] + x, c[1] + Math.cos(a) * (r[1] + h), c[2] + Math.sin(a) * (r[2] + h)]));
  loft(tmp, rings, color);
  const base = out.pos.length / 3;
  out.pos.push(...tmp.pos); out.nor.push(...tmp.nor); out.col.push(...tmp.col);
  for (let i = 0; i < tmp.pos.length / 3; i++) { out.bi.push(bone, 0, 0, 0); out.bw.push(1, 0, 0, 0); }
  out.idx.push(...tmp.idx.map(i => i + base));
}
