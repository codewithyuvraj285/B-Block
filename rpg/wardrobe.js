// Wardrobe: kapde aur armour badalna. Button ya O key. Pasand localStorage me save hoti hai.
import * as THREE from 'three';
import { DEFAULT_LOOK } from './hero-core.js';
import { ARMOUR, ARMOUR_SLOTS } from './gear.js';

export const LOOK_KEY = 'shadowRebirthLook_v1';
const SLOT_NAMES = { top: 'T-shirt', jacket: 'Jacket', bottom: 'Pant', shoes: 'Joote', gloves: 'Gloves', neck: 'Pendant', head: 'Headband', belt: 'Belt', armor: 'Shoulder', guard: 'Arm guard', ankle: 'Ankle' };
// inventory ke items jo armour slot me pehne hon
const FROM_ITEM = { 'Helmet': 'helmet', 'Chest Armour': 'chest', 'Gloves': 'gloves', 'Leg Armour': 'legs', 'Boots': 'boots' };
const styleOf = id => /shadow|void|warden|guardian/.test(id) ? 'shadow' : /leather|cloth|swift/.test(id) ? 'leather' : 'iron';

export function createWardrobe({ hero, storage, getEquipped, canOpen, releaseKeys }) {
  let saved = { wear: DEFAULT_LOOK().wear, armour: {} };
  try { const d = JSON.parse(storage.getItem(LOOK_KEY)); if (d?.wear) saved = { wear: d.wear, armour: d.armour || {} }; } catch { /* kharab save: default */ }
  let open = false, shown = '';

  // wardrobe ka chunaav pehle; 'auto' ho to inventory me pehna hua armour
  function refresh() {
    const armour = {};
    for (const [itemSlot, slot] of Object.entries(FROM_ITEM)) { const id = getEquipped(itemSlot); if (id) armour[slot] = styleOf(id); }
    for (const [slot, v] of Object.entries(saved.armour)) v === 'none' ? delete armour[slot] : (armour[slot] = v);
    const look = { wear: saved.wear, armour }, key = JSON.stringify(look);
    if (key !== shown) { shown = key; hero.setLook(look); }
  }
  const save = () => { try { storage.setItem(LOOK_KEY, JSON.stringify(saved)); } catch { /* private mode */ } };

  const style = document.createElement('style');
  style.textContent = `#wardrobeBtn{position:fixed;right:13px;top:176px;z-index:25;padding:9px 12px}
#wardrobe{position:fixed;top:0;right:0;bottom:0;width:min(330px,56vw);z-index:55;display:none;overflow:auto;padding:12px;background:#0d0a18ee;border-left:2px solid #a78bfa88;color:#efe7ff;font:13px system-ui}
#wardrobe h3{margin:10px 0 5px;font-size:13px;color:#c4b5fd}#wardrobe div{display:flex;flex-wrap:wrap;gap:6px}
#wardrobe button{padding:8px 10px;border-radius:999px;border:1px solid #6d5aa8;background:#1c1630;color:#fff}#wardrobe button.on{background:#7c3aed;border-color:#c4b5fd}`;
  document.head.appendChild(style);
  const btn = document.createElement('button'); btn.id = 'wardrobeBtn'; btn.textContent = '👕 WARDROBE (O)'; document.body.appendChild(btn);
  const panel = document.createElement('div'); panel.id = 'wardrobe'; document.body.appendChild(panel);

  function row(title, choices, current, pick) {
    const h = document.createElement('h3'); h.textContent = title; const box = document.createElement('div');
    for (const [value, label] of choices) {
      const b = document.createElement('button'); b.textContent = label; b.className = value === current ? 'on' : '';
      b.onclick = () => { pick(value); save(); refresh(); render(); };
      box.append(b);
    }
    panel.append(h, box);
  }
  function render() {
    const top = panel.scrollTop; panel.innerHTML = '';
    const close = document.createElement('button'); close.textContent = '✕ Band karo'; close.onclick = () => toggle(false); panel.append(close);
    const bySlot = {}; for (const [name, slot] of Object.entries(hero.data.slots)) if (hero.data.parts[name]) (bySlot[slot] ||= []).push(name);
    for (const [slot, names] of Object.entries(bySlot)) {
      const must = slot === 'top' || slot === 'bottom' || slot === 'shoes';
      row(SLOT_NAMES[slot] || slot, [...(must ? [] : [['', 'Koi nahi']]), ...names.map(n => [n, n])], saved.wear[slot] || '', v => v ? saved.wear[slot] = v : delete saved.wear[slot]);
    }
    for (const slot of ARMOUR_SLOTS) row('Armour · ' + slot, [['', 'Auto'], ['none', 'Utaro'], ...Object.entries(ARMOUR).map(([k, a]) => [k, a.name])], saved.armour[slot] || '', v => v ? saved.armour[slot] = v : delete saved.armour[slot]);
    panel.scrollTop = top;
  }
  function toggle(force) {
    const next = typeof force === 'boolean' ? force : !open;
    if (next && !canOpen()) return;
    open = next; releaseKeys(); panel.style.display = open ? 'block' : 'none'; if (open) render();
  }
  btn.onclick = () => toggle();
  addEventListener('keydown', e => { if (e.repeat) return; if (e.key.toLowerCase() === 'o') toggle(); if (e.key === 'Escape' && open) toggle(false); });
  refresh();

  return {
    refresh, toggle,
    get open() { return open; },
    // khula ho to camera character ke saamne, taaki kapde dikhen
    camera(camera, player, face) {
      if (!open) return;
      const p = player.position, d = 24;
      camera.position.set(p.x + Math.sin(face) * d, p.y + 7.5, p.z + Math.cos(face) * d);
      camera.lookAt(new THREE.Vector3(p.x - Math.cos(face) * 4, p.y + 5.6, p.z + Math.sin(face) * 4));
    }
  };
}
