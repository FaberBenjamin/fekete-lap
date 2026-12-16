// Local game server: serves the built app (dist/) and relays game state over WebSocket.
// Everything stays on your machine and your WiFi.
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
const cards = {
  black: [...readJson('pdf-black.json'), ...extra.black],
  white: [...new Set([...readJson('pdf-white.json'), ...extra.white])],
};
const game = new Game(cards);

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

// ---- sockets ----

const wss = new WebSocketServer({ server, path: '/ws' });
const playerSockets = new Map(); // playerId -> ws (latest connection wins)

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast() {
  for (const ws of wss.clients) {
    if (ws.role === 'tv') send(ws, { type: 'state', state: { ...game.publicView(), lanUrl } });
    else if (ws.playerId) send(ws, { type: 'state', state: game.playerView(ws.playerId) });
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
      switch (msg.type) {
        case 'tv':
          ws.role = 'tv';
          break;
        case 'join': {
          const id = String(msg.id ?? '').slice(0, 64);
          if (!id) throw new GameError('Hiányzó azonosító.');
          game.join(id, msg.name);
          const old = playerSockets.get(id);
          if (old && old !== ws) old.close(4000, 'replaced');
          ws.playerId = id;
          playerSockets.set(id, ws);
          send(ws, { type: 'joined', id });
          break;
        }
        case 'leave':
          if (ws.playerId) {
            game.leave(ws.playerId);
            playerSockets.delete(ws.playerId);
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
        default:
          return;
      }
    } catch (err) {
      if (err instanceof GameError) send(ws, { type: 'error', message: err.message, action: msg.type });
      else console.error(err);
    }
    broadcast();
  });

  ws.on('close', () => {
    if (ws.playerId && playerSockets.get(ws.playerId) === ws) {
      playerSockets.delete(ws.playerId);
      game.disconnect(ws.playerId);
      broadcast();
    }
  });
});

function requirePlayer(ws) {
  if (!ws.playerId) throw new GameError('Előbb csatlakozz a játékhoz.');
}

// Drop dead connections (phones that went to sleep without closing the socket).
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) ws.terminate();
    else {
      ws.isAlive = false;
      ws.ping();
    }
  }
}, 10000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Fekete Lap fut! (${cards.black.length} fekete, ${cards.white.length} fehér lap)\n`);
  console.log(`  TV:        ${lanUrl}/tv`);
  console.log(`  Telefonok: ${lanUrl}  (vagy olvasd be a QR-kódot a TV-n)\n`);
  const others = lanAddresses().slice(1);
  if (others.length) console.log(`  Más hálózati címek: ${others.join(', ')}\n`);
});
