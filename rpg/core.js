// Level 1 rules: pure logic (no three.js, no DOM) so it can be tested on its own.
export const RPG_KEY = 'shadowRebirthRPG_v1';

export const AREAS = {
  guild:  { name: 'Adventurer Guild', x: -570, z: 190, r: 60, color: '#ffd166' },
  goblin: { name: 'Goblin Forest',    x: -470, z: -390, r: 95, color: '#ff6a62' },
  slime:  { name: 'Slime Meadow',     x: 170,  z: 290, r: 95, color: '#5ce1ff' },
  herbs:  { name: 'Greenwood Forest', x: -250, z: 320, r: 75, color: '#7ee787' }
};
export const START = { x: -720, z: 255 };

export const MISSIONS = {
  goblin: { title: 'Goblin Hunting', area: 'goblin', item: 'goblin_drop', need: 3, reward: 100, difficulty: 'High' },
  slime:  { title: 'Slime Hunting', area: 'slime', item: 'slime_core', need: 5, reward: 60, difficulty: 'Medium' },
  herbs:  { title: 'Medical Herbs Collection', area: 'herbs', item: 'medical_herb', need: 5, reward: 30, difficulty: 'Low' }
};

export const SHOP = [
  { key: 'potion', name: 'Basic Healing Potion', item: 'basic_potion', n: 1, price: 10 },
  { key: 'potion5', name: '5 Healing Potions', item: 'basic_potion', n: 5, price: 40 },
  { key: 'dagger', name: 'Iron Dagger', item: 'iron_dagger', n: 1, price: 40, once: true },
  { key: 'shield', name: 'Wooden Shield', item: 'wooden_shield', n: 1, price: 35, once: true },
  { key: 'sword', name: 'Iron Sword', item: 'iron_sword', n: 1, price: 80, once: true },
  { key: 'armour', name: 'Leather Armor', item: 'leather_armor', n: 1, price: 70, once: true }
];

export const MONSTER = {
  goblin: { name: 'Goblin', hp: 32, atk: 14, def: 1, speed: 24, detect: 70, reach: 9, cooldown: 1.3, windup: .45, drop: 'goblin_drop' },
  slime:  { name: 'Slime',  hp: 16, atk: 8,  def: 0, speed: 13, detect: 45, reach: 8, cooldown: 1.7, windup: .5,  drop: 'slime_core' }
};

export const BASE = { 1: { hp: 100, atk: 5, def: 2, stamina: 100 }, 2: { hp: 125, atk: 8, def: 4, stamina: 110 } };
export const damage = (atk, def) => Math.max(1, Math.round(atk - def));

export const fresh = () => ({
  version: 1, level: 1, gp: 0, registered: false, hp: 100, stamina: 100,
  missions: { goblin: { state: 'open' }, slime: { state: 'open' }, herbs: { state: 'open' } },
  purchased: [], pos: { ...START }, intro: false
});

export function loadState(storage) {
  try {
    const d = JSON.parse(storage.getItem(RPG_KEY));
    if (d && d.version === 1) {
      const f = fresh();
      return { ...f, ...d, missions: { ...f.missions, ...d.missions }, pos: { ...f.pos, ...d.pos } };
    }
  } catch { /* unreadable save: start again */ }
  return null;
}
export const saveState = (storage, s) => { try { storage.setItem(RPG_KEY, JSON.stringify(s)); return true; } catch { return false; } };

// bag = { qty(id), add(id, n), remove(id, n) } - backed by the game's existing inventory
export function accept(s, id) {
  if (!s.registered) return 'Register at the reception first.';
  if (s.missions[id].state === 'done') return 'You have already completed this mission.';
  s.missions[id].state = 'active';
  return null;
}
export const progress = (s, bag, id) => ({ have: Math.min(bag.qty(MISSIONS[id].item), MISSIONS[id].need), need: MISSIONS[id].need, state: s.missions[id].state });
export const ready = (s, bag, id) => s.missions[id].state === 'active' && bag.qty(MISSIONS[id].item) >= MISSIONS[id].need;

export function submit(s, bag, id) {
  const m = MISSIONS[id], st = s.missions[id];
  if (!s.registered) return { ok: false, msg: 'Register first.' };
  if (st.state === 'done') return { ok: false, msg: 'Reward already claimed.' };
  if (st.state !== 'active') return { ok: false, msg: 'Accept this mission first.' };
  if (!ready(s, bag, id) || !bag.remove(m.item, m.need)) return { ok: false, msg: 'Not enough items yet.' };
  st.state = 'done';
  s.gp += m.reward;
  let levelUp = false;
  if (s.level === 1) {
    s.level = 2; levelUp = true;
    s.hp = BASE[2].hp; s.stamina = BASE[2].stamina;
  }
  return { ok: true, reward: m.reward, levelUp };
}

export function buy(s, bag, key) {
  const it = SHOP.find(i => i.key === key);
  if (!it) return { ok: false, msg: 'Unknown item.' };
  if (!s.registered) return { ok: false, msg: 'Guild members only. Register first.' };
  if (it.once && s.purchased.includes(key)) return { ok: false, msg: 'You already own this.' };
  if (s.gp < it.price) return { ok: false, msg: `Not enough Guild Points (need ${it.price}).` };
  s.gp -= it.price;
  bag.add(it.item, it.n);
  s.purchased.push(key);
  return { ok: true, msg: `Bought ${it.name}.` };
}
