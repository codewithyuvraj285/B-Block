// SMOOTH MOTION: chalna, daudna aur har hathiyar. hero-anim.js ke skeleton + IK ke upar. No three.js.
// - Pair IK se zameen par tikte hain (phisalte nahi), chal se daud tak bina jhatke
// - Har badlaav (hathiyar, vaar, rukna) "inertial blend" se: pichhli pose se narm kurve me
// - Chalte-chalte bhi vaar kar sakte hain: neeche ka hissa chalta hai, upar ka vaar karta hai
// NAYA VAAR: CLIPS me ek entry jodo. Key = [samay 0..1, haath xyz, blade xyz, kamar ghumav, aage, neeche]
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/* ---------- guard (khade rehne ki) poses: [haath xyz, blade xyz, ghumav, aage, neeche] ---------- */
const GUARD = {
  none:   null,
  dagger: [.3, 1.68, .44, -.1, .38, .92, -.12, 0, -.008],
  dual:   [.31, 1.66, .42, .02, .32, .95, 0, 0, -.008],
  sword:  [.3, 1.68, .46, .06, .82, .57, -.15, 0, -.012],
  great:  [.14, 1.66, .46, .1, .74, .66, -.15, 0, -.015],
  hammer: [.18, 1.62, .44, .12, .68, .72, -.15, 0, -.015],
  staff:  [.46, 1.72, .3, .03, 1, .1, -.1, 0, -.02],
  bow:    [-.46, 1.58, .26, -.1, .93, .36, .15, 0, -.03]     // baayan haath
};
// daudte waqt hathiyar kaise le jayein
const CARRY = {
  dagger: [.46, 1.55, .12, .15, -.3, -.94],
  dual:   [.46, 1.55, .12, .15, -.3, -.94],
  sword:  [.52, 1.55, .08, .42, -.3, -.86],
  great:  [.34, 2.06, .26, .2, .62, -.76],
  hammer: [.34, 2.02, .28, .2, .6, -.78],
  staff:  [.5, 1.7, .28, .05, .95, .3],
  bow:    [-.5, 1.55, .16, -.1, .5, .86]
};
const TWO_HAND = { great: 1, hammer: 1 };

const G = t => [t, ...GUARD.sword], H = (t, type) => [t, ...GUARD[type]];
export const CLIPS = {
  sword1: { type: 'sword', dur: .62, keys: [G(0), [.22, .5, 2.5, .02, .35, .7, -.62, .5, -.03, -.08], [.34, .46, 2.52, .1, .2, .8, -.56, .5, 0, -.09], [.48, .04, 2.0, .72, -.4, .1, .91, -.15, .14, -.18], [.62, -.34, 1.56, .46, -.8, -.5, .33, -.68, .14, -.22], [.76, -.3, 1.58, .4, -.75, -.6, .2, -.66, .08, -.18], G(1)] },
  sword2: { type: 'sword', dur: .62, keys: [G(0), [.24, -.3, 2.1, .3, -.95, .25, -.15, -.7, 0, -.13], [.36, -.32, 2.1, .32, -.96, .2, -.18, -.72, 0, -.14], [.5, .16, 1.98, .76, -.1, .05, .99, 0, .14, -.18], [.64, .66, 1.94, .2, .95, .08, -.3, .6, .06, -.16], [.78, .6, 1.9, .12, .8, .2, -.56, .5, .02, -.12], G(1)] },
  sword3: { type: 'sword', dur: .72, keys: [G(0), [.28, .46, 1.92, -.04, 0, .06, 1, .55, -.06, -.14], [.4, .46, 1.93, -.08, 0, .05, 1, .6, -.08, -.15], [.52, .08, 2.05, .95, -.05, .03, 1, -.55, .26, -.25], [.68, .08, 2.03, .93, -.05, .03, 1, -.55, .25, -.25], G(1)] },
  dagger1: { type: 'dagger', dur: .42, keys: [H(0, 'dagger'), [.26, .56, 2.12, .14, .7, .45, .55, .45, 0, -.09], [.55, -.22, 1.8, .62, -.85, 0, .52, -.6, .14, -.17], H(1, 'dagger')] },
  dagger2: { type: 'dagger', dur: .42, keys: [H(0, 'dagger'), [.28, -.26, 2.02, .36, -.9, .25, .35, -.65, 0, -.11], [.56, .64, 1.86, .46, .9, 0, .43, .45, .12, -.17], H(1, 'dagger')] },
  dagger3: { type: 'dagger', dur: .55, keys: [H(0, 'dagger'), [.3, .44, 1.68, -.02, 0, .05, 1, .55, -.04, -.14], [.52, .08, 1.92, .96, 0, 0, 1, -.62, .25, -.26], [.68, .08, 1.91, .92, 0, 0, 1, -.6, .23, -.25], H(1, 'dagger')] },
  dual1: { type: 'dual', dur: .5, lag: .24, keys: [H(0, 'dual'), [.2, .58, 2.14, .14, .7, .45, .55, .35, 0, -.1], [.45, -.14, 1.8, .66, -.85, 0, .52, -.45, .12, -.18], [.7, .1, 1.76, .5, -.5, .2, .84, -.2, .05, -.14], H(1, 'dual')] },
  dual2: { type: 'dual', dur: .55, lag: 0, keys: [H(0, 'dual'), [.3, .5, 2.55, .12, .2, .9, -.35, 0, -.06, -.04], [.55, .16, 1.55, .72, 0, -.6, .8, 0, .26, -.34], [.72, .2, 1.52, .64, 0, -.7, .7, 0, .22, -.3], H(1, 'dual')] },
  dual3: { type: 'dual', dur: .6, lag: .12, keys: [H(0, 'dual'), [.28, .42, 1.66, 0, 0, .05, 1, .2, -.04, -.14], [.52, .12, 1.96, .96, 0, 0, 1, -.35, .24, -.24], [.68, .12, 1.95, .92, 0, 0, 1, -.3, .22, -.23], H(1, 'dual')] },
  great1: { type: 'great', dur: 1.0, keys: [H(0, 'great'), [.3, .14, 2.72, .16, .05, .6, -.8, .15, -.08, -.04], [.44, .14, 2.74, .12, .05, .48, -.88, .15, -.1, -.03], [.58, .02, 1.95, .74, -.06, -.1, .99, -.1, .2, -.26], [.68, .02, 1.5, .66, -.06, -.62, .78, -.1, .28, -.36], [.8, .02, 1.5, .64, -.06, -.62, .78, -.1, .26, -.34], H(1, 'great')] },
  great2: { type: 'great', dur: 1.0, keys: [H(0, 'great'), [.32, .4, 2.0, .1, .9, .25, -.35, .7, -.03, -.14], [.44, .42, 2.0, .06, .85, .25, -.46, .76, -.04, -.16], [.6, .02, 1.88, .72, 0, 0, 1, -.1, .15, -.24], [.74, -.3, 1.86, .34, -.95, .05, .1, -.75, .1, -.22], H(1, 'great')] },
  hammer1: { type: 'hammer', dur: 1.15, keys: [H(0, 'hammer'), [.32, .16, 2.7, .12, .1, .7, -.7, .15, -.08, -.02], [.46, .14, 2.76, .06, .08, .45, -.9, .15, -.13, 0], [.6, .02, 1.95, .76, -.05, .05, 1, -.08, .2, -.26], [.68, .02, 1.38, .68, -.05, -.7, .71, -.1, .32, -.46], [.82, .02, 1.4, .66, -.05, -.68, .73, -.1, .3, -.43], H(1, 'hammer')] },
  hammer2: { type: 'hammer', dur: 1.05, keys: [H(0, 'hammer'), [.3, .44, 1.85, .0, .9, .0, -.44, .8, -.03, -.16], [.42, .45, 1.84, -.04, .8, -.02, -.6, .9, -.05, -.18], [.58, .02, 1.75, .74, -.05, .03, 1, -.15, .14, -.26], [.72, -.34, 1.85, .3, -.95, .15, -.2, -.85, .08, -.2], H(1, 'hammer')] },
  hammer3: { type: 'hammer', dur: 1.1, keys: [H(0, 'hammer'), [.34, .34, 1.42, .2, .35, -.75, -.55, .55, .08, -.36], [.45, .36, 1.4, .14, .35, -.7, -.62, .6, .08, -.4], [.6, .08, 1.9, .7, -.05, -.05, 1, -.15, .12, -.18], [.74, -.06, 2.5, .28, -.3, .9, -.1, -.4, -.08, -.02], H(1, 'hammer')] },
  cast1: { type: 'staff', dur: .8, keys: [H(0, 'staff'), [.3, .42, 2.0, .05, .05, .9, -.4, .3, -.06, -.1], [.55, .16, 2.06, .85, -.05, .35, .94, -.4, .2, -.2], [.72, .16, 2.05, .83, -.05, .36, .93, -.4, .18, -.2], H(1, 'staff')] },
  cast2: { type: 'staff', dur: 1.0, keys: [H(0, 'staff'), [.35, .38, 2.42, .4, 0, 1, .1, 0, -.04, .01], [.55, .36, 2.46, .42, 0, 1, .12, 0, -.05, .02], [.7, .22, 1.9, .66, -.05, .5, .86, -.2, .18, -.22], H(1, 'staff')] },
  shoot: { type: 'bow', dur: 1.35, keys: null }
};

/* monotone cubic: har key par rukta nahi, aur overshoot bhi nahi */
function curve(keys, t) {
  const n = keys.length; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h), u2 = u * u, u3 = u2 * u;
  const out = [];
  for (let c = 1; c < a.length; c++) {
    const slope = j => (keys[j + 1][c] - keys[j][c]) / (keys[j + 1][0] - keys[j][0]);
    const tangent = j => { if (j <= 0 || j >= n - 1) return 0; const p = slope(j - 1), q = slope(j); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
    out.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * tangent(i) + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * h * tangent(i + 1));
  }
  return out;
}

/* teer-kamaan: [t, baayan xyz, daayan xyz, ghumav, khinchav] */
const BOW_KEYS = [
  [0, -.46, 1.58, .26, .4, 1.5, .1, .15, 0],
  [.2, -.1, 2.2, .76, -.02, 2.15, .62, .85, 0],
  [.3, -.07, 2.29, .84, -.04, 2.27, .66, 1.0, 0],
  [.55, -.06, 2.32, .85, .06, 2.37, .14, 1.05, 1],
  [.7, -.06, 2.32, .85, .07, 2.375, .11, 1.05, 1],
  [.75, -.07, 2.29, .86, .2, 2.38, -.08, 1.05, 0],
  [.86, -.12, 2.14, .8, .3, 2.22, -.06, .9, 0],
  [1, -.46, 1.58, .26, .4, 1.5, .1, .15, 0]
];
export const RELEASE = .71;

export function createMotion(rig) {
  const K = rig.kit, B = K.B, bones = K.bones;
  const HIP = K.hipsRest, hipY0 = B.hpL.w[1];
  const LEG = (Math.hypot(...B.knL.l) + Math.hypot(...B.anL.l)) * .998;
  let time = 0, phase = 0, v = 0, pitch = 0, bank = 0, left = 0, sig = '', blendT = 1, blendDur = .2, run = 0;
  const offs = bones.map(() => [0, 0, 0, 1]); let hipOff = [0, 0, 0], spinOff = 0, spinNow = 0;
  const id = [0, 0, 0, 1];
  let hipNow = HIP.slice(), first = true;
  const held = { R: [0, 0, 1], L: [0, 0, 1] };
  function gripMatrix(k) {
    const m = B['wr' + k].world, x = k === 'R' ? .01 : -.01, z = held[k];
    const X = unit(cross([0, 1, 0], z)), Y = cross(z, X), o = new Float32Array(16);
    [X, Y, z, [x, -.12, .02]].forEach((c, j) => { for (let i = 0; i < 3; i++) o[j * 4 + i] = m[i] * c[0] + m[4 + i] * c[1] + m[8 + i] * c[2] + (j === 3 ? m[12 + i] : 0); });
    o[15] = 1; return o;
  }

  /* ----- pair ka raasta. p=0: edi zameen par lagti hai ----- */
  function step(p, s, stride, duty, r) {
    let z, lift = 0, pitch;
    if (p < duty) {                           // zameen par: barabar raftaar se peeche
      const u = p / duty;
      z = stride * (.5 - u);
      pitch = mix(-.2, 0, smooth(u / .22)) + mix(.62, .8, r) * smooth((u - .66) / .34);
    } else {                                  // hawa me: raftaar milti hui Hermite kurve
      const u = (p - duty) / (1 - duty), m = -stride / duty * (1 - duty), u2 = u * u, u3 = u2 * u;
      z = (2 * u3 - 3 * u2 + 1) * (-stride / 2) + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * (stride / 2) + (u3 - u2) * m;
      const hump = Math.sin(PI * Math.pow(u, mix(.9, .7, r)));
      lift = mix(.12, .4, r) * hump * hump * Math.min(1, stride * 1.6);
      pitch = mix(mix(.62, .8, r), -.2, smooth(u / .85)) + r * .5 * Math.sin(PI * u);
    }
    const k = Math.min(1, stride * 1.5);
    lift *= 1 + .08 * Math.sin(PI * clamp(p));
    return K.foot(s, s * mix(.17, .12, r), z - mix(0, .06, r), s * .05, lift, pitch * k);
  }

  const softMin = (a, b) => { const k = 320, m = Math.min(a, b); return m - Math.log(Math.exp(-k * (a - m)) + Math.exp(-k * (b - m))) / k; };

  /* ----- haath: pakad ki jagah + blade ki disha -> kalai IK ----- */
  const UP = Math.hypot(...B.elL.l), LOW = Math.hypot(...B.wrL.l);
  function grip(P, k, s, point, blade, pole) {
    blade = unit(blade);
    pole = pole || [s * .3, -1, -.35];                       // kohni neeche-peeche, bahar nahi
    const yaw = P.yaw || 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const S = [s * .236 * cy - .015 * sy, 2.2 + P.off[1], -s * .236 * sy - .015 * cy + P.off[2]];
    const flat = a => sub(a, mul(blade, dot(a, blade)));
    let f = [0, -.3, 1];
    for (let i = 0; i < 4; i++) {
      const at = sub(point, mul(unit(f), .12)), to = sub(at, S), n = unit(to);
      const d = clamp(Math.hypot(...to), Math.abs(UP - LOW) + .02, (UP + LOW) * .998), c = clamp((UP * UP + d * d - LOW * LOW) / (2 * UP * d), -1, 1);
      const side = unit(sub(pole, mul(n, dot(pole, n))));
      const fore = unit(sub(at, add(S, add(mul(n, UP * c), mul(side, UP * Math.sqrt(1 - c * c))))));
      let square = flat(fore); if (Math.hypot(...square) < .2) square = flat([0, -.7, .7]);
      f = lerp(unit(f), unit(lerp(fore, unit(square), .5)), .8);
    }
    f = unit(f);
    P.hands[k] = { at: sub(point, mul(f, .12)), f, n: unit(s > 0 ? cross(f, blade) : cross(blade, f)), pole };
    P.blade[k] = blade;
    fist(P.q, k, s);
  }
  function fist(q, k, s, a = 1) { q['fg' + k] = [0, 0, -s * 1.55 * a]; q['ft' + k] = [0, 0, -s * 1.7 * a]; q['th' + k] = [.25 * a, 0, s * .25 * a]; }

  function torso(P, yaw, fwd) {
    const q = P.q, a = (n, x, y) => { q[n][0] += x; q[n][1] += y; };
    a('hips', .04, yaw * .5); a('spine', fwd * .5, yaw * .25); a('chest', fwd * .4, yaw * .3);
    a('neck', 0, -yaw * .45); a('head', -fwd * .45, -yaw * .5);
  }

  /* ----- poori body ki target pose ----- */
  function build(inp) {
    const q = {}; for (const b of bones) q[b.name] = [0, 0, 0];
    const P = { q, off: [0, 0, 0], hands: {}, blade: {}, feet: null, spin: 0, yaw: 0 };
    const type = inp.weapon && inp.weapon !== 'none' ? inp.weapon : null;
    const clip = inp.action && CLIPS[inp.action.name];
    const m = smooth(v / .7), r = run, br = Math.sin(time * 1.8);
    const duty = mix(.6, .36, r), stride = mix(.8, 1.28, r) * clamp(v / 1.25);
    const pl = phase, pr = (phase + .5) % 1, c = Math.cos(pl * TAU);

    /* dhad */
    const sway = Math.sin(time * .55);
    q.chest[0] = br * .016; q.neck[0] = -br * .008;
    q.head[0] = Math.sin(time * .53) * .025; q.head[1] = (Math.sin(time * .37) * .09) * (1 - m);
    q.hips[1] = c * mix(.1, .15, r) * m; q.hips[2] = Math.sin(pl * TAU) * .045 * m;
    q.spine[1] = -c * .08 * m; q.spine[2] = -Math.sin(pl * TAU) * .028 * m; q.chest[1] = -c * mix(.11, .2, r) * m; q.head[1] += c * .06 * m; q.neck[1] = c * .04 * m;
    q.spine[0] += mix(.025, .13, r) * m; q.chest[0] += mix(.02, .12, r) * m; q.head[0] -= mix(.03, .2, r) * m; q.hips[0] = mix(.015, .07, r) * m;

    /* kulhe: chal me beech-kadam par upar, daud me beech-kadam par neeche */
    const bobPhase = Math.cos((pl - duty / 2) * TAU * 2);
    const bob = mix(-.006 + .012 * bobPhase, -.055 - .05 * bobPhase, r);
    P.off = [mix(sway * .028, -Math.cos((pl - duty / 2) * TAU) * mix(.04, .014, r), m), mix(-.004 - .003 * br, bob, m), 0];

    /* haath khaali: ulte pair ke saath jhoolna, kohni thodi der se */
    for (const [k, s, p] of [['L', -1, pl], ['R', 1, pr]]) {
      const a = Math.cos(p * TAU), late = Math.cos((p - .08) * TAU);
      q['sh' + k] = [mix(Math.sin(time * .9 + s) * .03, a * mix(.36, .95, r) + mix(.02, .14, r), m), -s * .12 * r * Math.max(0, -a), s * br * .016 - s * mix(.13, mix(.14, .19, r), m)];
      q['el' + k] = [mix(-.2, mix(-.34 - .2 * Math.max(0, -late), -1.45 - .3 * late, r), m), 0, 0];
      q['wr' + k] = [late * .09 * m, 0, -s * .05];
      fist(q, k, s, mix(.16, .75, r * m));
      q['th' + k] = [.05, 0, 0];
    }

    /* pair: khade hone ka stance <-> chalne ka raasta */
    const g = type ? GUARD[type] : null;
    const fight = type && type !== 'staff' && type !== 'bow' ? 1 : 0;
    const stand = {
      L: K.foot(-1, mix(-.21, -.22, fight), mix(.01, .13, fight), mix(-.1, -.04, fight)),
      R: K.foot(1, mix(.21, .23, fight), mix(-.02, -.13, fight), mix(.1, .24, fight))
    };
    const walk = { L: step(pl, -1, stride, duty, r), R: step(pr, 1, stride, duty, r) };
    P.feet = {};
    for (const k of ['L', 'R']) {
      const a = stand[k], b = walk[k];
      P.feet[k] = { p: lerp(a.p, b.p, m), yaw: mix(a.yaw, b.yaw, m), pitch: mix(a.pitch, b.pitch, m), pole: lerp(a.pole, b.pole, m) };
    }

    /* hathiyar */
    let yaw = 0, fwd = 0, dn = 0, bowDraw = 0;
    if (type === 'bow') {
      let w = null;
      if (clip && clip.type === 'bow') w = curve(BOW_KEYS, inp.action.t);
      if (w) {
        const off = [P.off[0], P.off[1], 0], aim = smooth((w[6] - .15) / .7);
        const L = add(w.slice(0, 3), off), R = add(w.slice(3, 6), off);
        P.yaw = yaw = w[6]; bowDraw = w[7]; dn = -.01;
        grip(P, 'L', -1, L, lerp(GUARD.bow.slice(3, 6), [0, 1, 0], aim), [-.9, -.45, -.1]);
        grip(P, 'R', 1, R, [-.2, .1, 1], [1, .05 * aim, -.5]);
        for (const k of ['L', 'R']) P.feet[k].p = lerp(P.feet[k].p, K.foot(k === 'L' ? -1 : 1, k === 'L' ? -.12 : .2, k === 'L' ? .28 : -.26).p, aim * (1 - m));
      } else {
        const cz = lerp(GUARD.bow.slice(0, 6), CARRY.bow, r * m);
        const swing = Math.cos(pl * TAU) * m * .08;
        grip(P, 'L', -1, add(cz.slice(0, 3), [P.off[0], P.off[1], -swing]), cz.slice(3), [-.6, -.2, -1]);
      }
    } else if (type) {
      let w = g.slice(), L = null;
      if (clip && clip.type === type) {
        w = curve(clip.keys, inp.action.t);
        if (type === 'dual') {           // baayan haath: wahi vaar aaine me, thoda baad
          const lag = clip.lag, t = inp.action.t;
          const u = lag ? clamp((t - lag) / (1 - lag)) : t;
          const o = curve(clip.keys, u); L = [-o[0], o[1], o[2], -o[3], o[4], o[5]];
        }
      } else {
        const carry = lerp(g.slice(0, 6), CARRY[type], (TWO_HAND[type] ? m : r * m));
        const swing = Math.cos(pr * TAU) * m * (TWO_HAND[type] ? .02 : mix(.09, .2, r));
        w = [carry[0], carry[1], carry[2] - swing, ...carry.slice(3), g[6] * (1 - m), 0, g[8] * (1 - m)];
        w[1] += br * .008;
      }
      if (clip && clip.type === type) {             // vaar me bhi sharir zyada na mude
        yaw = g[6] + (w[6] - g[6]) * .75; fwd = w[7] * .5; dn = g[8] + (w[8] - g[8]) * (type === 'hammer' || type === 'great' ? .4 : .15);
      } else { yaw = w[6]; fwd = w[7]; dn = w[8]; }
      P.yaw = yaw;
      const off = [P.off[0], P.off[1], fwd];
      grip(P, 'R', 1, add(w.slice(0, 3), off), w.slice(3, 6), lerp([.3, -1, -.35], [.55, -.45, .35], smooth((w[1] - 1.9) / .6)));
      if (type === 'dual') {
        const o = L || [-w[0], w[1], w[2] + Math.cos(pr * TAU) * m * .2, -w[3], w[4], w[5]];
        grip(P, 'L', -1, add(o.slice(0, 3), off), o.slice(3, 6));
      } else if (TWO_HAND[type]) {
        const blade = unit(w.slice(3, 6));
        grip(P, 'L', -1, add(add(w.slice(0, 3), off), mul(blade, -.22)), blade, [-.35, -1, -.2]);
      } else if (type !== 'staff') {
        const guard = lerp([-.27, 1.72, .36], [-.46, 1.7, .02], Math.abs(yaw) * .8);
        grip(P, 'L', -1, add(guard, off), [.1, .85, .5], [-.3, -1, -.35]);
        delete P.blade.L;
      }
    }
    if (type || v > 0) torso(P, yaw, fwd);
    P.off[2] += fwd * (1 - m * .7); P.off[1] += dn;

    /* ghutne kabhi poore seedhe/lock nahi: kulhe utne hi neeche */
    let lim = 9;
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const p = P.feet[k].p, dx = p[0] - (B['hp' + k].w[0] + P.off[0]), dz = p[2] - P.off[2];
      lim = Math.min(9, softMin(lim, p[1] + Math.sqrt(Math.max(.2, LEG * LEG - dx * dx - dz * dz)) - hipY0));
    }
    P.off[1] = softMin(P.off[1], lim);
    P.blink = (time % 3.7) < .12;
    P.draw = bowDraw;
    return P;
  }

  function solveTarget(P) {
    const tq = {}; for (const b of bones) tq[b.name] = K.quat(P.q[b.name]);
    const hip = add(HIP, P.off);
    K.clavicle(P, tq);
    // khaali / ek-haath wale vaar ke bahar baayan haath dheere se jhoolne par laut aata hai
    let fk = null;
    if (P.hands.L && P.leftW < 1) fk = ['clL', 'shL', 'elL', 'wrL'].map(n => [n, tq[n]]);
    if (P.feet || Object.keys(P.hands).length) K.solveIK(P, tq, hip);
    if (fk) for (const [n, q] of fk) tq[n] = K.slerp(q, tq[n], P.leftW);
    return { tq, hip };
  }

  /* wrist matrix ke hisaab se haath me pakad ki jagah */
  const gripPoint = (bone, x) => { const m = bone.world; return [0, 1, 2].map(i => m[i] * x + m[4 + i] * -.12 + m[8 + i] * .02 + m[12 + i]); };

  /**
   * inp: { speed (rig units/sec; chal ~1.5, daud ~5), weapon: type|null, action: {name, t:0..1, id}|null,
   *        body: {name:'jump'|'kick'|'flip'|..., e: seconds, id}|null }
   */
  function update(dt, inp) {
    dt = Math.min(dt, .05); time += dt;
    const prevV = v;
    v += ((inp.speed || 0) - v) * (1 - Math.exp(-dt * 6));
    if (v < .02 && !inp.speed) v = 0;
    run += (smooth((v - 1.8) / 2.4) - run) * (1 - Math.exp(-dt * 10));
    const duty = mix(.6, .36, run), stride = mix(.8, 1.28, run) * clamp(v / 1.25);
    const period = v > 0 ? clamp(stride / (duty * v), mix(.8, .46, run), 1.15) : 1;
    if (v > 0) phase = (phase + dt / period) % 1;
    const ground = v > 0 ? stride / (duty * period) : 0;   // zameen itni tez chale to pair nahi phisalte

    // raftaar badhane par aage jhukna, mudte waqt andar ki taraf
    pitch += (clamp(((inp.speed || 0) - prevV) * .035, -.09, .12) - pitch) * (1 - Math.exp(-dt * 7));
    bank += (clamp((inp.turn || 0) * v * .014, -.14, .14) - bank) * (1 - Math.exp(-dt * 8));

    const type = inp.weapon || 'none';
    const inBody = inp.body && inp.body.name;
    const nextSig = inBody ? 'b:' + inp.body.name + inp.body.id : type + (inp.action ? ':' + inp.action.name + inp.action.id : '');
    const oneHand = type === 'sword' || type === 'dagger';
    const wantLeft = inp.action ? 1 : oneHand ? 1 - smooth(v / .7) : TWO_HAND[type] ? 1 - smooth(v / .7) : 1;
    left += (wantLeft - left) * (1 - Math.exp(-dt * 12)); if (first) left = wantLeft;

    let P;
    if (inBody) {
      P = K.pose(inp.body.name, inp.body.e, inp.body.e);
      // non-IK pose me pair ke jodo se hi kaam chalta hai
      if (!P.ik) P.feet = null;
    } else P = build(inp);
    P.leftW = left;
    if (!inBody) { P.q.spine[0] += pitch * .6; P.q.chest[0] += pitch * .4; P.q.head[0] -= pitch * .7; P.q.spine[2] += bank * .6; P.q.chest[2] += bank * .4; P.q.head[2] -= bank * .7; }
    const { tq, hip } = solveTarget(P);
    const spin = P.spin || 0;

    // inertial blend: badlaav ke pal ka antar nikaal ke dheere-dheere khatam karo
    if (nextSig !== sig) {
      blendDur = inBody ? .18 : inp.action ? .12 : .3;
      bones.forEach((b, i) => { offs[i] = first ? [0, 0, 0, 1] : K.qm(b.q, K.qc(tq[b.name])); });
      hipOff = first ? [0, 0, 0] : sub(hipNow, hip);
      spinOff = first ? 0 : Math.atan2(Math.sin(spinNow - spin), Math.cos(spinNow - spin));
      blendT = 0; sig = nextSig; first = false;
    }
    blendT = Math.min(1, blendT + dt / blendDur);
    const w = 1 - blendT * blendT * blendT * (blendT * (blendT * 6 - 15) + 10);
    bones.forEach((b, i) => {
      if (/^lid/.test(b.name)) return;
      b.q = w > 0 ? K.qm(K.slerp(id, offs[i], w), tq[b.name]) : tq[b.name];
    });
    hipNow = add(hip, mul(hipOff, w)); spinNow = spin + spinOff * w;
    const shut = P.blink || P.q.lids;
    B.lidL.q = K.quat([shut ? 1 : 0, 0, 0]); B.lidR.q = B.lidL.q.slice();
    B.hips.l = hipNow.slice();
    K.root(spinNow, hipNow[1]);
    K.solve(dt || .001);

    const grips = {};
    for (const k of ['R', 'L']) {
      const want = P.blade?.[k], m = B['wr' + k].world;
      const local = want ? unit([0, 4, 8].map(c => m[c] * want[0] + m[c + 1] * want[1] + m[c + 2] * want[2])) : [0, 0, 1];
      held[k] = unit(lerp(held[k], local, 1 - Math.exp(-dt * 22)));
      grips[k] = gripMatrix(k);
    }
    let bow = null;
    if (type === 'bow') {
      const drawing = inp.action && CLIPS[inp.action.name]?.type === 'bow' && !inBody;
      const at = gripPoint(B.wrL, -.01), m = grips.L, t = drawing ? inp.action.t : 0;
      // khinchte waqt kaman seedhi aur nishane par; warna haath ke saath
      const aim = drawing ? smooth(t / .22) * (1 - smooth((t - .8) / .2)) : 0;
      const up = unit(lerp([m[8], m[9], m[10]], [0, 1, 0], aim));
      let fwd = unit(lerp(unit([m[4], m[5], m[6]]), [0, 0, 1], aim));
      fwd = unit(sub(fwd, mul(up, dot(fwd, up))));
      const rest = add(at, mul(fwd, -.22)), hand = gripPoint(B.wrR, .01);
      const pull = drawing && t > .27 && t < RELEASE;
      bow = { at, up, fwd, nock: pull ? lerp(rest, hand, smooth((t - .27) / .08)) : rest, arrow: drawing && t > .2 && t < RELEASE };
    }
    return { ground, speed: v, bow, grips };
  }
  return { update, get phase() { return phase; } };
}
