import { useState, useEffect, useRef } from 'react';

export const useLiveSignal = (url = '/ws/live') => {
  const [signal, setSignal] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  useEffect(() => {
    const connect = () => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        // If we're in dev mode with Vite on port 5173, the API is probably on 8000
        // We'll use the window.location.host but handle dev environments if needed
        const host = window.location.port === '5173' ? 'localhost:8000' : window.location.host;
        const wsUrl = url.startsWith('ws') ? url : `${protocol}//${host}${url}`;
        
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          setIsConnected(true);
          console.log('WebSocket connected to live signal');
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setSignal(data);
          } catch (e) {
            console.error('Error parsing live signal', e);
          }
        };

        ws.onclose = () => {
          setIsConnected(false);
          // Auto-reconnect
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log('Attempting to reconnect...');
            connect();
          }, 3000);
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          ws.close();
        };
      } catch (err) {
        console.error('WebSocket setup error', err);
      }
    };

    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [url]);

  return { signal, isConnected };
};
