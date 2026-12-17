// Game server: serves the built app (dist/) and relays game state over WebSocket.
// Runs on a laptop over WiFi, or online (see render.yaml). Each TV gets its own room.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Game, GameError } from './game.js';

const PORT = Number(process.env.PORT) || 3000;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(root, 'cards', f), 'utf8'));

const extra = readJson('extra.json');
const spicy = readJson('spicy.json');
const english = readJson('en.json');
const dedupe = (arr) => [...new Set(arr)];
const decks = {
  classic: {
    black: [...readJson('pdf-black.json'), ...extra.black],
    white: dedupe([...readJson('pdf-white.json'), ...extra.white]),
  },
  spicy: { black: spicy.black, white: dedupe(spicy.white) },
  english: { black: english.black, white: dedupe(english.white) },
  likely: { black: readJson('likely.json').prompts.map((text) => ({ text, pick: 1 })) },
};


function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  // Typical home/office WiFi ranges first.
  const rank = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
  return out.sort((a, b) => rank(a) - rank(b));
}
const lanUrl = `http://${lanAddresses()[0] ?? 'localhost'}:${PORT}`;

// ---- static files ----

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(dist, urlPath);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html'); // SPA fallback (/tv etc.)
  }
  if (!fs.existsSync(file)) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Nincs build. Futtasd: npm start');
  }
  const ext = path.extname(file);
  res.writeHead(200, {
    'content-type': TYPES[ext] ?? 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  fs.createReadStream(file).pipe(res);
});

// ---- rooms ----
// Every TV opens its own room; phones join it with the room's 4-letter code.
// That way several groups can share one online server.

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: easy to mix up with 1 and 0
const ROOM_TTL = 3 * 60 * 60 * 1000; // empty rooms are dropped after 3 hours
const rooms = new Map(); // code -> { code, game, sockets: Map(playerId -> ws), lastActive }

function createRoom() {
  let code;
  do {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  const room = { code, game: new Game(decks), sockets: new Map(), lastActive: Date.now() };
  rooms.set(code, room);
  return room;
}

const findRoom = (code) => rooms.get(String(code ?? '').trim().toUpperCase());

// ---- sockets ----

const wss = new WebSocketServer({ server, path: '/ws' });

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(room) {
  const { game, code } = room;
  for (const ws of wss.clients) {
    if (ws.room !== room) continue;
    if (ws.role === 'tv') send(ws, { type: 'state', state: { ...game.publicView(), room: code, lanUrl } });
    else if (ws.playerId) send(ws, { type: 'state', state: { ...game.playerView(ws.playerId), room: code } });
  }
}

// Take a socket's player out of its room (when it joins another room or closes).
function detach(ws) {
  const room = ws.room;
  if (room && ws.playerId && room.sockets.get(ws.playerId) === ws) {
    room.sockets.delete(ws.playerId);
    room.game.disconnect(ws.playerId);
    broadcast(room);
  }
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    try {
      if (msg.type === 'tv') {
        // A TV that reloads keeps its room; an unknown code (e.g. after a server restart) gets a new one.
        ws.role = 'tv';
        ws.room = findRoom(msg.room) ?? createRoom();
      } else if (msg.type === 'join') {
        const room = findRoom(msg.room);
        if (!room) throw new GameError('Nincs ilyen szoba. Nézd meg a kódot a TV-n!');
        const id = String(msg.id ?? '').slice(0, 64);
        if (!id) throw new GameError('Hiányzó azonosító.');
        room.game.join(id, msg.name);
        if (ws.room !== room) detach(ws);
        const old = room.sockets.get(id);
        if (old && old !== ws) old.close(4000, 'replaced');
        ws.room = room;
        ws.playerId = id;
        room.sockets.set(id, ws);
        send(ws, { type: 'joined', id, room: room.code });
      } else {
        const room = ws.room;
        if (!room) return;
        const game = room.game;
        switch (msg.type) {
          case 'leave':
            if (ws.playerId) {
              game.leave(ws.playerId);
              room.sockets.delete(ws.playerId);
              ws.playerId = null;
            }
            break;
          case 'start':
            game.start();
            break;
          case 'submit':
            requirePlayer(ws);
            game.submit(ws.playerId, msg.cards);
            break;
          case 'vote':
            requirePlayer(ws);
            game.vote(ws.playerId, msg.entryId);
            break;
          case 'skip':
            game.skip();
            break;
          case 'next':
            game.next();
            break;
          case 'mode':
            game.setMode(msg.mode);
            break;
          case 'menu':
            game.toLobby();
            break;
          default:
            return;
        }
      }
    } catch (err) {
      if (err instanceof GameError) send(ws, { type: 'error', message: err.message, action: msg.type });
      else console.error(err);
    }
    if (ws.room) {
      ws.room.lastActive = Date.now();
      broadcast(ws.room);
    }
  });

  ws.on('close', () => detach(ws));
});

function requirePlayer(ws) {
  if (!ws.playerId) throw new GameError('Előbb csatlakozz a játékhoz.');
}

// Drop dead connections (phones that went to sleep without closing the socket),
// and rooms nobody has been connected to for a while.
setInterval(() => {
  const used = new Set();
  for (const ws of wss.clients) {
    if (ws.room) used.add(ws.room);
    if (!ws.isAlive) ws.terminate();
    else {
      ws.isAlive = false;
      ws.ping();
    }
  }
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (used.has(room)) room.lastActive = now;
    else if (now - room.lastActive > ROOM_TTL) rooms.delete(code);
  }
}, 10000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  Fekete Lap fut!');
  for (const [mode, d] of Object.entries(decks)) {
    console.log(`    ${mode.padEnd(8)} ${d.black.length} fekete${d.white ? `, ${d.white.length} fehér` : ''} lap`);
  }
  console.log();
  console.log(`  TV:        ${lanUrl}/tv`);
  console.log(`  Telefonok: ${lanUrl}  (vagy olvasd be a QR-kódot a TV-n)\n`);
  const others = lanAddresses().slice(1);
  if (others.length) console.log(`  Más hálózati címek: ${others.join(', ')}\n`);
});
