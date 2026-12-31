// Peer-to-peer networking: the TV runs the game and the phones connect straight to it (WebRTC, via PeerJS).
// PeerJS's free public server only introduces them to each other; the game itself flows TV <-> phone.
// If a direct connection isn't possible (some mobile networks), PeerJS's free TURN servers relay it.
export { Peer } from 'peerjs';

// Room codes are global on the public PeerJS server: prefix them with something unique to this game.
export const hostPeerId = (code) => `feketelap-v1-${code}`;

export const PEER_OPTIONS = { debug: 1 }; // log errors only
export const CONN_OPTIONS = { reliable: true, serialization: 'json' };

// Both sides ping every few seconds; a connection that stays silent longer than DEAD_AFTER is dead
// (phones that lock their screen often vanish without closing the connection).
export const PING_EVERY = 4000;
export const DEAD_AFTER = 15000;

export const randomId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
