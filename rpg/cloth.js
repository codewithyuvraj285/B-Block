// Kapdon ki molding (fatna band) + kapdon ki physics. No three.js.
// 1) weights ko chikna karna: bagal / kandhe par kapda khinchta-fatta nahi
// 2) andar ka kapda bahar wale ke saath hi mudta hai, aur jahan poora dhaka hai wahan hata diya jata hai
// 3) jacket / T-shirt ka niche ka kinara spring se hilta hai; Cape asli cloth simulation hai
const PX = 530, TOP = 1565;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function weld(m) {                       // ek hi jagah wale vertex = ek node
  const map = new Map(), id = new Int32Array(m.pos.length / 3); let n = 0;
  for (let i = 0; i < id.length; i++) {
    const k = Math.round(m.pos[i * 3] * 4000) + ',' + Math.round(m.pos[i * 3 + 1] * 4000) + ',' + Math.round(m.pos[i * 3 + 2] * 4000);
    let v = map.get(k); if (v === undefined) map.set(k, v = n++); id[i] = v;
  }
  return { id, n };
}
const readW = (m, i) => { const o = new Map(); for (let j = 0; j < 4; j++) { const w = m.bw[i * 4 + j]; if (w > 0) o.set(m.bi[i * 4 + j], (o.get(m.bi[i * 4 + j]) || 0) + w); } return o; };
function writeW(m, i, map) {
  const top = [...map].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0) || 1;
  for (let j = 0; j < 4; j++) { m.bi[i * 4 + j] = top[j] ? top[j][0] : 0; m.bw[i * 4 + j] = top[j] ? top[j][1] / sum : 0; }
}
const addW = (to, from, s) => { for (const [b, w] of from) to.set(b, (to.get(b) || 0) + w * s); };

function smoothWeights(m, rounds) {
  const { id, n } = weld(m), near = Array.from({ length: n }, () => new Set()), rep = new Array(n);
  for (let i = 0; i < id.length; i++) rep[id[i]] ??= i;
  for (let t = 0; t < m.idx.length; t += 3) for (let a = 0; a < 3; a++) { const p = id[m.idx[t + a]], q = id[m.idx[t + (a + 1) % 3]]; if (p !== q) { near[p].add(q); near[q].add(p); } }
  let W = rep.map(i => readW(m, i));
  for (let r = 0; r < rounds; r++) W = W.map((w, v) => {
    if (!near[v].size) return w;
    const out = new Map(); addW(out, w, .5); for (const u of near[v]) addW(out, W[u], .5 / near[v].size); return out;
  });
  for (let i = 0; i < id.length; i++) writeW(m, i, W[id[i]]);
}

// kandha / bagal: jo vertex baanh par hai wahi baanh ke saath ghume, pasli-chhati wala dhad ke saath.
// Warna haath uthne par baanh aur kamar ke beech skin ki jhilli ban jati hai.
function fixShoulder(m, bones, follow = 1) {   // follow: sleeveless kapda baanh ko kitna follow kare
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const sh = bones.indexOf('sh' + side), cl = bones.indexOf('cl' + side), chest = bones.indexOf('chest');
    const core = new Set([sh, cl, chest, bones.indexOf('spine'), bones.indexOf('neck')]);
    const u = [s * 68, -160, -2].map(v => v / Math.hypot(68, 160, 2));      // kandhe se kohni (rest pose, pixel)
    for (let i = 0; i < m.pos.length / 3; i++) {
      const x = m.pos[i * 3] * PX, py = TOP - m.pos[i * 3 + 1] * PX, z = m.pos[i * 3 + 2] * PX;
      if (s * x < 40 || py < 320 || py > 600) continue;
      const d = [x - s * 126, 392 - py, z + 8], t = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
      if (t > 150) continue;                                               // kohni wala hissa jaisa hai
      const w = readW(m, i);
      let total = 0; for (const [b, v] of w) if (core.has(b)) total += v;
      if (total <= 0) continue;
      const off = Math.hypot(d[0] - u[0] * t, d[1] - u[1] * t, d[2] - u[2] * t);
      const outer = smooth((s * x - (126 + s * u[0] * t)) / 16 + .5) * smooth(t / 40);   // axis ke bahar dhad hota hi nahi
      const arm = smooth((t + 30) / 80) * Math.max(1 - smooth((off - 42) / 16), outer) * follow;
      const fade = 1 - smooth((t - 120) / 30);
      const rest = [...w].filter(([b]) => core.has(b) && b !== sh), sum = rest.reduce((a, e) => a + e[1], 0);
      const target = mix(w.get(sh) || 0, total * arm, fade), other = total - target;
      for (const b of core) w.delete(b);
      w.set(sh, target);
      if (sum > 0) for (const [b, v] of rest) w.set(b, other * v / sum);
      else { w.set(cl, other * .6); w.set(chest, other * .4); }
      writeW(m, i, w);
    }
  }
}

// latakti dori / sash ke sire sirf kamar (hips) se bandhe the: pair uthte hi hawa me reh jate / pair ke aar-paar.
// Unhe paas wale pant ke hisse jaisa hi modo.
function followLegs(m, pants, bones) {
  const hips = bones.indexOf('hips');
  const leg = i => { let a = 0; for (const [b, v] of readW(pants, i)) if (/^(hp|kn)/.test(bones[b])) a += v; return a; };
  const find = grid(pants);
  for (let i = 0; i < m.pos.length / 3; i++) {
    const py = TOP - m.pos[i * 3 + 1] * PX, w = readW(m, i);
    if (py < 700 || (w.get(hips) || 0) < .8) continue;
    const hit = find([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], .18, j => leg(j) > .5);
    if (!hit) continue;
    const k = smooth((py - 700) / 70), out = new Map(); addW(out, w, 1 - k); addW(out, readW(pants, hit.i), k); writeW(m, i, out);
  }
}

const CELL = .06;
function grid(m) {
  const g = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
  for (let i = 0; i < m.pos.length / 3; i++) { const k = key(...[0, 1, 2].map(a => Math.floor(m.pos[i * 3 + a] / CELL))); (g.get(k) || g.set(k, []).get(k)).push(i); }
  return (p, radius, test) => {
    let best = -1, bd = radius * radius;
    const c = p.map(v => Math.floor(v / CELL)), r = Math.ceil(radius / CELL);
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++)
      for (const i of g.get(key(c[0] + x, c[1] + y, c[2] + z)) || []) {
        const d = (m.pos[i * 3] - p[0]) ** 2 + (m.pos[i * 3 + 1] - p[1]) ** 2 + (m.pos[i * 3 + 2] - p[2]) ** 2;
        if (d < bd && (!test || test(i))) { bd = d; best = i; }
      }
    return best < 0 ? null : { i: best, d: Math.sqrt(bd) };
  };
}
function boundary(m) {                    // khule kinare (jacket ka kholna, hem, kaalar)
  const { id } = weld(m), count = new Map();
  for (let t = 0; t < m.idx.length; t += 3) for (let a = 0; a < 3; a++) { const p = id[m.idx[t + a]], q = id[m.idx[t + (a + 1) % 3]], k = p < q ? p + '_' + q : q + '_' + p; count.set(k, (count.get(k) || 0) + 1); }
  const edge = new Set(); for (const [k, c] of count) if (c === 1) k.split('_').forEach(v => edge.add(+v));
  const out = new Uint8Array(m.pos.length / 3); for (let i = 0; i < out.length; i++) out[i] = edge.has(id[i]) ? 1 : 0;
  return out;
}

function under(inner, outer, show, only, gap = .012) {
  const find = grid(outer), edge = boundary(outer), rim = grid({ pos: Float32Array.from(Array.from(edge.keys()).filter(i => edge[i]).flatMap(i => [outer.pos[i * 3], outer.pos[i * 3 + 1], outer.pos[i * 3 + 2]])) });
  const n = inner.pos.length / 3, covered = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (only && !only(i)) continue;
    const p = [inner.pos[i * 3], inner.pos[i * 3 + 1], inner.pos[i * 3 + 2]];
    const hit = find(p, .085, j => inner.nor[i * 3] * outer.nor[j * 3] + inner.nor[i * 3 + 1] * outer.nor[j * 3 + 1] + inner.nor[i * 3 + 2] * outer.nor[j * 3 + 2] > .25);
    if (!hit) continue;
    const j = hit.i, depth = (p[0] - outer.pos[j * 3]) * outer.nor[j * 3] + (p[1] - outer.pos[j * 3 + 1]) * outer.nor[j * 3 + 1] + (p[2] - outer.pos[j * 3 + 2]) * outer.nor[j * 3 + 2];
    const k = smooth((.085 - hit.d) / .04);                    // bahar wale jaisa hi mude
    const mixW = new Map(); addW(mixW, readW(inner, i), 1 - k); addW(mixW, readW(outer, j), k); writeW(inner, i, mixW);
    if (depth > -gap) { const push = Math.min(.05, depth + gap) * k; for (let a = 0; a < 3; a++) inner.pos[i * 3 + a] -= outer.nor[j * 3 + a] * push; }
    if (hit.d < .07 && !rim(p, .055)) covered[i] = 1;
  }
  if (show) for (let i = 0; i < n; i++) { const s = show(inner.pos[i * 3], TOP - inner.pos[i * 3 + 1] * PX, inner.pos[i * 3 + 2]); if (s !== undefined) covered[i] = s ? 0 : 1; }
  const idx = [];
  for (let t = 0; t < inner.idx.length; t += 3) { const a = inner.idx[t], b = inner.idx[t + 1], c = inner.idx[t + 2]; if (!(covered[a] && covered[b] && covered[c])) idx.push(a, b, c); }
  inner.idx = Uint32Array.from(idx);
}

export const HEM_N = 8;
function hemWeights(m, bones) {            // har vertex: [sector A, wazan A, sector B, wazan B]
  const hem = new Float32Array(m.pos.length / 3 * 4);
  for (let i = 0; i < m.pos.length / 3; i++) {
    let arm = 0; for (let j = 0; j < 4; j++) if (/^(sh|el|wr|fg|ft|th)/.test(bones[m.bi[i * 4 + j]])) arm += m.bw[i * 4 + j];
    const y = TOP - m.pos[i * 3 + 1] * PX, w = smooth((y - 540) / 130) * (1 - clamp(arm * 3));
    const a = (Math.atan2(m.pos[i * 3], m.pos[i * 3 + 2]) / (Math.PI * 2) + 1) % 1 * HEM_N, s = Math.floor(a), t = a - s;
    hem.set([s % HEM_N, w * (1 - t), (s + 1) % HEM_N, w * t], i * 4);
  }
  return hem;
}

/* meshes: compose() ki list. Asli parts data ko nahi chhedta (copy par kaam) */
export function fitClothes(meshes, bones, slots) {
  const bySlot = {};
  for (let i = 0; i < meshes.length; i++) {
    const slot = slots[meshes[i].key];
    if (slot !== 'bottom' && slot !== 'top' && slot !== 'jacket') continue;
    const m = meshes[i] = { ...meshes[i], pos: Float32Array.from(meshes[i].pos), bi: Uint16Array.from(meshes[i].bi), bw: Float32Array.from(meshes[i].bw), cloth: true };
    smoothWeights(m, 4); bySlot[slot] = m;
  }
  const { bottom, top, jacket } = bySlot;
  // jacket ke neeche T-shirt sirf saamne ke khule hisse, kaalar aur niche ke kinare par dikhti hai
  if (top && jacket) under(top, jacket, (x, y, z) => y > 655 || y < 370 ? undefined : z > 0 && Math.abs(x) < .17);
  if (bottom && top) under(bottom, top);
  if (bottom && jacket) under(bottom, jacket);
  // skin bhi kapde ke andar (chehre ko chhod kar): T-shirt / tank top se sharir bahar nahi nikalta
  const at = meshes.findIndex(m => m.key === 'base');
  if (at >= 0) {
    const b = meshes[at], skin = { ...b, pos: Float32Array.from(b.pos), bi: Uint16Array.from(b.bi), bw: Float32Array.from(b.bw) };
    // bina aasteen wale kapde baanh ki skin ko andar na dabayein (warna kohni ke paas katav)
    const sleeveless = top && !jacket && /Vest|Tank/.test(meshes.find(m => slots[m.key] === 'top').key);
    const onArm = i => { let a = 0; for (const [bone, v] of readW(b, i)) if (/^(sh|el)/.test(bones[bone])) a += v; return a > .5; };
    const only = i => b.skin[i] && skin.pos[i * 3 + 1] < 2.42 && !(sleeveless && onArm(i));
    for (const m of [bottom, top, jacket]) if (m) under(skin, m, undefined, only, .024);
    meshes[at] = skin;
    // sirf bina aasteen wale looks me; aasteen wale jacket/T-shirt ke weights pehle se theek hain
    if (sleeveless) { fixShoulder(skin, bones); for (const m of meshes) if (m.cloth) fixShoulder(m, bones, m === top || /Vest|Tank/.test(m.key) ? .12 : 1); }
  }
  if (bottom) {
    followLegs(bottom, bottom, bones);
    const s = meshes.findIndex(m => m.key === 'Sash');
    if (s >= 0) { const m = meshes[s] = { ...meshes[s], bi: Uint16Array.from(meshes[s].bi), bw: Float32Array.from(meshes[s].bw) }; followLegs(m, bottom, bones);
      if (top) {                     // kamar-band vest ke saath hi mude, warna jhukne par vest uske aar-paar
        const find = grid(top);
        for (let i = 0; i < m.pos.length / 3; i++) {
          if (TOP - m.pos[i * 3 + 1] * PX > 700) continue;
          const hit = find([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], .1);
          if (hit) writeW(m, i, readW(top, hit.i));
        }
      }
    }
  }
  for (const m of [top, jacket]) if (m) m.hem = hemWeights(m, bones);
  return meshes;
}

/* ---------- hem spring: 8 bindu kamar ke chaaron taraf ---------- */
export function createHem() {
  const out = new Float32Array(HEM_N * 3);
  const pts = Array.from({ length: HEM_N }, (_, i) => { const a = i / HEM_N * Math.PI * 2; return { n: [Math.sin(a), 0, Math.cos(a)], r: [Math.sin(a) * .26, -.02, Math.cos(a) * .18], p: null, v: [0, 0, 0] }; });
  return {
    offsets: out,
    step(dt, hips, speed) {                  // hips: B.hips.world matrix
      dt = Math.min(dt, .04);
      pts.forEach((s, i) => {
        const tgt = [0, 1, 2].map(k => hips[k] * s.r[0] + hips[4 + k] * s.r[1] + hips[8 + k] * s.r[2] + hips[12 + k]);
        s.p ||= tgt.slice();
        for (let h = dt; h > 1e-6; h -= .004) {
          const d = Math.min(h, .004);
          for (let k = 0; k < 3; k++) { const wind = k === 2 ? -speed * .55 : 0; s.v[k] += ((tgt[k] - s.p[k]) * 120 - s.v[k] * 9 + wind) * d; s.p[k] += s.v[k] * d; }
        }
        const o = [0, 1, 2].map(k => s.p[k] - tgt[k]), inward = o[0] * s.n[0] + o[2] * s.n[2];
        if (inward < 0) { o[0] -= s.n[0] * inward; o[2] -= s.n[2] * inward; }      // sharir ke andar nahi
        o[1] *= .4; const l = Math.hypot(...o); if (l > .07) for (let k = 0; k < 3; k++) o[k] *= .07 / l;
        out.set(o, i * 3);
      });
    }
  };
}

/* ---------- Cape: verlet cloth, sharir se takrata hai ---------- */
export function createCape(color = [.55, .07, .1], trim = [.85, .66, .22]) {
  const W = 11, H = 17, N = W * H, pos = new Float32Array(N * 3), old = new Float32Array(N * 3), col = new Float32Array(N * 3), idx = [], links = [];
  const rest = (x, y) => { const u = x / (W - 1) - .5, v = y / (H - 1); return [u * (.46 + .36 * v), 2.27 - v * 1.45, -.19 - .1 * v]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; col.set(x === 0 || x === W - 1 || y === H - 1 ? trim : color, i * 3);
    if (x < W - 1 && y < H - 1) idx.push(i, i + W, i + 1, i + 1, i + W, i + W + 1);
    for (const [dx, dy, k] of [[1, 0, 1], [0, 1, 1], [1, 1, .5], [-1, 1, .5], [2, 0, .25], [0, 2, .25]]) {
      const a = x + dx, b = y + dy; if (a < 0 || a >= W || b >= H) continue;
      const p = rest(x, y), q = rest(a, b); links.push([i, b * W + a, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), k]);
    }
  }
  let ready = false, acc = 0, t = 0;
  const local = (m, p) => { const d = [p[0] - m[12], p[1] - m[13], p[2] - m[14]]; return [0, 4, 8].map(c => m[c] * d[0] + m[c + 1] * d[1] + m[c + 2] * d[2]); };
  const world = (m, p) => [0, 1, 2].map(k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k]);
  const at = b => [b.world[12], b.world[13], b.world[14]];

  function collide(B) {
    const caps = [[at(B.hips), at(B.chest), .2], [at(B.chest), at(B.neck), .2]];
    for (const k of ['L', 'R']) caps.push([at(B['hp' + k]), at(B['kn' + k]), .14], [at(B['kn' + k]), at(B['an' + k]), .11], [at(B['sh' + k]), at(B['el' + k]), .1]);
    for (let i = W; i < N; i++) {
      let p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      for (const [a, b, r] of caps) {
        const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = clamp(((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1));
        const d = [p[0] - a[0] - ab[0] * u, p[1] - a[1] - ab[1] * u, p[2] - a[2] - ab[2] * u], l = Math.hypot(...d);
        if (l < r && l > 1e-5) p = p.map((v, k) => v + d[k] * (r / l - 1));
      }
      // peeth ke peeche hi rahe (chhati aur kulhe ke hisaab se)
      for (const [bone, lo, hi, back] of [[B.chest, -.15, .3, -.19], [B.hips, -.3, .2, -.2]]) {
        const q = local(bone.world, p);
        if (q[1] > lo && q[1] < hi && Math.abs(q[0]) < .34 && q[2] > back) { q[2] = back; p = world(bone.world, q); }
      }
      if (p[1] < .03) p[1] = .03;
      pos.set(p, i * 3);
    }
  }
  function pin(B) { for (let x = 0; x < W; x++) { const u = x / (W - 1) - .5; pos.set(world(B.chest.world, [u * .46, .24, -.17 - .03 * (1 - Math.abs(u) * 2)]), x * 3); } }

  return {
    pos, col, idx,
    reset() { ready = false; },
    step(dt, B, speed) {
      if (!ready) { pin(B); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = rest(x, y); pos.set([p[0], p[1], p[2] - .05], (y * W + x) * 3); } pin(B); old.set(pos); ready = true; }
      acc = Math.min(acc + dt, .05);
      const h = 1 / 120;
      while (acc >= h) {
        acc -= h; t += h;
        for (let i = W; i < N; i++) for (let k = 0; k < 3; k++) {
          const j = i * 3 + k, v = (pos[j] - old[j]) * .975;
          const wind = k === 2 ? -speed * 2.2 - .5 + Math.sin(t * 7 + i * .31) * speed * .7 : k === 0 ? Math.sin(t * 2.3 + i * .17) * .35 : 0;
          old[j] = pos[j]; pos[j] += v + ((k === 1 ? -9 : 0) + wind) * h * h;
        }
        pin(B);
        for (let it = 0; it < 5; it++) for (const [a, b, len, k] of links) {
          const d0 = pos[b * 3] - pos[a * 3], d1 = pos[b * 3 + 1] - pos[a * 3 + 1], d2 = pos[b * 3 + 2] - pos[a * 3 + 2], l = Math.hypot(d0, d1, d2) || 1e-6;
          const wa = a < W ? 0 : 1, wb = b < W ? 0 : 1; if (!(wa + wb)) continue;
          const f = (l - len) / l * k / (wa + wb);
          pos[a * 3] += d0 * f * wa; pos[a * 3 + 1] += d1 * f * wa; pos[a * 3 + 2] += d2 * f * wa;
          pos[b * 3] -= d0 * f * wb; pos[b * 3 + 1] -= d1 * f * wb; pos[b * 3 + 2] -= d2 * f * wb;
        }
        collide(B);
      }
    }
  };
}
