import { useEffect, useRef, useState } from 'react';

const EVENTS_URL = 'http://localhost:8080/api/events';

/**
 * Subscribes to the backend's change stream (Server-Sent Events) and calls onChange
 * whenever a card, comment or project changes. Bursts of changes are coalesced into one call,
 * and the data is refreshed again after the connection comes back so nothing is missed.
 * Returns true while the live connection is up.
 */
export default function useLiveUpdates(onChange) {
  const [connected, setConnected] = useState(false);
  const callback = useRef(onChange);
  callback.current = onChange;

  useEffect(() => {
    if (typeof EventSource === 'undefined') return undefined;

    let timer = null;
    let firstConnect = true;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => callback.current && callback.current(), 150);
    };

    const source = new EventSource(EVENTS_URL);
    source.addEventListener('hello', () => {
      setConnected(true);
      if (!firstConnect) refresh(); // we may have missed changes while disconnected
      firstConnect = false;
    });
    source.addEventListener('change', refresh);
    source.onerror = () => setConnected(false); // EventSource reconnects by itself

    return () => {
      clearTimeout(timer);
      source.close();
    };
  }, []);

  return connected;
}
