import type { ItemStatus, PaymentMethod, StaffRole } from '@cafe/contracts';

export type StatusTone = 'green' | 'amber' | 'blue' | 'red' | 'muted';

export function formatOrderCode(id?: string): string {
  if (!id) return '';
  if (id.length <= 12) return id;
  return `#${id.slice(-6).toUpperCase()}`;
}

export function formatRole(role?: StaffRole | string): string {
  switch (role) {
    case 'SERVER':
      return 'Phục vụ';
    case 'BARISTA':
      return 'Pha chế';
    case 'MANAGER':
      return 'Quản lý';
    default:
      return role || '—';
  }
}

export function formatPaymentMethod(method?: PaymentMethod | string): string {
  switch (method) {
    case 'CASH':
      return 'Tiền mặt';
    case 'BANK_TRANSFER':
      return 'Chuyển khoản';
    default:
      return method || '—';
  }
}

export function formatOrderStatus(status?: string): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'OPEN':
      return { label: 'Đang phục vụ', tone: 'blue' };
    case 'PAYMENT_PENDING':
      return { label: 'Chờ thanh toán', tone: 'amber' };
    case 'PAID':
      return { label: 'Đã thanh toán', tone: 'green' };
    case 'CANCELLED':
      return { label: 'Đã hủy', tone: 'red' };
    default:
      return { label: status || '—', tone: 'muted' };
  }
}

export function formatTableState(
  operationalStatus?: string,
  status?: string,
): { label: string; tone: StatusTone } {
  if (operationalStatus !== 'ACTIVE')
    return { label: 'Ngừng dùng', tone: 'muted' };
  if (status === 'PAYMENT_PENDING')
    return { label: 'Chờ thanh toán', tone: 'amber' };
  if (status === 'OCCUPIED') return { label: 'Có khách', tone: 'blue' };
  return { label: 'Bàn trống', tone: 'green' };
}

export function formatMenuStatus(status?: string): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'CON_MON':
      return { label: 'Còn món', tone: 'green' };
    case 'TAM_HET':
      return { label: 'Tạm hết', tone: 'amber' };
    case 'NGUNG_BAN':
      return { label: 'Ngừng bán', tone: 'red' };
    default:
      return { label: status || 'Còn món', tone: 'muted' };
  }
}

export function formatItemStatus(status?: ItemStatus | string): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'CONFIRMED':
      return { label: 'Chờ pha chế', tone: 'amber' };
    case 'PREPARING':
      return { label: 'Đang pha chế', tone: 'blue' };
    case 'READY':
      return { label: 'Đã pha xong', tone: 'green' };
    case 'SERVED':
      return { label: 'Đã giao', tone: 'muted' };
    case 'UNAVAILABLE':
      return { label: 'Không thể phục vụ', tone: 'red' };
    case 'CANCELLED':
      return { label: 'Đã hủy', tone: 'red' };
    default:
      return { label: status || '—', tone: 'muted' };
  }
}
