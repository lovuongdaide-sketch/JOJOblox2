'use strict';
/*
 * Máy chủ Đảo Stand: phục vụ trang web tĩnh, WebSocket và danh sách máy chủ.
 * Không cần cài thêm thư viện nào. Chạy: node server.js (cổng lấy từ biến PORT, mặc định 3000).
 * Quái và boss do máy chủ điều khiển để mọi người trong cùng một phòng thấy giống nhau.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
if (!fs.existsSync(path.join(PUB, 'index.html')) && !fs.existsSync(path.join(__dirname, 'index.html'))) console.error('CẢNH BÁO: thiếu public/index.html. Hãy chắc chắn thư mục public đã được đẩy lên GitHub cùng server.js.');
const MAX_PLAYERS = 20;
const MAX_CUSTOM_ROOMS = 20;
const TICK = 0.05;

/* ---------- Dữ liệu thế giới (tạo từ public/index.html bằng build.py, đừng sửa tay) ---------- */
const WW=20200,WH=3900;
const ZONES=[
 {id:0,name:'Đảo Mở Đầu',rec:'Lv 1–10',x:150,y:200,w:2200,h:1800,ground:'#17444a',grid:'#21666b',deco:'bush',
  mob:{name:'Du Côn',hp:180,dmg:7,spd:95,xp:20,beli:2.5,col:'#d4a373',r:17},
  boss:{name:'Gã Hộ Pháp',hp:4900,dmg:22,spd:85,xp:320,beli:2.5,col:'#e76f51',r:40},qn:5,qxp:90,qb:150},
 {id:1,name:'Phố Hoàng Hôn',rec:'Lv 10–25',x:3080,y:200,w:2200,h:1800,ground:'#2e1c4d',grid:'#5b3a99',deco:'neon',
  mob:{name:'Thây Ma Neon',hp:800,dmg:20,spd:115,xp:90,beli:2.5,col:'#c77dff',r:19},
  boss:{name:'Vua Đêm Bất Tử',hp:21000,dmg:55,spd:95,xp:2600,beli:2.5,col:'#7b2cbf',r:46},qn:7,qxp:1100,qb:550},
 {id:2,name:'Lâu Đài Vĩnh Dạ',rec:'Lv 25–40',x:6000,y:200,w:2200,h:1800,ground:'#3b1218',grid:'#7a2430',deco:'spike',
  mob:{name:'Kỵ Sĩ Bóng',hp:2400,dmg:46,spd:125,xp:330,beli:2.5,col:'#ff5d73',r:20},
  boss:{name:'Chúa Tể Thời Khắc',hp:70000,dmg:120,spd:105,xp:13000,beli:2.5,col:'#ffc93c',r:52},qn:8,qxp:5200,qb:1600},
 {id:3,name:'Thiên Giới',rec:'Lv 40–75',x:9000,y:200,w:2200,h:1800,ground:'#1b2b5c',grid:'#9ec1ff',deco:'halo',
  mob:{name:'Thiên Binh Sa Ngã',hp:6500,dmg:95,spd:135,xp:720,beli:2.5,col:'#fff1b8',r:21},
  boss:{name:'Đại Thiên Sứ Sa Ngã',hp:196000,dmg:240,spd:115,xp:36000,beli:2.5,col:'#ffe27a',r:56},qn:8,qxp:20000,qb:6000},
 {id:4,name:'Cõi Hư Vô',rec:'Lv 75–120',x:12000,y:200,w:2200,h:1800,ground:'#120a22',grid:'#8c3dff',deco:'void',
  mob:{name:'Bóng Hư Vô',hp:15000,dmg:150,spd:140,xp:2200,beli:2.5,col:'#b388ff',r:22},
  boss:{name:'Chúa Tể Hư Vô',hp:380000,dmg:380,spd:125,xp:85000,beli:2.5,col:'#7c4dff',r:60,spec:'void'},qn:9,qxp:50000,qb:18000},
 {id:5,name:'Hoang Mạc Tinh Vân',rec:'Lv 120–200',x:15000,y:200,w:2200,h:1800,ground:'#0f2e2b',grid:'#35e0c0',deco:'crystal',
  mob:{name:'Hộ Vệ Pha Lê',hp:40000,dmg:380,spd:150,xp:7000,beli:2.5,col:'#7ff5d4',r:21},
  boss:{name:'Thần Pha Lê Cổ Đại',hp:900000,dmg:800,spd:125,xp:250000,beli:2.5,col:'#2ee6c8',r:58,spec:'crystal'},qn:9,qxp:180000,qb:60000},
 {id:6,name:'Ngai Vàng Vũ Trụ',rec:'Lv 200–250',x:18000,y:200,w:2200,h:1800,ground:'#171236',grid:'#ffb347',deco:'star',
  mob:{name:'Thiên Thạch Sống',hp:70000,dmg:700,spd:155,xp:14000,beli:2.5,col:'#ffd27a',r:22},
  boss:{name:'Chúa Tể Vũ Trụ',hp:2000000,dmg:1500,spd:130,xp:500000,beli:2.5,col:'#ffb347',r:62},qn:9,qxp:300000,qb:120000},
 {id:7,name:'Sàn Đấu',rec:'Solo 1v1',x:400,y:2500,w:1400,h:1200,ground:'#2a1d14',grid:'#8a5a2b',deco:'none',arena:1}
];
const BRIDGES=[{x:2310,y:1040,w:800,h:120},{x:5240,y:1040,w:800,h:120},{x:8160,y:1040,w:880,h:120},{x:11160,y:1040,w:880,h:120},{x:14160,y:1040,w:880,h:120},{x:17160,y:1040,w:880,h:120},{x:1000,y:1960,w:140,h:580}];
const NPCS=[
 {x:700,y:820,type:'quest',z:0,name:'Lão Thợ Săn',col:'#ffc93c'},
 {x:700,y:1380,type:'shop',z:0,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:3400,y:820,type:'quest',z:1,name:'Cô Gái Neon',col:'#ffc93c'},
 {x:3400,y:1380,type:'shop',z:1,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:6320,y:820,type:'quest',z:2,name:'Hiệp Sĩ Cuối',col:'#ffc93c'},
 {x:6320,y:1380,type:'shop',z:2,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:7960,y:1360,type:'gate',z:2,name:'Thiên Sứ Gác Cổng',col:'#fff1b8'},
 {x:9320,y:820,type:'quest',z:3,name:'Sứ Giả Thiên Giới',col:'#ffc93c'},
 {x:9320,y:1380,type:'shop',z:3,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:12320,y:820,type:'quest',z:4,name:'Hiền Giả Hư Vô',col:'#ffc93c'},
 {x:12320,y:1380,type:'shop',z:4,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:15320,y:820,type:'quest',z:5,name:'Nhà Thám Hiểm Pha Lê',col:'#ffc93c'},
 {x:15320,y:1380,type:'shop',z:5,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:700,y:1100,type:'spawn',z:0,name:'Người Giữ Lửa',col:'#ff8a5c'},
 {x:3400,y:1100,type:'spawn',z:1,name:'Người Giữ Lửa',col:'#ff8a5c'},
 {x:6320,y:1100,type:'spawn',z:2,name:'Người Giữ Lửa',col:'#ff8a5c'},
 {x:9320,y:1100,type:'spawn',z:3,name:'Người Giữ Lửa',col:'#ff8a5c'},
 {x:12320,y:1100,type:'spawn',z:4,name:'Người Giữ Lửa',col:'#ff8a5c'},
 {x:15320,y:1100,type:'spawn',z:5,name:'Người Giữ Lửa',col:'#ff8a5c'},
 {x:18320,y:820,type:'quest',z:6,name:'Nhà Tiên Tri Vũ Trụ',col:'#ffc93c'},
 {x:18320,y:1380,type:'shop',z:6,name:'Bà Cụ Mũi Tên',col:'#2ee6d6'},
 {x:18320,y:1100,type:'spawn',z:6,name:'Người Giữ Lửa',col:'#ff8a5c'}
];
const SPAWN={x:450,y:1100};

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, lo, hi, def) => (typeof v === 'number' && Number.isFinite(v)) ? clamp(v, lo, hi) : def;

/* ---------- Sàn đấu: solo 1v1, đánh nhau được cả ở máy chủ PvE ---------- */
const ARENA = ZONES.find(z => z.arena);
function inArenaS(p) { return !!ARENA && p.x > ARENA.x + 20 && p.x < ARENA.x + ARENA.w - 20 && p.y > ARENA.y + 20 && p.y < ARENA.y + ARENA.h - 20; }

/* ---------- Quái ---------- */
function safeSpot(x, y, z) {
  if (NPCS.some(n => n.z === z.id && Math.hypot(n.x - x, n.y - y) < 650)) return false;
  if (z.id === 0 && Math.hypot(x - SPAWN.x, y - SPAWN.y) < 1100) return false;
  if (z.id === 0 && Math.hypot(x - 1070, y - 1960) < 450) return false;
  if (Math.hypot(x - z.x, y - 1100) < 750 || Math.hypot(x - (z.x + z.w), y - 1100) < 750) return false;
  return true;
}
function makeEnemy(z, boss) {
  const d = boss ? z.boss : z.mob;
  let x, y, t = 0;
  if (boss) { x = z.x + z.w - 420; y = z.y + 380; }
  else do { x = rnd(z.x + 90, z.x + z.w - 90); y = rnd(z.y + 90, z.y + z.h - 90); t++; } while (t < 120 && !safeSpot(x, y, z));
  return {
    x, y, hx: x, hy: y, z: z.id, boss: !!boss, name: d.name, hp: d.hp, max: d.hp, dmg: d.dmg, spd: d.spd,
    xp: d.xp, beli: d.beli, col: d.col, r: d.r, cd: rnd(0, 1), dead: false, rt: 0, stun: 0,
    slamT: rnd(3, 6), tel: null, kx: 0, ky: 0, slowT: 0, slowF: 0, dm: new Set(),
    spec: boss ? (d.spec || null) : null, spT: rnd(4, 7), sp: null
  };
}
function makeEnemies() {
  const list = [];
  ZONES.forEach(z => { if (z.arena) return; for (let i = 0; i < 18; i++) list.push(makeEnemy(z, false)); list.push(makeEnemy(z, true)); });
  return list;
}

/* ---------- Phòng ---------- */
const DEFAULT_ROOMS = [
  { id: 's1', name: 'Máy chủ 1', pvp: false },
  { id: 's2', name: 'Máy chủ 2', pvp: false },
  { id: 's3', name: 'Đấu Trường 1', pvp: true },
  { id: 's4', name: 'Đấu Trường 2', pvp: true }
];
const rooms = new Map();
let customCounter = 0;
let nextClientId = 1;

function makeRoom(id, name, pvp, temp) {
  const room = { id, name, pvp: !!pvp, temp: !!temp, players: new Map(), enemies: makeEnemies(), vacs: [], tick: 0, lbData: new Map(), lb: null };
  rooms.set(id, room);
  return room;
}
DEFAULT_ROOMS.forEach(r => makeRoom(r.id, r.name, r.pvp, false));

/* Bảng xếp hạng: dữ liệu theo từng máy chủ, làm mới mỗi 10 phút */
const LB_EVERY = 10 * 60 * 1000;
function lbTop(list, key) {
  return list.slice().sort((a, b) => b[key] - a[key] || b.lvl - a.lvl || a.seen - b.seen).slice(0, 10).map(e => [e.name, e[key], e.lvl, e.u]);
}
function computeLb(room) {
  const all = [...room.lbData.values()];
  const pack = arr => ({ money: lbTop(arr, 'beli'), level: lbTop(arr, 'lvl'), rolls: lbTop(arr, 'rolls') });
  const lb = { at: Date.now(), every: LB_EVERY, all: pack(all) };
  ZONES.forEach((z, i) => { lb['z' + i] = pack(all.filter(e => e.z === i)); });
  room.lb = lb;
  return lb;
}

function cleanName(s, def) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 14);
  return s || def;
}
function cleanRoomName(s, def) {
  s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20);
  return s || def;
}

function roomList() {
  return [...rooms.values()].map(r => ({
    id: r.id, name: r.name, pvp: r.pvp, players: r.players.size, max: MAX_PLAYERS,
    names: [...r.players.values()].slice(0, 5).map(p => p.name)
  }));
}

/* ---------- WebSocket tối giản (RFC 6455) ---------- */
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(opcode, payload) {
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | opcode; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | opcode; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, payload]);
}
function sendTo(c, obj) {
  if (!c || c.closed || c.socket.destroyed) return;
  try { c.socket.write(frame(1, Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)))); } catch (e) { /* bỏ qua */ }
}
function broadcast(room, obj, exceptId) {
  const s = typeof obj === 'string' ? obj : JSON.stringify(obj);
  for (const c of room.players.values()) if (c.id !== exceptId) sendTo(c, s);
}

function attach(socket) {
  const c = {
    id: nextClientId++, socket, buf: Buffer.alloc(0), frag: null, closed: false, room: null, last: Date.now(),
    name: '', lvl: 1, stand: '', x: SPAWN.x, y: SPAWN.y, f: 0, hp: 100, mh: 100, b: 0, d: 0, h: 0,
    offers: new Set(), allies: new Set()
  };
  c.name = 'Người chơi' + c.id;
  socket.setNoDelay(true);
  socket.on('data', chunk => {
    c.last = Date.now();
    c.buf = Buffer.concat([c.buf, chunk]);
    if (c.buf.length > 1 << 20) return close(c);
    parse(c);
  });
  socket.on('close', () => close(c));
  socket.on('error', () => close(c));
}
function parse(c) {
  for (;;) {
    const b = c.buf;
    if (b.length < 2) return;
    const fin = (b[0] & 0x80) !== 0, op = b[0] & 0x0f, masked = (b[1] & 0x80) !== 0;
    let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) {
      if (b.length < 10) return;
      const big = b.readBigUInt64BE(2);
      if (big > 65536n) return close(c);
      len = Number(big); off = 10;
    }
    if (!masked) return close(c);
    if (len > 16384) return close(c);
    if (b.length < off + 4 + len) return;
    const mask = b.subarray(off, off + 4);
    const data = Buffer.from(b.subarray(off + 4, off + 4 + len));
    for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
    c.buf = b.subarray(off + 4 + len);
    if (op === 8) { try { c.socket.write(frame(8, Buffer.alloc(0))); } catch (e) {} return close(c); }
    if (op === 9) { try { c.socket.write(frame(10, data)); } catch (e) {} continue; }
    if (op === 10) continue;
    if (op === 1 || op === 0) {
      if (op === 1) c.frag = [];
      if (!c.frag) return close(c);
      c.frag.push(data);
      if (fin) {
        const text = Buffer.concat(c.frag).toString('utf8');
        c.frag = null;
        let m;
        try { m = JSON.parse(text); } catch (e) { continue; }
        if (m && typeof m === 'object') { try { onMessage(c, m); } catch (e) { console.error('lỗi xử lý tin nhắn', e); } }
      }
    }
  }
}
function close(c) {
  if (c.closed) return;
  c.closed = true;
  leaveRoom(c);
  try { c.socket.destroy(); } catch (e) {}
}

/* ---------- Xử lý tin nhắn ---------- */
function leaveRoom(c) {
  const room = c.room;
  if (!room) return;
  for (const o of room.players.values()) { o.allies.delete(c.id); o.offers.delete(c.id); }
  c.allies.clear(); c.offers.clear(); c.h = 0;
  room.players.delete(c.id);
  c.room = null;
  broadcast(room, { t: 'pl', id: c.id });
  broadcast(room, { t: 'feed', m: c.name + ' đã rời máy chủ.' });
  for (const e of room.enemies) e.dm.delete(c.id);
  if (room.temp && room.players.size === 0) rooms.delete(room.id);
}
function enterRoom(c, room, m) {
  leaveRoom(c);
  c.name = cleanName(m.name, 'Người chơi' + c.id);
  c.uid = String(m.uid || '').replace(/[^\w-]/g, '').slice(0, 36) || ('c' + c.id);
  c.lvl = Math.floor(num(m.lvl, 1, 9999, 1));
  c.stand = String(m.stand || '').slice(0, 12);
  c.x = SPAWN.x; c.y = SPAWN.y; c.hp = 100; c.mh = 100; c.d = 0; c.b = 0;
  room.players.set(c.id, c);
  c.room = room;
  sendTo(c, {
    t: 'joined', id: c.id, room: { id: room.id, name: room.name, pvp: room.pvp }, lb: room.lb || null,
    E: room.enemies.map(e => ({ z: e.z, b: e.boss ? 1 : 0, n: e.name, m: e.max, r: e.r, c: e.col, x: Math.round(e.x), y: Math.round(e.y) })),
    players: [...room.players.values()].filter(p => p.id !== c.id).map(p => ({ id: p.id, name: p.name, lvl: p.lvl, stand: p.stand, x: p.x, y: p.y }))
  });
  broadcast(room, { t: 'pj', p: { id: c.id, name: c.name, lvl: c.lvl, stand: c.stand, x: c.x, y: c.y } }, c.id);
  broadcast(room, { t: 'feed', m: c.name + ' đã vào máy chủ.' }, c.id);
}

const FX_KINDS = new Set(['beam', 'ring', 'shot', 'rush', 'fist', 'tree', 'bloom', 'grove', 'cage', 'gate', 'blink', 'board', 'rook', 'bishop', 'rubtwist', 'rubcubes', 'rubsolve']);

function onMessage(c, m) {
  switch (m.t) {
    case 'ping': return;
    case 'join': {
      const room = rooms.get(String(m.room));
      if (!room) return sendTo(c, { t: 'err', m: 'Máy chủ không tồn tại.' });
      if (room.players.size >= MAX_PLAYERS) return sendTo(c, { t: 'err', m: 'Máy chủ đã đầy.' });
      return enterRoom(c, room, m);
    }
    case 'create': {
      if ([...rooms.values()].filter(r => r.temp).length >= MAX_CUSTOM_ROOMS) return sendTo(c, { t: 'err', m: 'Đã có quá nhiều máy chủ riêng.' });
      const id = 'c' + (++customCounter);
      const room = makeRoom(id, cleanRoomName(m.rname, 'Phòng của ' + cleanName(m.name, 'bạn')), m.pvp === 1 || m.pvp === true, true);
      return enterRoom(c, room, m);
    }
    case 'pos': {
      if (!c.room) return;
      c.x = num(m.x, 0, WW, c.x); c.y = num(m.y, 0, WH, c.y); c.f = num(m.f, -7, 7, c.f);
      c.hp = num(m.hp, 0, 1e7, c.hp); c.mh = num(m.mh, 1, 1e7, c.mh); c.lvl = Math.floor(num(m.l, 1, 9999, c.lvl));
      c.b = m.b ? 1 : 0; c.stand = String(m.s || '').slice(0, 12); c.h = m.h ? 1 : 0;
      return;
    }
    case 'hit': {
      const room = c.room; if (!room) return;
      const e = room.enemies[m.id | 0];
      if (!e || e.dead) return;
      if (Math.hypot(c.x - e.x, c.y - e.y) > 1100) return;
      const d = num(m.d, 0, 1e7, 0);
      const z = ZONES[e.z];
      e.x = clamp(e.x + num(m.dx, -40, 40, 0), z.x + 40, z.x + z.w - 40);
      e.y = clamp(e.y + num(m.dy, -40, 40, 0), z.y + 40, z.y + z.h - 40);
      const kx = num(m.kx, -1200, 1200, 0), ky = num(m.ky, -1200, 1200, 0);
      if (kx || ky) { e.kx = kx; e.ky = ky; }
      const st = num(m.st, 0, 3, 0);
      if (st) e.stun = Math.max(e.stun, st);
      const sl = num(m.sl, 0, 0.8, 0), sd = num(m.sd, 0, 5, 0);
      if (sl && sd) { e.slowF = sl; e.slowT = Math.max(e.slowT, sd); }
      if (m.tx != null && m.ty != null) {
        const tx = clamp(num(m.tx, 0, WW, e.x), z.x + 40, z.x + z.w - 40), ty = clamp(num(m.ty, 0, WH, e.y), z.y + 40, z.y + z.h - 40);
        if (Math.hypot(tx - c.x, ty - c.y) <= 1100) { e.x = tx; e.y = ty; }
      }
      damage(room, e, d, c.id);
      return;
    }
    case 'vac': {
      const room = c.room; if (!room) return;
      if (room.vacs.length >= 20) return;
      const v = { x: num(m.x, 0, WW, c.x), y: num(m.y, 0, WH, c.y), r: num(m.r, 50, 350, 270), t: num(m.dur, 0.5, 5, 4), tick: 0, dmg: num(m.dmg, 0, 1e7, 0), own: c.id };
      room.vacs.push(v);
      broadcast(room, { t: 'vac', from: c.id, x: v.x, y: v.y, r: v.r, dur: v.t, dmg: v.dmg }, c.id);
      return;
    }
    case 'pvp': {
      const room = c.room; if (!room) return;
      const to = room.players.get(m.to | 0);
      if (!to || to.id === c.id) return;
      const duel = inArenaS(c) && inArenaS(to) && [...room.players.values()].filter(inArenaS).length <= 2;
      if (!room.pvp && !duel) return;
      if (Math.hypot(c.x - to.x, c.y - to.y) > 1200) return;
      if (c.allies.has(to.id) || to.h) return; /* đã hòa: không đánh được nhau */
      sendTo(to, {
        t: 'pvp', from: c.id, d: num(m.d, 0, 1e7, 0), dx: num(m.dx, -40, 40, 0), dy: num(m.dy, -40, 40, 0),
        tdx: num(m.tdx, -800, 800, 0), tdy: num(m.tdy, -800, 800, 0),
        kx: num(m.kx, -1200, 1200, 0), ky: num(m.ky, -1200, 1200, 0), st: num(m.st, 0, 3, 0),
        sl: num(m.sl, 0, 0.8, 0), sd: num(m.sd, 0, 5, 0)
      });
      return;
    }
    case 'stat': {
      const room = c.room; if (!room) return;
      const prev = room.lbData.get(c.uid), now = Date.now();
      const z = m.z == null ? (prev ? prev.z : 0) : Math.floor(num(m.z, 0, ZONES.length - 1, 0));
      room.lbData.set(c.uid, {
        name: c.name, lvl: Math.floor(num(m.l, 1, 250, 1)), beli: Math.floor(num(m.b, 0, 1e12, 0)),
        rolls: Math.floor(num(m.r, 0, 1e7, 0)), z, seen: prev ? prev.seen : now, last: now, u: c.uid.slice(0, 8)
      });
      if (room.lbData.size > 400) {
        let old = null;
        for (const [k, v] of room.lbData) if (!old || v.last < old[1].last) old = [k, v];
        if (old) room.lbData.delete(old[0]);
      }
      if (!room.lb || now - room.lb.at >= LB_EVERY) broadcast(room, { t: 'lb', lb: computeLb(room) });
      return;
    }
    case 'chat': {
      const room = c.room; if (!room) return;
      const now = Date.now(); if (now - (c.lastChat || 0) < 700) return;
      const text = String(m.m || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!text) return;
      c.lastChat = now;
      broadcast(room, { t: 'chat', id: c.id, name: c.name, text });
      return;
    }
    case 'truce': {
      const room = c.room; if (!room || !room.pvp) return;
      const o = room.players.get(m.to | 0); if (!o || o.id === c.id) return;
      if (m.act === 'offer') {
        if (c.allies.has(o.id)) return;
        if (o.offers.has(c.id)) {
          o.offers.delete(c.id); c.offers.delete(o.id);
          c.allies.add(o.id); o.allies.add(c.id);
          sendTo(c, { t: 'truce', id: o.id, st: 'ally' }); sendTo(o, { t: 'truce', id: c.id, st: 'ally' });
        } else {
          c.offers.add(o.id);
          sendTo(c, { t: 'truce', id: o.id, st: 'sent' }); sendTo(o, { t: 'truce', id: c.id, st: 'offer' });
        }
      } else if (m.act === 'cancel') {
        const had = c.allies.has(o.id) || c.offers.has(o.id) || o.offers.has(c.id);
        c.allies.delete(o.id); o.allies.delete(c.id); c.offers.delete(o.id); o.offers.delete(c.id);
        if (had) { sendTo(c, { t: 'truce', id: o.id, st: 'none' }); sendTo(o, { t: 'truce', id: c.id, st: 'none', why: 'cancel' }); }
      }
      return;
    }
    case 'died': {
      const room = c.room; if (!room) return;
      const duel = inArenaS(c);
      const killer = (room.pvp || duel) ? room.players.get(m.by | 0) : null;
      if (duel && killer && killer.id !== c.id) {
        broadcast(room, { t: 'feed', m: killer.name + ' thắng ' + c.name + ' ở sàn đấu.' });
      } else if (killer && killer.id !== c.id) {
        broadcast(room, { t: 'feed', m: killer.name + ' đã hạ ' + c.name + '.' });
        sendTo(killer, { t: 'pk', xp: 30 * c.lvl, n: c.name });
      } else broadcast(room, { t: 'feed', m: c.name + ' đã ngã xuống.' });
      c.x = SPAWN.x; c.y = SPAWN.y;
      return;
    }
    case 'fx': {
      const room = c.room; if (!room || !FX_KINDS.has(m.k)) return;
      broadcast(room, {
        t: 'fx', k: m.k, from: c.id, x: num(m.x, 0, WW, c.x), y: num(m.y, 0, WH, c.y), a: num(m.a, -7, 7, 0),
        L: num(m.L, 0, 1000, 640), vx: num(m.vx, -2000, 2000, 0), vy: num(m.vy, -2000, 2000, 0),
        life: num(m.life, 0, 3, 1), max: num(m.max, 0, 500, 150), len: num(m.len, 0, 600, 0),
        col: typeof m.col === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(m.col) ? m.col : '#ffffff'
      }, c.id);
      return;
    }
  }
}

/* ---------- Mô phỏng quái ---------- */
function damage(room, e, d, pid) {
  if (e.dead) return;
  e.hp -= d; e.dm.add(pid);
  if (e.hp <= 0) kill(room, e);
}
function kill(room, e) {
  e.dead = true; e.rt = e.boss ? 45 : 12; e.tel = null; e.hp = 0;
  for (const pid of e.dm) {
    const c = room.players.get(pid);
    if (c) sendTo(c, { t: 'kill', z: e.z, b: e.boss ? 1 : 0, xp: e.xp, beli: e.beli, x: Math.round(e.x), y: Math.round(e.y), n: e.name });
  }
  e.dm.clear();
}
/* Kỹ năng riêng của boss: 'crystal' = Mưa Pha Lê (6 vùng nổ), 'void' = Hố Đen Hư Vô (hút người chơi rồi nổ ở tâm) */
function specStart(e, t) {
  if (e.spec === 'crystal') {
    const c = [[Math.round(t.x), Math.round(t.y)]];
    for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28), d = rnd(60, 260); c.push([Math.round(t.x + Math.cos(a) * d), Math.round(t.y + Math.sin(a) * d)]); }
    e.sp = { k: 1, t: 1.4, T: 1.4, c, r: 110 }; e.spT = 9;
  } else if (e.spec === 'void') {
    e.sp = { k: 2, t: 1.8, T: 1.8, x: Math.round(e.x), y: Math.round(e.y), r: 380, b: 220 }; e.spT = 12;
  }
}
function simulate(room, dt) {
  const alive = [...room.players.values()].filter(p => p.hp > 0 && !p.d && !p.h);
  for (let i = room.vacs.length - 1; i >= 0; i--) {
    const v = room.vacs[i];
    v.t -= dt; v.tick -= dt;
    const tick = v.tick <= 0; if (tick) v.tick = 0.4;
    for (const e of room.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - v.x, e.y - v.y);
      if (d < v.r + e.r) {
        if (d > 18) { const st = Math.min(d, 320 * (e.boss ? 0.5 : 1) * dt); e.x += (v.x - e.x) / d * st; e.y += (v.y - e.y) / d * st; }
        e.stun = Math.max(e.stun, 0.15);
        if (tick) damage(room, e, v.dmg, v.own);
      }
    }
    if (v.t <= 0) room.vacs.splice(i, 1);
  }
  for (const e of room.enemies) {
    if (e.dead) {
      e.rt -= dt;
      if (e.rt <= 0) { const n = makeEnemy(ZONES[e.z], e.boss); Object.assign(e, n); }
      continue;
    }
    const z = ZONES[e.z];
    if (e.kx || e.ky) {
      e.x = clamp(e.x + e.kx * dt, z.x + 40, z.x + z.w - 40); e.y = clamp(e.y + e.ky * dt, z.y + 40, z.y + z.h - 40);
      const f = Math.pow(0.02, dt); e.kx *= f; e.ky *= f;
      if (Math.abs(e.kx) + Math.abs(e.ky) < 8) e.kx = e.ky = 0;
    }
    if (e.sp) {
      const sp = e.sp; sp.t -= dt;
      if (sp.k === 2) for (const p of alive) { const d = Math.hypot(p.x - sp.x, p.y - sp.y); if (d < sp.r && d > 8) sendTo(p, { t: 'epull', x: sp.x, y: sp.y, s: Math.min(d, 150 * dt) }); }
      if (sp.t <= 0) {
        if (sp.k === 1) {
          for (const c of sp.c) {
            for (const p of alive) if (Math.hypot(p.x - c[0], p.y - c[1]) < sp.r) sendTo(p, { t: 'edmg', d: e.dmg * 1.4 });
            broadcast(room, { t: 'fx', k: 'ring', x: c[0], y: c[1], max: sp.r, col: '#7ff5d4', from: 0 });
          }
        } else {
          for (const p of alive) if (Math.hypot(p.x - sp.x, p.y - sp.y) < sp.b) sendTo(p, { t: 'edmg', d: e.dmg * 2.4 });
          broadcast(room, { t: 'fx', k: 'ring', x: sp.x, y: sp.y, max: sp.b, col: '#b388ff', from: 0 });
        }
        e.sp = null;
      }
      if (e.sp && e.sp.k === 2) continue;
    }
    if (e.slowT > 0) e.slowT -= dt;
    const sm = e.slowT > 0 ? 1 - e.slowF : 1;
    if (e.stun > 0) { e.stun -= dt; continue; }
    e.cd -= dt;
    let target = null, td = Infinity;
    for (const p of alive) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < td) { td = d; target = p; } }
    if (e.tel) {
      e.tel.t -= dt;
      if (e.tel.t <= 0) {
        for (const p of alive) if (Math.hypot(p.x - e.tel.x, p.y - e.tel.y) < 175) sendTo(p, { t: 'edmg', d: e.dmg * 1.6 });
        broadcast(room, { t: 'fx', k: 'ring', x: Math.round(e.tel.x), y: Math.round(e.tel.y), max: 175, col: '#ff5555', from: 0 });
        e.tel = null;
      }
    }
    const aggro = e.boss ? 560 : 390;
    if (target && td < aggro && Math.hypot(e.x - e.hx, e.y - e.hy) < 820) {
      if (td > e.r + 16 + 4) { e.x += (target.x - e.x) / td * e.spd * sm * dt; e.y += (target.y - e.y) / td * e.spd * sm * dt; }
      else if (e.cd <= 0) { sendTo(target, { t: 'edmg', d: e.dmg * rnd(0.9, 1.1) }); e.cd = 1; }
      if (e.boss) { e.slamT -= dt; if (e.slamT <= 0 && !e.tel && td < 420) { e.tel = { x: target.x, y: target.y, t: 1 }; e.slamT = 6; } }
      if (e.boss && e.spec && !e.sp) { e.spT -= dt; if (e.spT <= 0 && td < (e.spec === 'void' ? 480 : 520)) specStart(e, target); }
    } else {
      const hd = Math.hypot(e.hx - e.x, e.hy - e.y);
      if (hd > 6) { e.x += (e.hx - e.x) / hd * e.spd * 0.8 * sm * dt; e.y += (e.hy - e.y) / hd * e.spd * 0.8 * sm * dt; e.hp = Math.min(e.max, e.hp + e.max * 0.1 * dt); }
    }
    e.x = clamp(e.x, z.x + 40, z.x + z.w - 40); e.y = clamp(e.y, z.y + 40, z.y + z.h - 40);
  }
}
function snapshot(room) {
  return JSON.stringify({
    t: 'snap',
    e: room.enemies.map(e => e.dead ? [0, 0, 0, 1, null, null, 0, null] : [Math.round(e.x), Math.round(e.y), Math.round(e.hp), 0, e.tel ? Math.round(e.tel.x) : null, e.tel ? Math.round(e.tel.y) : null, e.tel ? Math.round(e.tel.t * 100) : 0,
      e.sp ? { k: e.sp.k, t: Math.round(e.sp.t * 100), T: Math.round(e.sp.T * 100), c: e.sp.c, x: e.sp.x, y: e.sp.y, r: e.sp.r, b: e.sp.b } : null]),
    p: [...room.players.values()].map(p => [p.id, Math.round(p.x), Math.round(p.y), Math.round(p.f * 100), Math.round(p.hp), Math.round(p.mh), p.lvl, p.stand, p.b, p.d, p.h ? 1 : 0])
  });
}
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.players.size === 0) continue;
    simulate(room, TICK);
    room.tick++;
    if (room.tick % 2 === 0) broadcast(room, snapshot(room));
  }
}, TICK * 1000);
setInterval(() => {
  const now = Date.now();
  for (const room of [...rooms.values()]) for (const c of [...room.players.values()]) if (now - c.last > 60000) close(c);
}, 15000);

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) if (room.lbData.size && (!room.lb || now - room.lb.at >= LB_EVERY)) broadcast(room, { t: 'lb', lb: computeLb(room) });
}, 30000);

/* ---------- HTTP ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/api/servers') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ servers: roomList() }));
  }
  if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  let rel;
  try { rel = decodeURIComponent(url); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel === '/') rel = '/index.html';
  let file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  /* Dự phòng: nếu thiếu public/index.html thì dùng index.html đặt ngay cạnh server.js */
  if (rel === '/index.html' && !fs.existsSync(file)) file = path.join(__dirname, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(rel === '/index.html' ? 'Máy chủ đang chạy nhưng thiếu public/index.html. Hãy đẩy thư mục public lên GitHub rồi triển khai lại.' : 'Không tìm thấy trang.');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});
server.on('upgrade', (req, socket) => {
  if ((req.url || '').split('?')[0] !== '/ws') return socket.destroy();
  const key = req.headers['sec-websocket-key'];
  if (!key) return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  attach(socket);
});
server.listen(PORT, () => console.log('Đảo Stand đang chạy tại cổng ' + PORT));
