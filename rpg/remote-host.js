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
  // Same model as APEX: the QR opens remote.html and PeerJS links phone and game directly (WebRTC).
  const PAGES = 'https://codewithyuvraj285.github.io/B-Block/';
  const newRoom = () => [...crypto.getRandomValues(new Uint8Array(12))].map(v => (v % 36).toString(36)).join('');
  let room = '';
  try { room = localStorage.getItem('shadowRebirthRoom') || ''; } catch {}
  if (!/^[a-z0-9]{12}$/.test(room)) room = newRoom();
  const save = () => { try { localStorage.setItem('shadowRebirthRoom', room); } catch {} };
  let peer = null, conn = null, device = null, heard = 0;

  function showQR() {
    // a phone cannot open the laptop's localhost, so local runs point it at the hosted remote page
    const local = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    const url = new URL('remote.html?room=' + room, local ? PAGES : location.href).href;
    $('pairURL').textContent = url;
    $('pairQR').innerHTML = '';
    if (window.QRCode) new window.QRCode($('pairQR'), { text: url, width: 220, height: 220, correctLevel: window.QRCode.CorrectLevel.M });
    else $('pairStatus').textContent = 'QR load nahi hua. Neeche wala link phone par kholiye.';
  }
  function accept(link) {
    const id = link.metadata?.id || link.peer;
    // a second phone cannot take over while the first one is still talking
    if (conn?.open && device !== id && performance.now() - heard < 3000) {
      link.on('open', () => { link.send({ t: 'busy' }); setTimeout(() => link.close(), 300); });
      return;
    }
    const old = conn; conn = link; device = id; heard = performance.now();
    if (old && old !== link) old.close();
    link.on('open', () => { if (link === conn) message({ t: 'peer', on: true }); });
    link.on('data', m => { if (link !== conn || !m) return; heard = performance.now(); message(m); });
    link.on('close', () => { if (link === conn) { conn = null; message({ t: 'peer', on: false }); } });
  }
  function host() {
    if (!window.Peer) { $('pairStatus').textContent = 'Internet check karke page refresh karein.'; setTimeout(host, 2000); return; }
    const me = peer = new window.Peer('shadow-rebirth-' + room, window.APEX_PEER);
    me.on('open', () => { save(); showQR(); if (!conn) $('pairStatus').textContent = 'Phone ka intezaar…'; });
    me.on('connection', accept);
    me.on('disconnected', () => setTimeout(() => { if (!me.destroyed && me.disconnected) me.reconnect(); }, 2000));
    me.on('error', err => {
      if (err.type === 'unavailable-id') { me.destroy(); room = newRoom(); host(); return; } // game open in two tabs
      $('pairStatus').textContent = 'Connection problem, dobara koshish ho rahi hai…';
      if (me.destroyed) setTimeout(host, 3000);
    });
  }
  host();
  addEventListener('pagehide', () => peer?.destroy());
  return {
    // null when the phone stick is idle, so the keyboard keeps working
    stick() {
      const now = performance.now();
      if (holdSeen && now - holdSeen > 700) { holdSeen = 0; api.hold('shift', false); }
      return now - seen < 700 && Math.hypot(stick.x, stick.y) > .18 ? stick : null;
    }
  };
}
