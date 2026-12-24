import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  MenuItem,
  OrderDto,
  OrderItemDto,
  PendingOrderRequestDto,
  PublicTableDto,
} from '@cafe/contracts';
import { money } from '../../lib/api';
import { formatItemStatus, formatOrderCode } from '../../lib/format';
import { prefersReducedMotion, useTween } from '../../lib/motion';

export { useTween };

export const MENU_ICON_PATHS = {
  search: 'M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  bag: 'M3 10h18l-2 10H5L3 10Zm4 0 4-6m6 6-4-6M9 14v3m3-3v3m3-3v3',
  qr: 'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h3v3h3v3m0-6v1m-6 4v1',
  down: 'm6 9 6 6 6-6',
  arrowDown: 'M12 5v14m-5-5 5 5 5-5',
  right: 'm9 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  info: 'M12 11v5m0-8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  split:
    'M12 21v-8a5 5 0 0 0-5-5H3m4-4L3 8l4 4m5 4v-3a5 5 0 0 1 5-5h4m-4-4 4 4-4 4',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  check: 'm5 12 5 5 9-10',
} as const;

export type MenuIconName = keyof typeof MENU_ICON_PATHS;

export function MenuIcon({
  name,
  size = 20,
}: {
  name: MenuIconName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="moc-icon"
    >
      <path d={MENU_ICON_PATHS[name]} />
    </svg>
  );
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function drinkInitials(name: string): string {
  return name
    .replace('®', '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] || '')
    .join('')
    .toUpperCase();
}

let revealObserver: IntersectionObserver | null = null;

export function useReveal(depKey?: string | number) {
  useEffect(() => {
    const nodes = document.querySelectorAll('.moc-reveal:not([data-shown])');
    if (!nodes.length) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      prefersReducedMotion()
    ) {
      nodes.forEach((el) => el.setAttribute('data-shown', ''));
      return;
    }
    revealObserver ??= new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-shown', '');
            revealObserver?.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -4% 0px', threshold: 0.05 },
    );
    nodes.forEach((el) => revealObserver?.observe(el));
  }, [depKey]);
}

export function flyToCart(
  source: Element | null | undefined,
  imageUrl?: string | null,
  label?: string,
) {
  if (!source || prefersReducedMotion() || typeof document === 'undefined')
    return;
  const fromRect = source.getBoundingClientRect();
  if (!fromRect.width || !fromRect.height) return;
  const target = [
    ...document.querySelectorAll<HTMLElement>('[data-cart-target]'),
  ].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight;
  });
  const toRect =
    target?.getBoundingClientRect() ??
    new DOMRect(window.innerWidth - 80, window.innerHeight - 60, 40, 40);
  const size = Math.min(fromRect.width, 96);

  const flyer = imageUrl
    ? Object.assign(document.createElement('img'), {
        src: imageUrl,
        alt: '',
      })
    : Object.assign(document.createElement('span'), {
        textContent: drinkInitials(label || 'G18'),
      });

  Object.assign(flyer.style, {
    position: 'fixed',
    left: `${fromRect.left + fromRect.width / 2 - size / 2}px`,
    top: `${fromRect.top + fromRect.height / 2 - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '50%',
    objectFit: 'contain',
    backgroundColor: imageUrl ? '#f2f2f3' : '#111111',
    color: '#ffffff',
    display: 'grid',
    placeItems: 'center',
    fontWeight: '700',
    fontSize: '18px',
    padding: imageUrl ? '8px' : '0',
    zIndex: '60',
    pointerEvents: 'none',
    boxShadow: '0 12px 30px rgba(17, 17, 17, 0.24)',
  });
  document.body.append(flyer);
  const dx =
    toRect.left + toRect.width / 2 - (fromRect.left + fromRect.width / 2);
  const dy =
    toRect.top + toRect.height / 2 - (fromRect.top + fromRect.height / 2);
  if (typeof flyer.animate !== 'function') {
    flyer.remove();
    return;
  }
  flyer.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      {
        transform: `translate(${dx * 0.45}px, ${Math.min(dy * 0.45, 0) - 84}px) scale(0.7)`,
        opacity: 1,
        offset: 0.45,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.14)`, opacity: 0.45 },
    ],
    { duration: 680, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
  ).onfinish = () => {
    flyer.remove();
    target?.animate?.(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.14)' },
        { transform: 'scale(1)' },
      ],
      { duration: 340, easing: 'ease-out' },
    );
  };
}

export function DrinkPhoto({
  name,
  imageUrl,
  sizeClass = 'is-card',
  dim = false,
}: {
  name: string;
  imageUrl?: string | null;
  sizeClass?: 'is-card' | 'is-thumb' | 'is-order' | 'is-hero';
  dim?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const src = imageUrl && !failed ? imageUrl : '';

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [imageUrl]);

  return (
    <span
      data-photo
      className={`moc-photo ${sizeClass}${src && !loaded ? ' moc-shimmer' : ''}${dim ? ' is-dim' : ''}`}
    >
      {src ? (
        <img
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true);
          }}
          src={src}
          alt=""
          loading={sizeClass === 'is-hero' ? 'eager' : 'lazy'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`moc-photo-img${loaded ? ' is-loaded' : ''}`}
        />
      ) : (
        <span className="moc-photo-fallback" aria-hidden="true">
          {drinkInitials(name)}
        </span>
      )}
    </span>
  );
}

export function MenuNotice({
  tone = 'info',
  icon = 'info',
  role = 'status',
  children,
}: {
  tone?: 'info' | 'warn' | 'error' | 'ok';
  icon?: MenuIconName;
  role?: 'status' | 'alert';
  children: ReactNode;
}) {
  return (
    <div role={role} className={`moc-notice is-${tone}`}>
      <span className="moc-notice-icon">
        <MenuIcon name={icon} size={16} />
      </span>
      <div className="moc-notice-body">{children}</div>
    </div>
  );
}

export function DrinkCardAction({
  qty,
  priceVnd,
  name,
  disabled,
  onAdd,
  onChange,
}: {
  qty: number;
  priceVnd: number;
  name: string;
  disabled?: boolean;
  onAdd: (sourceEl: Element | null) => void;
  onChange: (delta: number) => void;
}) {
  const active = qty > 0;
  return (
    <div className="moc-card-action">
      <div
        className={`moc-stepper${active ? ' is-dark' : ' is-price'}${disabled ? ' is-disabled' : ''}`}
      >
        {active ? (
          <>
            <button
              type="button"
              className="moc-stepper-btn"
              aria-label={`Giảm ${name}`}
              disabled={disabled}
              onClick={() => onChange(-1)}
            >
              <MenuIcon name="minus" size={15} />
            </button>
            <span key={qty} className="moc-stepper-qty">
              {qty}
            </span>
          </>
        ) : (
          <span
            className="moc-stepper-price"
            onClick={(event) => {
              if (disabled) return;
              onAdd(
                event.currentTarget
                  .closest('.menu-card')
                  ?.querySelector('[data-photo]') ?? null,
              );
            }}
          >
            {money(priceVnd)}
          </span>
        )}
        <button
          type="button"
          className="moc-stepper-btn moc-stepper-add"
          aria-label={`Thêm ${name}`}
          disabled={disabled}
          onClick={(event) => {
            if (!active) {
              onAdd(
                event.currentTarget
                  .closest('.menu-card')
                  ?.querySelector('[data-photo]') ?? null,
              );
            } else {
              onChange(1);
            }
          }}
        >
          <MenuIcon name="plus" size={15} />
        </button>
      </div>
      {active && (
        <span className="moc-unit-caption">{money(priceVnd)} / ly</span>
      )}
    </div>
  );
}

export function LineStepper({
  qty,
  name,
  disabled,
  decreaseLabel,
  increaseLabel,
  onChange,
}: {
  qty: number;
  name: string;
  disabled?: boolean;
  decreaseLabel?: string;
  increaseLabel?: string;
  onChange: (delta: number) => void;
}) {
  return (
    <div className={`moc-stepper is-soft${disabled ? ' is-disabled' : ''}`}>
      <button
        type="button"
        className="moc-stepper-btn"
        aria-label={decreaseLabel ?? `Giảm số lượng ${name}`}
        disabled={disabled}
        onClick={() => onChange(-1)}
      >
        <MenuIcon name="minus" size={15} />
      </button>
      <span key={qty} className="moc-stepper-qty">
        {qty}
      </span>
      <button
        type="button"
        className="moc-stepper-btn"
        aria-label={increaseLabel ?? `Tăng số lượng ${name}`}
        disabled={disabled}
        onClick={() => onChange(1)}
      >
        <MenuIcon name="plus" size={15} />
      </button>
    </div>
  );
}

export function QrTableSheet({
  open,
  tables,
  selectedQr,
  onClose,
  onSelect,
}: {
  open: boolean;
  tables: PublicTableDto[];
  selectedQr: string;
  onClose: () => void;
  onSelect: (qrCode: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;
  const selectedTable = tables.find((t) => t.qrCode === selectedQr);

  return (
    <div
      className="moc-sheet-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-sheet-title"
    >
      <button
        type="button"
        aria-label="Đóng chọn bàn"
        tabIndex={-1}
        className="moc-sheet-backdrop"
        onClick={onClose}
      />
      <div className="moc-sheet-panel">
        <span className="moc-sheet-handle" aria-hidden="true" />
        <div className="moc-sheet-head">
          <h2 id="qr-sheet-title">Quét mã QR tại bàn</h2>
          <button
            type="button"
            autoFocus
            aria-label="Đóng"
            className="moc-circle-btn"
            onClick={onClose}
          >
            <MenuIcon name="close" size={18} />
          </button>
        </div>

        <div className="moc-scan-box" aria-hidden="true">
          <MenuIcon name="qr" size={62} />
          <span className="moc-scan-corner tl" />
          <span className="moc-scan-corner tr" />
          <span className="moc-scan-corner bl" />
          <span className="moc-scan-corner br" />
          <span className="moc-scan-beam" />
        </div>

        <p className="moc-sheet-desc">
          Mở camera điện thoại quét mã QR dán trên bàn, hoặc chọn nhanh bàn đang
          ngồi bên dưới.
        </p>

        {tables.length === 0 ? (
          <p className="moc-sheet-empty">Hiện chưa có bàn khả dụng.</p>
        ) : (
          <div className="moc-table-grid">
            {tables.map((table) => {
              const active = table.qrCode === selectedQr;
              return (
                <button
                  key={table.id}
                  type="button"
                  aria-pressed={active}
                  className={`moc-table-choice-btn${active ? ' is-active' : ''}`}
                  onClick={() => onSelect(table.qrCode)}
                >
                  <strong>{table.code}</strong>
                  <span>{table.area}</span>
                </button>
              );
            })}
          </div>
        )}

        {selectedQr && (
          <button
            type="button"
            className="moc-pill-btn is-soft is-full"
            onClick={() => onSelect('')}
          >
            Rời {selectedTable ? selectedTable.name : selectedQr}
          </button>
        )}
      </div>
    </div>
  );
}

function OrderItemNoteEditor({
  item,
  disabled,
  onSave,
}: {
  item: OrderItemDto;
  disabled: boolean;
  onSave: (note: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(item.note ?? '');
  useEffect(() => {
    setDraft(item.note ?? '');
  }, [item.note]);
  const dirty = draft !== (item.note ?? '');

  return (
    <form
      className="moc-inline-note-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!dirty || disabled) return;
        void onSave(draft);
      }}
    >
      <label className="moc-inline-note-label">
        <span className="sr-only">Ghi chú cho {item.name}</span>
        <input
          type="text"
          enterKeyHint="done"
          className="moc-pill-input"
          value={draft}
          maxLength={1000}
          disabled={disabled}
          placeholder="Thêm ghi chú, nhấn Enter để lưu…"
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      {dirty && (
        <button
          type="submit"
          className="moc-pill-btn is-dark is-compact"
          disabled={disabled}
        >
          Lưu
        </button>
      )}
    </form>
  );
}

export function CustomerOrderCard({
  pending,
  order,
  menuById,
  busy,
  onCancelPending,
  onUpdateItem,
  onScrollToMenu,
}: {
  pending: PendingOrderRequestDto | null;
  order: OrderDto | null;
  menuById: Map<string, MenuItem>;
  busy: boolean;
  onCancelPending: () => void;
  onUpdateItem: (itemId: string, body: object) => Promise<void>;
  onScrollToMenu: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!pending) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pending]);

  if (pending) {
    const createdMs = Date.parse(pending.createdAt);
    const expiresMs = Date.parse(pending.expiresAt);
    const totalSeconds = Math.max(1, Math.round((expiresMs - createdMs) / 1000));
    const remainingSeconds = Math.max(0, Math.ceil((expiresMs - now) / 1000));
    const progressPct = Math.min(
      100,
      Math.max(0, (remainingSeconds / totalSeconds) * 100),
    );

    return (
      <section className="moc-order-card" aria-labelledby="pending-order-title">
        <div className="moc-order-head">
          <div className="moc-order-head-copy">
            <p className="moc-order-eyebrow">
              <span className="moc-dot is-amber is-pulse" aria-hidden="true" />
              Yêu cầu chờ duyệt
            </p>
            <h2 id="pending-order-title">Đang chờ nhân viên duyệt</h2>
          </div>
          <span className="moc-order-chip mono-code" title={pending.id}>
            {formatOrderCode(pending.id)}
          </span>
        </div>

        <div className="moc-countdown">
          <div className="moc-countdown-row">
            <span>
              Hết hạn lúc{' '}
              {new Date(pending.expiresAt).toLocaleTimeString('vi-VN')}
            </span>
            <strong className="tabular">
              {Math.floor(remainingSeconds / 60)}:
              {String(remainingSeconds % 60).padStart(2, '0')}
            </strong>
          </div>
          <div className="moc-countdown-track" aria-hidden="true">
            <div
              className="moc-countdown-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <ul className="moc-order-lines">
          {pending.items.map((item) => {
            const matched = menuById.get(item.menuItemId);
            return (
              <li className="moc-order-line" key={item.id}>
                <div className="moc-order-line-row">
                  <DrinkPhoto
                    name={item.name}
                    imageUrl={matched?.imageUrl}
                    sizeClass="is-order"
                  />
                  <div className="moc-order-line-info">
                    <div className="moc-order-line-top">
                      <p className="moc-order-line-name">
                        <strong>{item.name}</strong> × {item.quantity}
                      </p>
                      <span className="moc-order-line-price tabular">
                        {money(item.unitPriceVnd * item.quantity)}
                      </span>
                    </div>
                    {item.note && (
                      <p className="moc-order-line-note">{item.note}</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <dl className="moc-totals-grid is-single">
          <div>
            <dt>Tổng dự kiến</dt>
            <dd className="tabular">{money(pending.totalVnd)}</dd>
          </div>
        </dl>

        <button
          type="button"
          className="moc-pill-btn is-white is-full"
          disabled={busy}
          onClick={onCancelPending}
        >
          Hủy yêu cầu
        </button>
      </section>
    );
  }

  if (!order) return null;

  const editable = order.status === 'OPEN';
  const waitingForPayment = order.status === 'PAYMENT_PENDING';
  const hasUnavailable = order.items.some(
    (item) => item.status === 'UNAVAILABLE',
  );
  const billableItems = order.items.filter(
    (item) => item.status !== 'CANCELLED',
  );
  const totalUnits = billableItems.reduce((sum, i) => sum + i.quantity, 0);
  const paidUnits = billableItems.reduce((sum, i) => sum + i.paidQuantity, 0);

  return (
    <section className="moc-order-card" aria-labelledby="active-order-title">
      <div className="moc-order-head">
        <div className="moc-order-head-copy">
          <p className="moc-order-eyebrow">
            <span className="moc-dot is-green" aria-hidden="true" />
            Đang theo dõi trực tiếp
          </p>
          <h2 id="active-order-title">Đơn hàng của bạn · {order.tableCode}</h2>
        </div>
        <span className="moc-order-chip tabular">
          Đã trả {paidUnits}/{totalUnits} ly
        </span>
      </div>

      {waitingForPayment && (
        <MenuNotice tone="warn" icon="clock">
          Đơn đang chờ thanh toán. Nhờ phục vụ mở lại đơn để gọi thêm, sửa hoặc
          hủy món.
        </MenuNotice>
      )}

      <ul className="moc-order-lines">
        {order.items.map((item) => {
          const matched = menuById.get(item.menuItemId);
          const statusInfo = formatItemStatus(item.status);
          const statusText = `${statusInfo.label}${item.unavailableReason ? ` — ${item.unavailableReason}` : ''}`;
          const cancelled = item.status === 'CANCELLED';
          const isBillable = !['CANCELLED', 'UNAVAILABLE'].includes(
            item.status,
          );
          const lineAmount = cancelled
            ? 0
            : item.unitPriceVnd * item.quantity;

          return (
            <li className="moc-order-line" key={item.id}>
              <div className="moc-order-line-row">
                <DrinkPhoto
                  name={item.name}
                  imageUrl={matched?.imageUrl}
                  sizeClass="is-order"
                  dim={cancelled}
                />
                <div className="moc-order-line-info">
                  <div className="moc-order-line-top">
                    <p
                      className={`moc-order-line-name${cancelled ? ' is-struck' : ''}`}
                    >
                      <b>
                        {item.name} × {item.quantity}
                      </b>
                    </p>
                    <span className="moc-order-line-price tabular">
                      {money(lineAmount)}
                    </span>
                  </div>

                  <div className="moc-order-badges">
                    <span
                      className={`moc-status-badge is-${item.status.toLowerCase()}`}
                    >
                      {statusText}
                    </span>
                    {isBillable && (
                      <span className="moc-paid-badge tabular">
                        Đã thanh toán {item.paidQuantity}/{item.quantity}
                      </span>
                    )}
                  </div>

                  {item.note && (
                    <p className="moc-order-line-note">Ghi chú: {item.note}</p>
                  )}
                </div>
              </div>

              {editable && item.status === 'CONFIRMED' && (
                <div className="moc-order-line-edit">
                  <div className="moc-order-line-controls">
                    <LineStepper
                      qty={item.quantity}
                      name={item.name}
                      disabled={busy}
                      decreaseLabel={`Giảm số lượng đã đặt ${item.name}`}
                      increaseLabel={`Tăng số lượng đã đặt ${item.name}`}
                      onChange={(delta) => {
                        if (delta < 0 && item.quantity <= 1) return;
                        void onUpdateItem(item.id, {
                          quantity: item.quantity + delta,
                        });
                      }}
                    />
                    <button
                      type="button"
                      className="moc-pill-btn is-soft is-compact"
                      disabled={busy}
                      onClick={() =>
                        void onUpdateItem(item.id, {
                          cancel: true,
                          reason: 'Khách hủy',
                        })
                      }
                    >
                      Hủy món
                    </button>
                  </div>
                  <OrderItemNoteEditor
                    item={item}
                    disabled={busy}
                    onSave={(nextNote) =>
                      onUpdateItem(item.id, { note: nextNote })
                    }
                  />
                </div>
              )}

              {item.status === 'UNAVAILABLE' && (
                <div className="moc-unavailable-box">
                  <p>
                    Món báo hết vẫn nằm trong tổng tiền đến khi bạn xác nhận
                    hủy.
                  </p>
                  {editable && (
                    <button
                      type="button"
                      className="moc-pill-btn is-danger is-compact"
                      disabled={busy}
                      onClick={() => {
                        void onUpdateItem(item.id, {
                          cancel: true,
                          reason: 'Khách xác nhận hủy món không phục vụ được',
                        }).then(() => onScrollToMenu());
                      }}
                    >
                      Xác nhận hủy để chọn món thay thế
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="moc-totals-wrap">
        <dl className="moc-totals-grid">
          <div>
            <dt>Tổng</dt>
            <dd className="tabular">{money(order.totalVnd)}</dd>
          </div>
          <div>
            <dt>Đã trả</dt>
            <dd className="tabular">{money(order.paidVnd)}</dd>
          </div>
          <div>
            <dt>Còn lại</dt>
            <dd className="tabular">{money(order.remainingVnd)}</dd>
          </div>
        </dl>
        <p className="moc-totals-summary tabular">
          Tổng: {money(order.totalVnd)} · Đã trả: {money(order.paidVnd)} · Còn
          lại: <b>{money(order.remainingVnd)}</b>
        </p>
      </div>

      {hasUnavailable && (
        <MenuNotice tone="error" icon="info">
          Vui lòng xác nhận hủy món không thể phục vụ để cập nhật lại tổng tiền
          và chọn món thay thế.
        </MenuNotice>
      )}
    </section>
  );
}
