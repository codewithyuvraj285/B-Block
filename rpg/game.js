// Level 1 gameplay layer: guild, NPCs, monsters, herbs, markers and UI on top of the existing game.
import * as THREE from 'three';
import * as R from './core.js';

export function createRPG(ctx) {
  const { scene, world, player, heightAt, blocked, houses, bag, toast, storage, setRunning, isRunning } = ctx;
  const $ = id => document.getElementById(id);
  const A = R.AREAS;
  let S = R.loadState(storage);
  const isNew = !S;
  if (isNew) { S = R.fresh(); bag.startKit(); }

  const save = () => { S.pos = { x: player.position.x, z: player.position.z }; R.saveState(storage, S); bag.save(); };
  const base = () => R.BASE[S.level];
  const stats = () => { const e = bag.gear(); return { maxHP: base().hp + e.hp, attack: base().atk + e.damage, defence: base().def + e.defence, maxStamina: base().stamina }; };

  /* ---------- guild: placed in the village, clear of the existing houses ---------- */
  const spot = (() => {
    for (let ring = 0; ring < 90; ring += 6) for (let k = 0; k < 16; k++) {
      const x = A.guild.x + Math.cos(k * Math.PI / 8) * ring, z = A.guild.z + Math.sin(k * Math.PI / 8) * ring;
      if (houses.every(([hx, hz]) => Math.hypot(hx - x, hz - z) > 36)) return { x, z };
    }
    return { x: A.guild.x, z: A.guild.z };
  })();
  A.guild.x = spot.x; A.guild.z = spot.z;

  const M = {};
  const mat = c => M[c] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .9 });
  const mesh = (par, geo, color, x, y, z) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const box = (p, x, y, z, sx, sy, sz, c) => mesh(p, new THREE.BoxGeometry(sx, sy, sz), c, x, y, z);
  const ball = (p, x, y, z, r, c) => mesh(p, new THREE.SphereGeometry(r, 10, 8), c, x, y, z);

  function label(text, color = '#ffe9b0', w = 14) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
    const g = cv.getContext('2d'); g.fillStyle = '#0b0d18cc'; g.fillRect(0, 0, 512, 96); g.fillStyle = color; g.font = 'bold 44px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(w, w * 96 / 512, 1); return s;
  }
  const addLabel = (par, text, y, color, w) => { const s = label(text, color, w); s.position.y = y; par.add(s); return s; };

  function person(x, z, tunic, hair, name) {
    const g = new THREE.Group();
    box(g, -.8, 1.8, 0, 1.1, 3.6, 1.2, 0x2b2b38); box(g, .8, 1.8, 0, 1.1, 3.6, 1.2, 0x2b2b38);
    mesh(g, new THREE.CylinderGeometry(1.3, 2, 4.4, 10), tunic, 0, 5.6, 0);
    ball(g, 0, 9.1, 0, 1.25, 0xd6a184); ball(g, 0, 9.55, -.3, 1.35, hair);
    box(g, -2, 5.8, 0, .8, 3.6, .9, tunic); box(g, 2, 5.8, 0, .8, 3.6, .9, tunic);
    addLabel(g, name, 12.6, '#ffffff', 9);
    g.position.set(x, heightAt(x, z), z); g.rotation.y = Math.PI; scene.add(g); world.track(g); return g;
  }

  const hall = new THREE.Group(), gy = heightAt(spot.x, spot.z);
  hall.position.set(spot.x, gy, spot.z); scene.add(hall); world.track(hall);
  box(hall, 0, -2.9, 0, 46, 6, 30, 0x6f665c);                 // stone floor
  box(hall, 0, 9, 14, 46, 18, 1.5, 0xc9b89a);                // back wall
  for (const x of [-22, -8, 8, 22]) box(hall, x, 9, 6, 1.2, 18, 1.2, 0x4a3123);
  box(hall, 0, 19, 10, 50, 1.6, 12, 0x7a2f28);               // roof over the back half only, so the camera sees inside
  box(hall, 0, 2.2, 4, 13, 4, 3, 0x6b442c); box(hall, 0, 4.4, 4, 14, .5, 3.8, 0x9a6a40); // reception counter
  box(hall, -16, 7, 12.8, 11, 7.5, .5, 0x5a3b25);            // mission board
  for (const [i, c] of [0xe8dcc0, 0xf1e6c8, 0xdfd0aa].entries()) box(hall, -19.4 + i * 3.4, 7, 12.4, 2.7, 3.8, .2, c);
  box(hall, 16, 2.2, 7, 10, 3.6, 3, 0x5a3b25);               // shop stall
  for (let i = 0; i < 4; i++) ball(hall, 13 + i * 2, 4.7, 7, .7, [0xd83a4a, 0x3a8ad8, 0x48b86a, 0xd8a23a][i]);
  addLabel(hall, 'ADVENTURER GUILD', 24, '#ffd166', 30);
  const at = (dx, dz) => ({ x: spot.x + dx, z: spot.z + dz });
  person(spot.x, spot.z + 8, 0x7b4aa8, 0xc9783a, 'Lyra · Receptionist');
  person(spot.x + 16, spot.z + 11, 0x3f6e4a, 0x3b2a1a, 'Bram · Shop');
  const elder = at(-45, -28), child = at(48, -22);
  person(elder.x, elder.z, 0x6a5a48, 0xdddddd, 'Old Tomas');
  person(child.x, child.z, 0xa8603f, 0x5a3318, 'Mira');

  /* ---------- area signposts and mission beacons ---------- */
  const beacons = {};
  for (const [id, a] of Object.entries(A)) {
    const y = heightAt(a.x, a.z);
    if (id !== 'guild') {
      const post = new THREE.Group(); post.position.set(a.x, y, a.z); scene.add(post); world.track(post);
      box(post, 0, 4, 0, .8, 8, .8, 0x4a3123); addLabel(post, a.name.toUpperCase(), 10, a.color, 18);
    }
    const b = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 160, 8, 1, true), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
    b.position.set(a.x, y + 90, a.z); b.visible = false; scene.add(b); beacons[id] = b;
  }

  /* ---------- monsters ---------- */
  const monsters = [];
  function makeMonster(type, x, z) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    if (type === 'goblin') {
      ball(body, 0, 3.8, 0, 2, 0x6f4b32); ball(body, 0, 6.7, .2, 1.8, 0x6e9b45);
      for (const s of [-1, 1]) {
        const ear = mesh(body, new THREE.ConeGeometry(.55, 2.4, 6), 0x6e9b45, s * 2.1, 7, 0); ear.rotation.z = -s * 1.35;
        ball(body, s * .65, 7, 1.75, .28, 0xffd23a); box(body, s * .9, 1.2, 0, .9, 2.6, 1, 0x4f7032); box(body, s * 2.3, 4, .3, .7, 2.8, .8, 0x6e9b45);
      }
      const club = mesh(body, new THREE.CylinderGeometry(.75, .3, 4.4, 7), 0x4a3123, 2.6, 3.8, 1.6); club.rotation.x = .9;
    } else {
      const m = new THREE.MeshStandardMaterial({ color: 0x3fc7e8, emissive: 0x0b4a66, roughness: .2, transparent: true, opacity: .82 });
      const blob = new THREE.Mesh(new THREE.SphereGeometry(3, 14, 10), m); blob.scale.y = .75; blob.position.y = 2.2; blob.castShadow = true; body.add(blob);
      for (const s of [-1, 1]) ball(body, s * .9, 2.8, 2.7, .42, 0x08131c);
    }
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(5, .55), new THREE.MeshBasicMaterial({ color: 0xff5050 })); bar.position.y = type === 'goblin' ? 10.2 : 6.4; g.add(bar);
    scene.add(g); world.track(g);
    const m = { type, def: R.MONSTER[type], g, body, bar, home: { x, z }, x, z, hp: R.MONSTER[type].hp, state: 'idle', t: 0, cd: 0, flash: 0, phase: monsters.length * 1.7 };
    g.position.set(x, heightAt(x, z), z); monsters.push(m);
  }
  [[-38, -10], [30, -30], [5, 40], [-55, 45], [55, 25]].forEach(([dx, dz]) => makeMonster('goblin', A.goblin.x + dx, A.goblin.z + dz));
  [[-40, -20], [25, -35], [40, 20], [-20, 40], [0, -60], [-60, 25], [60, -30]].forEach(([dx, dz]) => makeMonster('slime', A.slime.x + dx, A.slime.z + dz));

  function updateMonster(m, dt) {
    const d = m.def;
    m.t += dt; m.cd = Math.max(0, m.cd - dt); m.flash = Math.max(0, m.flash - dt);
    if (m.state === 'dead') {
      // death animation: topple / melt, then respawn so the area stays playable
      const k = Math.min(1, m.t / .7);
      if (m.type === 'goblin') m.body.rotation.x = -k * Math.PI / 2; else m.body.scale.set(1 + k * .6, 1 - k * .92, 1 + k * .6);
      if (m.t > 2) m.g.visible = false;
      if (m.t > 30 && Math.hypot(player.position.x - m.home.x, player.position.z - m.home.z) > 60) {
        Object.assign(m, { x: m.home.x, z: m.home.z, hp: d.hp, state: 'idle', t: 0 });
        m.g.visible = true; m.bar.visible = true; m.bar.scale.x = 1; m.body.rotation.set(0, 0, 0); m.body.scale.set(1, 1, 1);
      }
      return;
    }
    const dx = player.position.x - m.x, dz = player.position.z - m.z, dist = Math.hypot(dx, dz);
    const fromHome = Math.hypot(m.x - m.home.x, m.z - m.home.z);
    let mx = 0, mz = 0;
    if (m.state === 'windup') {                // telegraphed attack: step away to dodge
      m.body.position.z = -Math.sin(Math.min(1, m.t / d.windup) * Math.PI / 2) * 1.2;
      if (m.t >= d.windup) {
        m.state = 'idle'; m.cd = d.cooldown; m.body.position.z = 1.8;
        if (dist < d.reach + 3) hurt(d.atk, d.name);
      }
    } else {
      m.body.position.z *= Math.pow(.001, dt);
      if (dist < d.detect && fromHome < 130) {
        if (dist > d.reach) { mx = dx / dist; mz = dz / dist; }
        else if (m.cd <= 0) { m.state = 'windup'; m.t = 0; }
        m.g.rotation.y = Math.atan2(dx, dz);
      } else {
        const tx = m.home.x + Math.cos(m.t * .25 + m.phase) * 14 - m.x, tz = m.home.z + Math.sin(m.t * .25 + m.phase) * 14 - m.z, l = Math.hypot(tx, tz);
        if (l > 2) { mx = tx / l * .35; mz = tz / l * .35; m.g.rotation.y = Math.atan2(tx, tz); }
        if (fromHome > 40) m.hp = d.hp;
      }
    }
    const nx = m.x + mx * d.speed * dt, nz = m.z + mz * d.speed * dt;
    if (!blocked(nx, nz)) { m.x = nx; m.z = nz; }
    const moving = mx || mz;
    m.g.position.set(m.x, heightAt(m.x, m.z), m.z);
    m.body.position.y = moving ? Math.abs(Math.sin(performance.now() * .009 + m.phase)) * (m.type === 'slime' ? 1.6 : .5) : 0;
    if (m.type === 'slime') m.body.scale.y = 1 + Math.sin(performance.now() * .006 + m.phase) * .08;
    m.bar.scale.x = Math.max(.001, m.hp / d.hp); m.bar.quaternion.copy(ctx.camera.quaternion).premultiply(m.g.quaternion.clone().invert());
    m.g.scale.setScalar(m.flash > 0 ? 1.12 : 1);
  }

  /* ---------- herbs ---------- */
  const herbs = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, q = 14 + (i * 17) % 55, x = A.herbs.x + Math.cos(a) * q, z = A.herbs.z + Math.sin(a) * q, g = new THREE.Group();
    for (let k = 0; k < 5; k++) { const leaf = mesh(g, new THREE.ConeGeometry(.5, 2.6, 5), 0x45c46a, Math.cos(k * 1.26) * .8, 1.2, Math.sin(k * 1.26) * .8); leaf.rotation.set(Math.sin(k * 1.26) * .5, 0, -Math.cos(k * 1.26) * .5); }
    const bud = new THREE.Mesh(new THREE.IcosahedronGeometry(.8, 0), new THREE.MeshStandardMaterial({ color: 0xbaffc9, emissive: 0x4dff88, emissiveIntensity: 1.5 })); bud.position.y = 3; g.add(bud);
    g.position.set(x, heightAt(x, z), z); scene.add(g); world.track(g); herbs.push({ g, x, z, wait: 0 });
  }

  /* ---------- combat ---------- */
  let invul = 0, hurtFlash = 0;
  function hurt(atk, who) {
    if (invul > 0 || !isRunning()) return;
    const n = R.damage(atk, stats().defence);
    S.hp = Math.max(0, S.hp - n); invul = .6; hurtFlash = .25; toast(`${who} hits you  -${n} HP`);
    ctx.onAnim?.(S.hp <= 0 ? 'die' : 'hurt');
    if (S.hp <= 0) {
      player.position.set(spot.x, gy, spot.z - 18); S.hp = stats().maxHP; save();
      dialogue('You collapsed…', 'The villagers carried you back to the Guild. Your items and mission progress are safe.');
    }
  }
  function attack(face, range) {
    let hit = false;
    for (const m of monsters) {
      if (m.state === 'dead') continue;
      const dx = m.x - player.position.x, dz = m.z - player.position.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - face;
      if (d > range || (d > 5 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 1.15)) continue;
      const n = R.damage(stats().attack, m.def.def);
      m.hp -= n; m.flash = .12; hit = true;
      const k = d || 1; if (!blocked(m.x + dx / k * 3, m.z + dz / k * 3)) { m.x += dx / k * 3; m.z += dz / k * 3; }
      if (m.hp <= 0) { m.state = 'dead'; m.t = 0; m.bar.visible = false; bag.add(m.def.drop, 1); save(); }
      else toast(`${m.def.name}  -${n}`);
    }
    return hit;
  }

  /* ---------- modal window ---------- */
  let modalOpen = false;
  function close() { modalOpen = false; $('rpgModal').classList.remove('open'); }
  function modal(title, text, buttons = [], rows = []) {
    modalOpen = true; ctx.releaseKeys();
    $('rpgTitle').textContent = title; $('rpgText').textContent = text;
    const list = $('rpgRows'); list.innerHTML = '';
    for (const r of rows) {
      const el = document.createElement('div'); el.className = 'rpgRow';
      const info = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
      b.textContent = r.name; s.textContent = r.info || ''; info.append(b, s); el.append(info);
      if (r.action) { const btn = document.createElement('button'); btn.textContent = r.action; btn.disabled = !!r.disabled; btn.onclick = r.run; el.append(btn); }
      list.append(el);
    }
    const bar = $('rpgButtons'); bar.innerHTML = '';
    for (const [name, fn] of [...buttons, ['Close', close]]) { const btn = document.createElement('button'); btn.textContent = name; btn.onclick = fn; bar.append(btn); }
    $('rpgModal').classList.add('open');
  }
  const dialogue = (who, text, buttons) => modal(who, text, buttons);

  const profileRows = () => {
    const s = stats();
    return [['Adventurer Level', S.level], ['Rank', 'F'], ['HP', `${Math.ceil(S.hp)} / ${s.maxHP}`], ['Attack', s.attack], ['Defense', s.defence], ['Stamina', s.maxStamina], ['Guild Points', S.gp], ['Weapon', bag.weaponName()]].map(([k, v]) => ({ name: `${k}: ${v}` }));
  };

  function reception() {
    if (!S.registered) return dialogue('Lyra · Receptionist', 'Welcome to the Adventurer Guild! I have not seen you before. Would you like to register?', [['Register', () => {
      S.registered = true; save();
      modal('Adventurer Card', 'Registration complete.', [['Continue', () => dialogue('Lyra · Receptionist', '"You are currently a Beginner Adventurer. You should choose missions according to your current strength." We have three: Goblin Hunting, Slime Hunting and Medical Herbs Collection. Take any of them whenever you like, or just explore.', [['Show missions', board]])]], profileRows());
    }]]);
    const turnIn = Object.keys(R.MISSIONS).filter(id => R.ready(S, bag, id));
    dialogue('Lyra · Receptionist', turnIn.length ? 'You have everything for a mission. Shall I take your items?' : 'Welcome back. Choose missions according to your current strength.',
      [...turnIn.map(id => [`Submit: ${R.MISSIONS[id].title}`, () => turnInMission(id)]), ['Missions', board], ['My card', () => modal('Adventurer Card', '', [], profileRows())]]);
  }
  function turnInMission(id) {
    const r = R.submit(S, bag, id);
    if (!r.ok) return dialogue('Lyra · Receptionist', r.msg);
    if (r.levelUp) levelUp();
    save();
    ctx.onAnim?.('reward'); dialogue('Lyra · Receptionist', `Well done! ${r.reward} Guild Points have been added to your card.` + (r.levelUp ? ' You are now Level 2, and Level 2 missions are open on the board.' : ''), [['Visit shop', shop]]);
  }
  function levelUp() {
    localStorage.setItem('shadowRebirthLevel2Unlocked', 'yes');
    const b = $('rpgLevelUp'); b.classList.add('show'); setTimeout(() => b.classList.remove('show'), 3500);
  }
  function board() {
    const rows = Object.entries(R.MISSIONS).map(([id, m]) => {
      const p = R.progress(S, bag, id), done = p.state === 'done';
      return {
        name: `${m.title} · ${m.reward} GP`, info: `${A[m.area].name} · Difficulty: ${m.difficulty} · ${done ? 'Completed' : `${p.have}/${p.need}`}`,
        action: done ? 'Done' : p.state === 'active' ? 'Accepted' : 'Accept', disabled: p.state !== 'open',
        run: () => { const err = R.accept(S, id); if (err) return toast(err); save(); board(); }
      };
    });
    if (S.level >= 2) rows.push({ name: 'Level 2 · Hollow Ruins', info: 'Next chapter. Optional: Level 1 stays open.', action: 'Travel', run: () => { save(); location.href = 'levels/level-2.html'; } });
    else rows.push({ name: 'Level 2 missions', info: 'Locked: complete any one Level 1 mission.' });
    modal('Mission Board', S.registered ? 'Pick any mission, in any order.' : 'Register at the reception to accept missions.', [], rows);
  }
  function shop(msg) {
    modal('Guild Shop', `${typeof msg === 'string' ? msg + ' ' : ''}Your Guild Points: ${S.gp}`, [], R.SHOP.map(i => {
      const owned = i.once && S.purchased.includes(i.key);
      return { name: i.name, info: `${i.price} Guild Points${!owned && S.gp < i.price ? ' · not enough points' : ''}`, action: owned ? 'Owned' : 'Buy', disabled: owned || S.gp < i.price, run: () => { const r = R.buy(S, bag, i.key); save(); shop(r.msg); } };
    }));
  }

  /* ---------- interaction ---------- */
  const talk = (name, text) => () => dialogue(name, text);
  const points = [
    { ...at(0, -2), r: 13, text: 'Talk to Lyra', run: reception },
    { ...at(-16, 5), r: 11, text: 'Read Mission Board', run: board },
    { ...at(16, 1), r: 11, text: 'Open Guild Shop', run: () => S.registered ? shop() : dialogue('Bram', 'Members only, friend. Register with Lyra first.') },
    { ...elder, r: 12, text: 'Talk to Old Tomas', run: talk('Old Tomas', 'Goblins lurk in the forest to the south-west of the old road. They hit hard, so keep moving when they raise their clubs.') },
    { ...child, r: 12, text: 'Talk to Mira', run: talk('Mira', 'Slimes bounce around the eastern meadow. Healing herbs glow in Greenwood Forest, past the lake.') }
  ];
  let near = null;
  function findNear() {
    let best = null, bd = 1e9;
    const test = (p, r) => { const d = Math.hypot(player.position.x - p.x, player.position.z - p.z); if (d < r && d < bd) { best = p; bd = d; } };
    for (const p of points) test(p, p.r);
    for (const h of herbs) if (h.wait <= 0) test({ x: h.x, z: h.z, text: 'Pick Medical Herb', run: () => { h.wait = 60; h.g.visible = false; bag.add('medical_herb', 1); save(); } }, 9);
    return best;
  }
  function interact() { if (modalOpen) return close(); if (near && isRunning()) { ctx.onAnim?.(/^talk/i.test(near.text) ? 'talk' : 'use'); near.run(); } }

  /* ---------- HUD ---------- */
  let hudTimer = 0, lastHTML = '';
  function hud(dt) {
    hurtFlash = Math.max(0, hurtFlash - dt); $('rpgHurt').style.opacity = hurtFlash * 2;
    near = modalOpen ? null : findNear();
    const prompt = $('rpgPrompt'); prompt.style.display = near ? 'block' : 'none'; if (near) prompt.textContent = `[E] ${near.text}`;
    if ((hudTimer -= dt) > 0) return; hudTimer = .2;
    const s = stats(); S.hp = Math.min(S.hp, s.maxHP);
    $('lvl').textContent = S.level; $('hpbar').style.width = S.hp / s.maxHP * 100 + '%'; $('hptext').textContent = `${Math.ceil(S.hp)} / ${s.maxHP} HP`;
    $('xpbar').style.width = S.stamina / s.maxStamina * 100 + '%'; $('xptext').textContent = `${Math.floor(S.stamina)} / ${s.maxStamina}`; $('rpgGP').textContent = S.gp;
    const away = a => Math.round(Math.hypot(player.position.x - a.x, player.position.z - a.z));
    const lines = Object.entries(R.MISSIONS).filter(([id]) => S.missions[id].state === 'active').map(([id, m]) => {
      const p = R.progress(S, bag, id), ok = p.have >= p.need;
      return `${m.title}: ${p.have}/${p.need} · ${ok ? 'return to Guild ' + away(A.guild) + 'm' : away(A[m.area]) + 'm'}`;
    });
    const html = !S.registered ? `<b>FIND THE TOWN</b><br>Adventurer Guild: ${away(A.guild)}m` : lines.length ? `<b>MISSIONS</b><br>${lines.join('<br>')}` : `<b>FREE EXPLORATION</b><br>${S.level > 1 ? 'Level 2 unlocked. ' : ''}Visit the Mission Board any time.`;
    if (html !== lastHTML) $('objective').innerHTML = lastHTML = html;
    for (const id of Object.keys(A)) beacons[id].visible = id === 'guild'
      ? !S.registered || Object.keys(R.MISSIONS).some(k => R.ready(S, bag, k))
      : Object.entries(R.MISSIONS).some(([k, m]) => m.area === id && S.missions[k].state === 'active' && !R.ready(S, bag, k));
    let region = 'FRONTIER WILDS';
    for (const a of Object.values(A)) if (Math.hypot(player.position.x - a.x, player.position.z - a.z) < a.r + 30) region = a.name.toUpperCase();
    if (region === 'FRONTIER WILDS' && away({ x: -570, z: 170 }) < 170) region = 'STARTING TOWN';
    $('region').textContent = region;
  }
  function drawMarkers(c, X, Z, full) {
    for (const [id, a] of Object.entries(A)) {
      const marked = beacons[id].visible;
      c.fillStyle = a.color; c.strokeStyle = a.color; c.lineWidth = 2;
      c.beginPath(); c.arc(X(a.x), Z(a.z), full ? 7 : 4, 0, 7); c.fill();
      if (marked) { c.beginPath(); c.arc(X(a.x), Z(a.z), full ? 15 : 9, 0, 7); c.stroke(); }
      if (full) { c.font = 'bold 17px system-ui'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#000b'; c.strokeText(a.name, X(a.x), Z(a.z) - 20); c.fillText(a.name, X(a.x), Z(a.z) - 20); }
    }
  }

  let autosave = 0;
  function update(dt, { moving, dashing }) {
    invul = Math.max(0, invul - dt);
    const s = stats();
    S.stamina = Math.min(s.maxStamina, S.stamina + dt * (dashing ? 0 : moving ? 12 : 22));
    // resting at the guild slowly heals, so a player with no potions is never stuck
    if (Math.hypot(player.position.x - spot.x, player.position.z - spot.z) < 45) S.hp = Math.min(s.maxHP, S.hp + dt * 8);
    for (const m of monsters) updateMonster(m, dt);
    for (const h of herbs) if (h.wait > 0 && (h.wait -= dt) <= 0) h.g.visible = true;
    if ((autosave += dt) > 3) { autosave = 0; save(); }
  }

  function start() {
    if (!S.intro) {
      S.intro = true; save();
      dialogue('???', 'You wake up on soft grass under an unfamiliar sky. No armour, no potions — only a basic dagger. Somewhere to the east you can see the roofs of a small town. (Follow the golden light to the Adventurer Guild.)');
    }
  }
  player.position.set(S.pos.x, heightAt(S.pos.x, S.pos.z), S.pos.z);
  addEventListener('pagehide', save);

  return {
    update, hud, attack, interact, start, drawMarkers, save, close, stats, monsters,
    get state() { return S; },
    get busy() { return modalOpen; },
    useStamina(n) { if (S.stamina < n) return false; S.stamina -= n; return true; },
    heal(n) { const max = stats().maxHP; if (S.hp >= max) return false; S.hp = Math.min(max, S.hp + n); return true; },
    reset() { storage.removeItem(R.RPG_KEY); }
  };
}
