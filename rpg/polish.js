// Intro cinematic, area reveals, character page, sound, dagger.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function createFX({ scene, getState, camera, player, hero, isRunning, setRunning, releaseKeys, getFace }) {
  const css = document.createElement('style');
  css.textContent = `#cine{position:fixed;inset:0;z-index:60;display:none;pointer-events:none;color:#efe7ff;text-align:center;font:600 18px Georgia,serif}
#cine i{position:absolute;left:0;right:0;height:11vh;background:#000}#cine i:first-child{top:0}#cine i:nth-child(2){bottom:0}
#cine em{position:absolute;inset:0;background:#000}#cine p{position:absolute;bottom:13vh;left:16px;right:16px;margin:0;text-shadow:0 2px 8px #000}
#cine button{position:absolute;right:12px;top:2vh;pointer-events:auto;padding:6px 14px}
#pauseBtn{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:30;display:none;padding:8px 16px}
#charPage{position:fixed;inset:0;z-index:70;background:#08060f}#charPage iframe{width:100%;height:100%;border:0}
#charPage button{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);padding:10px 24px}`;
  css.textContent += `#rpgModal{background:#05030caa}
#rpgModal>*,#pairBox>*,#levelComplete>*{animation:pop .25s cubic-bezier(.2,1.3,.4,1);border:2px solid #a78bfa88!important;border-radius:18px!important;box-shadow:0 18px 50px #000b}
#rpgModal button,#levelComplete button,#charPage button{border-radius:999px;min-height:44px;transition:transform .1s}
#rpgModal button:active,#levelComplete button:active{transform:scale(.95)}
#inventoryPanel{animation:fade .2s}@keyframes pop{from{transform:translateY(24px) scale(.92);opacity:0}}@keyframes fade{from{opacity:0}}`;
  document.head.appendChild(css);
  const add = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
  const cine = add('div', 'cine', '<em></em><i></i><i></i><p></p><button>Skip</button>');
  const veil = cine.querySelector('em'), text = cine.querySelector('p'), pauseBtn = add('button', 'pauseBtn', '⏸ Character');

  /* sound: synthesised, no files */
  let ac, noise;
  const audio = () => {
    if (!ac) {
      ac = new AudioContext();
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      const wind = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      wind.buffer = noise; wind.loop = true; f.frequency.value = 320; g.gain.value = .035;
      wind.connect(f).connect(g).connect(ac.destination); wind.start();
    }
    ac.resume();
  };
  const env = (node, vol, dur, src = node) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); node.connect(g).connect(ac.destination); src.start(t); src.stop(t + dur); };
  const tone = (from, to, dur, vol, type = 'sine') => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, ac.currentTime); o.frequency.exponentialRampToValueAtTime(to, ac.currentTime + dur); env(o, vol, dur); };
  const hiss = (freq, dur, vol) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; s.connect(f); env(f, vol, dur, s); };
  const SOUNDS = {
    swing: () => hiss(1800, .18, .35), hit: () => { tone(180, 50, .18, .4, 'square'); hiss(3500, .08, .3); },
    hurt: () => tone(260, 90, .3, .3, 'sawtooth'), step: () => hiss(220, .09, .25), dash: () => hiss(700, .25, .3),
    jump: () => tone(200, 520, .22, .18, 'triangle'), potion: () => { tone(400, 900, .35, .15); hiss(1200, .3, .12); },
    reward: () => [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, f, .35, .14, 'triangle'), i * 110)),
    bird: () => { const f = 2200 + Math.random() * 900; tone(f, f * 1.3, .09, .05); setTimeout(() => tone(f * 1.2, f, .12, .04), 130); },
    click: () => tone(700, 500, .06, .12), reveal: () => { tone(55, 110, 3, .3, 'sawtooth'); tone(220, 330, 2.5, .12); }, wake: () => tone(440, 880, .9, .15)
  };
  const sfx = name => { if (ac) SOUNDS[name](); };
  addEventListener('pointerdown', e => { audio(); if (e.target.closest('button')) sfx('click'); });
  addEventListener('keydown', audio);

  /* dagger */
  let model;
  try {
    const src = (await new GLTFLoader().loadAsync(new URL('./dagger.glb', import.meta.url).href)).scene;
    const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const axis = ['x', 'y', 'z'].reduce((a, b) => size[a] > size[b] ? a : b);
    src.position.sub(mid);
    model = new THREE.Group(); model.add(src);
    const dir = new THREE.Vector3(); dir[axis] = 1;
    model.quaternion.setFromUnitVectors(dir, new THREE.Vector3(0, 0, 1));
    model.scale.setScalar(.9 / size[axis]);
    model.position.z = .28;
  } catch (e) { console.warn('dagger.glb not loaded', e); }

  /* soft rim light so the face and outline read at game distance */
  if (hero) {
    for (const m of hero.materials) {
      m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb*.18 + vec3(.25,.2,.45)*pow(1.0-abs(dot(normal,normalize(vViewPosition))),3.0);\n#include <opaque_fragment>'); };
      m.needsUpdate = true;
    }
  }

  /* atmosphere: vignette, drifting motes, blade slash */
  add('div', 'vig', '').style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at 50% 45%,transparent 55%,#0a061877),linear-gradient(#ffb36b14,transparent 45%)';
  const COUNT = 90, spread = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) spread.set([(Math.random() - .5) * 90, 1 + Math.random() * 22, (Math.random() - .5) * 90], i * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spread, 3)),
    new THREE.PointsMaterial({ color: 0xffe2a0, size: .35, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending }));
  const slash = new THREE.Mesh(new THREE.RingGeometry(4, 8, 24, 1, -Math.PI * .85, Math.PI * .7),
    new THREE.MeshBasicMaterial({ color: 0xb89cff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  slash.rotation.order = 'YXZ'; scene.add(motes, slash);
  let slashT = 0, clock = 0, birdT = 4, before = null;
  function atmosphere(dt) {
    const p = player.position; clock += dt;
    motes.position.set(p.x + Math.sin(clock * .25) * 3, p.y + Math.sin(clock * .7), p.z + Math.cos(clock * .2) * 3);
    slashT = Math.max(0, slashT - dt);
    slash.visible = slashT > 0; slash.material.opacity = slashT * 4;
    slash.position.set(p.x, p.y + 4.5, p.z); slash.rotation.set(Math.PI / 2, -getFace() + (slashT - .1) * 6, 0);
    if (ac && (birdT -= dt) <= 0) { sfx('bird'); birdT = 3 + Math.random() * 7; }
    const s = getState();
    if (s) { if (before && (s.gp > before.gp || s.level > before.level)) sfx('reward'); before = { gp: s.gp, level: s.level }; }
  }

  /* cinematics */
  let shot = null, introDone = false, stepT = 0, seen = [];
  try { seen = JSON.parse(localStorage.bblockSeen || '[]'); } catch {}
  const PLACES = [['Cursed Forest', -520, -410], ['Ancient Ruins', 380, 440], ['Mirror Lake', -550, 420], ['River Valley', 100, 40], ['The Mountains', 650, -520]];
  function start(s) { shot = { t: 0, ...s }; releaseKeys(); setRunning(false); cine.style.display = 'block'; pauseBtn.style.display = 'none'; }
  function end() {
    const s = shot; if (!s) return; shot = null; cine.style.display = 'none';
    if (hero) { hero.mesh.rotation.x = 0; hero.mesh.position.y = 0; }
    setRunning(true); s.done?.();
  }
  cine.querySelector('button').onclick = end;
  const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function intro(done) {
    audio();
    if (introDone) { setRunning(true); done(); return; }
    introDone = true; start({ type: 'wake', len: 10, done }); sfx('reveal');
  }
  function film(dt) {
    const t = shot.t += dt, p = player.position, f = getFace();
    let ang, dist, y, look;
    if (shot.type === 'wake') {
      const up = ease((t - 4.5) / 2.5);
      if (hero) { hero.mesh.rotation.x = -Math.PI / 2 * (1 - up); hero.mesh.position.y = .7 * (1 - up); }
      // eyes: shut, two slow blinks, open
      veil.style.opacity = t < 1.8 ? 1 : t < 2.6 ? 1 - (t - 1.8) : t < 3.2 ? .95 : Math.max(0, .95 - (t - 3.2));
      const line = t < 2 ? 'Zzz…' : t < 4.5 ? '“Uhh… main kahan hoon?”' : t < 7.5 ? '“Itni gehri neend… kab se so raha tha?”' : 'Shadow Rebirth';
      if (line !== text.textContent) { text.textContent = line; if (t > 2) sfx('wake'); }
      const turn = ease((t - 6) / 3);
      ang = f + 1.5 * (1 - turn); dist = 13 - 3 * up + 14 * ease((t - 8) / 2); y = 9 - 2 * up; look = 1.5 + 4.5 * up;
    } else {
      veil.style.opacity = 0; text.textContent = shot.name;
      ang = f + Math.PI + t * .45; dist = 48; y = 22; look = 8;
    }
    camera.position.set(p.x + Math.sin(ang) * dist, p.y + y, p.z + Math.cos(ang) * dist);
    camera.lookAt(p.x, p.y + look, p.z);
    if (t >= shot.len) end();
  }

  /* character page: full-detail model, loaded only while open */
  let page = null;
  function closePage() { if (!page) return; page.remove(); page = null; setRunning(true); }
  function openPage() {
    if (page || shot || !isRunning()) return;
    releaseKeys(); setRunning(false);
    page = add('div', 'charPage', '<iframe src="rpg/character.html" title="Character"></iframe><button>▶ Resume game</button>');
    page.querySelector('button').onclick = closePage;
  }
  pauseBtn.onclick = openPage;
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'p') page ? closePage() : openPage(); else if (k === 'escape') { closePage(); end(); } });

  return {
    sfx: n => { if (n === 'swing') slashT = .22; sfx(n); }, intro, dagger: () => model?.clone(),
    get paused() { return !!page; },
    frame(dt, moving) {
      atmosphere(dt);
      if (shot) return film(dt);
      pauseBtn.style.display = isRunning() ? 'block' : 'none';
      if (!isRunning()) return;
      if (moving && (stepT -= dt) <= 0) { sfx('step'); stepT = .32; }
      const hit = PLACES.find(([n, x, z]) => !seen.includes(n) && Math.hypot(player.position.x - x, player.position.z - z) < 110);
      if (hit) { seen.push(hit[0]); try { localStorage.bblockSeen = JSON.stringify(seen); } catch {} sfx('reveal'); start({ type: 'place', name: hit[0], len: 4 }); }
    }
  };
}
