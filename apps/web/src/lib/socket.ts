import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketRoomJoinPayload,
} from '@cafe/contracts';
import { expireLogin, getToken } from './api';

export function useRealtime(
  payload: SocketRoomJoinPayload | null,
  refresh: () => void,
) {
  const latest = useRef(refresh);
  latest.current = refresh;
  const [status, setStatus] = useState('Đang kết nối…');
  const room = JSON.stringify(payload);
  const token =
    payload?.room === 'pos' || payload?.room === 'kds' ? getToken() : '';
  useEffect(() => {
    if (room === 'null') {
      setStatus('');
      return;
    }
    let connected = false;
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
      auth: token ? { token } : {},
      reconnection: true,
    });
    socket.on('connect', () => {
      socket.emit(
        'room:join',
        JSON.parse(room) as SocketRoomJoinPayload,
        (ack) => {
          connected = Boolean(ack.ok);
          setStatus(
            ack.ok
              ? 'Đã kết nối trực tiếp'
              : ack.error?.message || 'Không thể tham gia kênh',
          );
          latest.current();
        },
      );
    });
    socket.on('disconnect', () => {
      connected = false;
      setStatus('Mất kết nối, đang thử lại…');
    });
    socket.on('connect_error', (error) => {
      connected = false;
      setStatus('Chưa kết nối trực tiếp, đang tải định kỳ');
      if (error.message === 'UNAUTHORIZED' && token) expireLogin(token);
    });
    for (const event of [
      'order:pending',
      'order:confirmed',
      'order:updated',
      'item:updated',
      'session:closed',
    ] as const)
      socket.on(event, () => latest.current());
    const poll = window.setInterval(() => {
      if (!connected && document.visibilityState !== 'hidden') {
        latest.current();
      }
    }, 10_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisibility);
      socket.disconnect();
    };
  }, [room, token]);
  return status;
}
