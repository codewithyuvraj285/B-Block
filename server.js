// Laptop server: serves the game and relays the phone remote. Needs only Node.js, no npm install.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const QRCode = require('./vendor/qr/index.js'), ECL = require('./vendor/qr/QRErrorCorrectLevel.js');
const ROOT = __dirname, PORT = Number(process.env.PORT) || 8000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg' };

// private Wi-Fi addresses first; virtual adapters last
function lanIPs() {
  const list = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) for (const a of addrs || []) {
    if (a.family !== 'IPv4' || a.internal) continue;
    let score = a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : 2;
    if (/virtual|vmware|vbox|docker|wsl|vethernet|tun|tap/i.test(name)) score += 10;
    list.push({ ip: a.address, score });
  }
  return list.sort((a, b) => a.score - b.score).map(a => a.ip);
}
function qrSvg(text) {
  const qr = new QRCode(-1, ECL.M); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 4; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + q * 2} ${n + q * 2}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

const server = http.createServer((req, res) => {
  let url, file;
  try { url = new URL(req.url, 'http://x'); file = path.join(ROOT, decodeURIComponent(url.pathname)); } catch { res.writeHead(400); return res.end(); }
  if (url.pathname === '/pair') {
    const room = url.searchParams.get('room') || '';
    if (!/^[a-z0-9]{6,20}$/.test(room)) { res.writeHead(400); return res.end(); }
    const urls = lanIPs().map(ip => `http://${ip}:${server.address().port}/remote.html?room=${room}`);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ urls, svg: urls[0] ? qrSvg(urls[0]) : '' }));
  }
  if (url.pathname === '/') file = path.join(ROOT, 'index.html');
  // never leave the game folder, never serve hidden files
  const rel = path.relative(ROOT, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(p => p.startsWith('.'))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

/* ---- minimal WebSocket relay: one game screen + one phone per room code ---- */
const rooms = new Map();
function send(sock, text) {
  if (!sock || sock.destroyed) return;
  const body = Buffer.from(text); if (body.length > 65535) return;
  const head = body.length < 126 ? Buffer.from([0x81, body.length]) : Buffer.from([0x81, 126, body.length >> 8, body.length & 255]);
  sock.write(Buffer.concat([head, body]));
}
server.on('upgrade', (req, sock) => {
  const url = new URL(req.url, 'http://x'), room = url.searchParams.get('room') || '', role = url.searchParams.get('role'), key = req.headers['sec-websocket-key'];
  if (url.pathname !== '/ws' || !key || !/^[a-z0-9]{6,20}$/.test(room) || !['host', 'remote'].includes(role)) return sock.destroy();
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
    crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  sock.setNoDelay(true);
  const pair = rooms.get(room) || {}; rooms.set(room, pair);
  const other = role === 'host' ? 'remote' : 'host';
  pair[role]?.destroy(); pair[role] = sock;
  const status = () => { send(pair.host, JSON.stringify({ t: 'peer', on: !!pair.remote })); send(pair.remote, JSON.stringify({ t: 'peer', on: !!pair.host })); };
  status();
  let buf = Buffer.alloc(0);
  sock.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const op = buf[0] & 15, masked = buf[1] & 128; let len = buf[1] & 127, at = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; }
      if (len === 127 || len > 2048 || !masked) return sock.destroy();
      if (buf.length < at + 4 + len) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
      buf = buf.subarray(at + 4 + len);
      if (op === 8) return sock.end();
      if (op === 1) send(pair[other], data.toString());
    }
  });
  const gone = () => { if (pair[role] !== sock) return; delete pair[role]; status(); if (!pair.host && !pair.remote) rooms.delete(room); };
  sock.on('close', gone); sock.on('error', gone); sock.on('end', () => sock.destroy());
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\nSHADOW REBIRTH chal raha hai.\n  Laptop par kholiye:  http://localhost:${PORT}\n  Phone ke liye game screen par QR scan karein (same Wi-Fi).\n  Band karne ke liye Ctrl+C.\n`);
});
