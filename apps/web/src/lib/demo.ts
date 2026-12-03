import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export type Progress = 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED' | 'UNAVAILABLE' | 'CANCELLED';
export interface DemoLine { id: string; name: string; qty: number; price: number; note: string; status: Progress; reason?: string; paidQty: number; }
export interface DemoOrder { id: string; table: string; createdAt: number; status: 'PENDING' | 'OPEN' | 'PAYMENT_PENDING' | 'PAID' | 'CANCELLED'; lines: DemoLine[]; }

const initial: DemoOrder[] = [
  { id: 'ORD-1024', table: 'Bàn 03', createdAt: Date.now() - 8 * 60000, status: 'OPEN', lines: [
    { id: 'L1', name: 'Cà phê sữa đá', qty: 2, price: 32000, note: 'Ít đá', status: 'PREPARING', paidQty: 0 },
    { id: 'L2', name: 'Trà đào cam sả', qty: 1, price: 39000, note: '', status: 'READY', paidQty: 0 },
    { id: 'L3', name: 'Bạc xỉu', qty: 1, price: 35000, note: 'Ít ngọt', status: 'SERVED', paidQty: 0 },
  ] },
  { id: 'REQ-1025', table: 'Bàn 05', createdAt: Date.now() - 2 * 60000, status: 'PENDING', lines: [
    { id: 'L4', name: 'Matcha latte', qty: 2, price: 45000, note: 'Một nóng, một lạnh', status: 'CONFIRMED', paidQty: 0 },
  ] },
];
let orders = initial;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
export const getOrders = () => orders;
export function updateOrders(updater: (current: DemoOrder[]) => DemoOrder[]) { orders = updater(orders); notify(); }
export function useOrders() {
  const [, refresh] = useState(0);
  useEffect(() => { const fn = () => refresh((v) => v + 1); listeners.add(fn); return () => { listeners.delete(fn); }; }, []);
  return orders;
}
export function useLiveUpdates() {
  useEffect(() => {
    const socket = io({ autoConnect: true, reconnection: true, reconnectionAttempts: 3, timeout: 2500 });
    socket.on('connect', () => notify());
    socket.on('order:updated', notify);
    socket.on('order:pending', notify);
    socket.on('order:confirmed', notify);
    socket.on('item:updated', notify);
    return () => { socket.disconnect(); };
  }, []);
}
export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options?.headers } });
  if (!response.ok) throw new Error(`API ${response.status}`);
  return response.json() as Promise<T>;
}
export const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value);
export const timeAgo = (value: number) => { const mins = Math.max(0, Math.floor((Date.now() - value) / 60000)); return mins < 1 ? 'Vừa xong' : `${mins} phút trước`; };
