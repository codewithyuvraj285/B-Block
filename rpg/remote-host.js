// Game-screen side of the phone remote: shows the QR code and turns phone messages into game input.
export function createRemote(api) {
  const $ = id => document.getElementById(id);
  const stick = { x: 0, y: 0 };
  let seen = 0, holdSeen = 0, navReady = true, focus = 0, root = null;

  /* ---------- menus driven from the phone: stick moves, OK presses, BACK closes ---------- */
  const open = id => { const el = $(id); return el && getComputedStyle(el).display !== 'none' ? el : null; };
  const uiRoot = () => open('pairBox') || open('inventoryPanel') || open('rpgModal') || open('mapModal') || open('levelComplete') || open('start');
  const items = r => [...r.querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent && b.id !== 'newGame' && b.id !== 'pairOpen');
  function highlight(step = 0) {
    const r = uiRoot(); if (r !== root) { root = r; focus = 0; }
    document.querySelector('.remoteFocus')?.classList.remove('remoteFocus');
    if (!r) return null;
    const list = items(r); if (!list.length) return null;
    // start on the first real choice, not on the small close cross
    if (!step && focus === 0 && list[0].id === 'invClose' && list.length > 1) focus = 1;
    focus = (focus + step + list.length) % list.length;
    list[focus].classList.add('remoteFocus'); list[focus].scrollIntoView({ block: 'nearest' });
    return list[focus];
  }
  function press(c) {
    if (uiRoot()) {
      if (c === 'act' || c === 'atk') { highlight()?.click(); setTimeout(highlight, 50); }
      else if (c === 'back' || (c === 'bag' && open('inventoryPanel')) || (c === 'map' && open('mapModal'))) { api.back(); setTimeout(highlight, 50); }
      return;
    }
    api.press(c); setTimeout(highlight, 50);
  }
  function message(m) {
    if (m.t === 'peer') {
      $('pairStatus').textContent = m.on ? '✓ Phone connected' : 'Phone ka intezaar…';
      $('pairOpen').textContent = m.on ? '📱 Connected' : '📱 Remote';
      if (m.on) { $('pairBox').classList.remove('open'); setTimeout(highlight, 50); } else { release(); document.querySelector('.remoteFocus')?.classList.remove('remoteFocus'); }
    } else if (m.t === 'stick') {
      const clamp = v => Math.max(-1, Math.min(1, Number(v) || 0)), x = clamp(m.x), y = clamp(m.y);
      if (uiRoot()) {
        stick.x = stick.y = 0;
        const push = Math.abs(y) > Math.abs(x) ? -y : x;
        if (Math.abs(push) > .6 && navReady) { navReady = false; highlight(Math.sign(push)); }
        else if (Math.abs(push) < .3) navReady = true;
      } else { stick.x = x; stick.y = y; seen = performance.now(); }
    } else if (m.t === 'hold' && m.k === 'shift') { api.hold('shift', !!m.on); holdSeen = m.on ? performance.now() : 0; }
    else if (m.t === 'press') press(String(m.c));
    else if (m.t === 'look') api.look(Number(m.x) || 0, Number(m.y) || 0);
    else if (m.t === 'release') release();
  }
  function release() { stick.x = stick.y = 0; seen = holdSeen = 0; api.hold('shift', false); }

  /* ---------- pairing ---------- */
  $('pairOpen').onclick = () => $('pairBox').classList.toggle('open');
  $('pairClose').onclick = () => $('pairBox').classList.remove('open');
  $('fullBtn').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  let room = localStorage.getItem('shadowRebirthRoom');
  if (!/^[a-z0-9]{12}$/.test(room || '')) { room = [...crypto.getRandomValues(new Uint8Array(12))].map(v => (v % 36).toString(36)).join(''); localStorage.setItem('shadowRebirthRoom', room); }
  async function pair() {
    try {
      const res = await fetch('/pair?room=' + room); if (!res.ok) throw 0;
      const info = await res.json();
      if (!info.svg) { $('pairStatus').textContent = 'Laptop Wi-Fi se juda nahi hai.'; return; }
      $('pairQR').innerHTML = info.svg; $('pairURL').textContent = info.urls.join('  ·  ');
    } catch { $('pairStatus').textContent = 'Remote ke liye game ko start-game.bat (server.js) se chalayein.'; return; }
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=host&room=${room}`);
      ws.onmessage = e => { try { message(JSON.parse(e.data)); } catch (err) { console.warn('remote message', err); } };
      ws.onclose = () => { release(); setTimeout(connect, 1500); };
    };
    connect();
  }
  pair();
  return {
    // null when the phone stick is idle, so the keyboard keeps working
    stick() {
      const now = performance.now();
      if (holdSeen && now - holdSeen > 700) { holdSeen = 0; api.hold('shift', false); }
      return now - seen < 700 && Math.hypot(stick.x, stick.y) > .18 ? stick : null;
    }
  };
}
