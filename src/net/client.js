// For the phones: connects to the TV that hosts `room`, reconnects automatically, and exposes the latest state.
// onOpen(send) runs on every (re)connect, so the phone can identify itself again.
import { useCallback, useEffect, useRef, useState } from 'react';
import { CONN_OPTIONS, DEAD_AFTER, Peer, PEER_OPTIONS, PING_EVERY, hostPeerId, randomId } from './peer.js';

const OPEN_TIMEOUT = 20000; // reaching the PeerJS server and the TV (possibly via a relay) takes a few seconds
// When nobody hosts the code, the PeerJS server says so after about 5 seconds. A phone that was already
// connected keeps trying for a while (the TV may be reloading); a fresh join gives up at once (likely a typo).
const PATIENCE = 10;

export function useClient(room, onOpen) {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [connected, setConnected] = useState(false);
  const [replaced, setReplaced] = useState(false);
  const sendRef = useRef(() => {});
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    setState(null);
    setConnected(false);
    if (!room) return;

    let stopped = false;
    let peer = null;
    let conn = null;
    let timer;
    let attemptAt = 0;
    let lastSeen = 0;
    let everOpen = false;
    let misses = 0;
    const send = (m) => conn?.open && conn.send(m);
    sendRef.current = send;

    // Every attempt starts over with a fresh peer: the simplest way to recover from anything.
    const teardown = () => {
      const p = peer;
      peer = conn = null;
      p?.destroy();
    };
    const retry = (delay) => {
      if (stopped) return;
      clearTimeout(timer);
      teardown();
      setConnected(false);
      timer = setTimeout(connect, delay);
    };
    const giveUp = () => {
      stopped = true;
      clearTimeout(timer);
      teardown();
      setConnected(false);
    };

    function connect() {
      if (stopped) return;
      teardown();
      attemptAt = Date.now();
      const p = (peer = new Peer(`fl-${randomId()}`, PEER_OPTIONS));
      clearTimeout(timer);
      timer = setTimeout(() => retry(0), OPEN_TIMEOUT);

      p.on('open', () => {
        if (peer !== p) return;
        const c = (conn = p.connect(hostPeerId(room), CONN_OPTIONS));
        c.on('open', () => {
          if (conn !== c) return;
          clearTimeout(timer);
          everOpen = true;
          misses = 0;
          lastSeen = Date.now();
          setConnected(true);
          onOpenRef.current?.(send);
        });
        c.on('data', (m) => {
          if (conn !== c || !m) return;
          lastSeen = Date.now();
          if (m.type === 'state') setState(m.state);
          else if (m.type === 'error') setError({ message: m.message, action: m.action, at: Date.now() });
          else if (m.type === 'replaced') {
            giveUp(); // opened in another tab or on another device
            setReplaced(true);
          }
        });
        c.on('close', () => conn === c && retry(1000));
        c.on('error', () => conn === c && retry(1000));
      });
      p.on('disconnected', () => {
        // Lost the PeerJS server. Fine while connected to the TV; otherwise start over.
        if (peer === p && !conn?.open) retry(2000);
      });
      p.on('error', (err) => {
        if (peer !== p) return;
        if (err.type === 'peer-unavailable') {
          if (++misses > (everOpen ? PATIENCE : 0)) {
            giveUp();
            return setError({ message: 'Nincs ilyen szoba. Nézd meg a kódot a TV-n!', action: 'room', at: Date.now() });
          }
          return retry(1000);
        }
        if (err.type === 'browser-incompatible') {
          giveUp();
          return setError({ message: 'Ez a böngésző nem tud csatlakozni (nincs WebRTC).', action: 'room', at: Date.now() });
        }
        retry(2000);
      });
    }

    const beat = setInterval(() => {
      if (!conn?.open) return;
      if (Date.now() - lastSeen > DEAD_AFTER) retry(0);
      else conn.send({ type: 'ping' });
    }, PING_EVERY);

    // Phones drop connections while the screen is locked: check right away when it wakes up.
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || stopped) return;
      const now = Date.now();
      if (conn?.open ? now - lastSeen > PING_EVERY * 2 : now - attemptAt > 5000) retry(0);
    };
    document.addEventListener('visibilitychange', onVisible);
    connect();

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(beat);
      document.removeEventListener('visibilitychange', onVisible);
      teardown();
    };
  }, [room]);

  const send = useCallback((m) => sendRef.current(m), []);
  return { state, error, setError, connected, replaced, send };
}
