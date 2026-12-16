import { useCallback, useEffect, useRef, useState } from 'react';

const wsUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

// Connects to the game server, reconnects automatically, and exposes the latest state.
// onOpen(send) runs on every (re)connect, so the client can identify itself again.
export function useGame(onOpen) {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [connected, setConnected] = useState(false);
  const [replaced, setReplaced] = useState(false);
  const wsRef = useRef(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    let stopped = false;
    let timer;

    function connect() {
      clearTimeout(timer);
      const ws = new WebSocket(wsUrl());
      wsRef.current = ws;
      const send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
      ws.onopen = () => {
        setConnected(true);
        onOpenRef.current?.(send);
      };
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'state') setState(m.state);
        else if (m.type === 'error') setError({ message: m.message, action: m.action, at: Date.now() });
      };
      ws.onclose = (e) => {
        if (wsRef.current !== ws) return;
        setConnected(false);
        if (e.code === 4000) return setReplaced(true); // opened in another tab
        if (!stopped) timer = setTimeout(connect, 1000);
      };
    }

    // Phones kill sockets when the screen locks; reconnect right away when it wakes.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && wsRef.current?.readyState > 1 && !stopped) connect();
    };
    document.addEventListener('visibilitychange', onVisible);
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      wsRef.current?.close();
    };
  }, []);

  const send = useCallback((m) => {
    const ws = wsRef.current;
    if (ws?.readyState === 1) ws.send(JSON.stringify(m));
  }, []);

  return { state, error, setError, connected, replaced, send };
}
