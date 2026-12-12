import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketRoomJoinPayload,
} from '@cafe/contracts';
import { clearLogin, getToken } from './api';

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
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
      auth: token ? { token } : {},
      reconnection: true,
    });
    socket.on('connect', () => {
      socket.emit(
        'room:join',
        JSON.parse(room) as SocketRoomJoinPayload,
        (ack) => {
          setStatus(
            ack.ok
              ? 'Đã kết nối trực tiếp'
              : ack.error?.message || 'Không thể tham gia kênh',
          );
          latest.current();
        },
      );
    });
    socket.on('disconnect', () => setStatus('Mất kết nối, đang thử lại…'));
    socket.on('connect_error', (error) => {
      setStatus('Chưa kết nối trực tiếp, đang tải định kỳ');
      if (error.message === 'UNAUTHORIZED' && token) clearLogin();
    });
    for (const event of [
      'order:pending',
      'order:confirmed',
      'order:updated',
      'item:updated',
      'session:closed',
    ] as const)
      socket.on(event, () => latest.current());
    const poll = window.setInterval(() => latest.current(), 10_000);
    return () => {
      clearInterval(poll);
      socket.disconnect();
    };
  }, [room, token]);
  return status;
}
