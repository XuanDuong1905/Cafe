import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  CreateOrderResponse,
  MenuItem,
  MenuResponse,
  PendingOrderRequestDto,
  PendingRequestStatusResponse,
  PublicTableDto,
  TableAccessResponse,
} from '@cafe/contracts';
import { ApiFailure, apiRequest, errorMessage, money } from '../../lib/api';
import { useAction } from '../../lib/hooks';
import { useRealtime } from '../../lib/socket';
import {
  CustomerOrderCard,
  DrinkCardAction,
  DrinkPhoto,
  flyToCart,
  LineStepper,
  MenuIcon,
  MenuNotice,
  normalizeText,
  QrTableSheet,
  useReveal,
  useTween,
} from './menu-ui';

interface Credentials {
  sessionToken?: string;
  sessionId?: string;
  pendingToken?: string;
  pendingRequestId?: string;
}

interface CartEntry {
  id: number;
  itemId: string;
  quantity: number;
  note: string;
}

interface StoredCart {
  entries: CartEntry[];
  note: string;
}

interface CustomerNotice {
  text: string;
  tone: 'ok' | 'warn' | 'error' | 'info';
}

const FALLBACK_HERO_DRINKS = [
  {
    id: 'hero-1',
    name: 'Iced Caramel Macchiato',
    imageUrl: '/drinks/iced-caramel-macchiato.png',
  },
  {
    id: 'hero-2',
    name: 'Caffè Latte',
    imageUrl: '/drinks/caffe-latte.png',
  },
  {
    id: 'hero-3',
    name: 'Iced Matcha Latte',
    imageUrl: '/drinks/iced-matcha-latte.png',
  },
];

const cartStorageKey = (qr: string) => `cafe:cart:${qr || 'draft'}`;

function readCart(qr: string): StoredCart {
  const parse = (raw: string | null): StoredCart | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<StoredCart>;
      if (!Array.isArray(parsed.entries)) return null;
      const entries = parsed.entries.filter(
        (entry): entry is CartEntry =>
          Boolean(entry) &&
          typeof entry.id === 'number' &&
          typeof entry.itemId === 'string' &&
          typeof entry.quantity === 'number' &&
          entry.quantity > 0 &&
          typeof entry.note === 'string',
      );
      return {
        entries,
        note: typeof parsed.note === 'string' ? parsed.note : '',
      };
    } catch {
      return null;
    }
  };
  const direct = parse(sessionStorage.getItem(cartStorageKey(qr)));
  if (direct && (direct.entries.length > 0 || direct.note)) return direct;
  if (qr) {
    const draft = parse(sessionStorage.getItem(cartStorageKey('')));
    if (draft && (draft.entries.length > 0 || draft.note)) {
      sessionStorage.setItem(cartStorageKey(qr), JSON.stringify(draft));
      sessionStorage.removeItem(cartStorageKey(''));
      return draft;
    }
  }
  return { entries: [], note: '' };
}

function writeCart(qr: string, cart: StoredCart) {
  if (!cart.entries.length && !cart.note.trim()) {
    sessionStorage.removeItem(cartStorageKey(qr));
    return;
  }
  sessionStorage.setItem(cartStorageKey(qr), JSON.stringify(cart));
}

function readCredentials(qr: string): Credentials {
  if (!qr) return {};
  try {
    return JSON.parse(
      localStorage.getItem(`cafe:table:${qr}`) || '{}',
    ) as Credentials;
  } catch {
    return {};
  }
}

export function Menu({
  search: locationSearch = window.location.search,
  onNavigate,
  hasStaffTopbar = false,
}: {
  search?: string;
  onNavigate?: (next: string) => void;
  hasStaffTopbar?: boolean;
} = {}) {
  const qr = new URLSearchParams(locationSearch).get('qr')?.trim() || '';
  const [credentials, setCredentials] = useState<Credentials>(() =>
    readCredentials(qr),
  );
  const [items, setItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<PublicTableDto[]>([]);
  const [tablesError, setTablesError] = useState('');
  const [access, setAccess] = useState<TableAccessResponse | null>(null);
  const [pending, setPending] = useState<PendingOrderRequestDto | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<CustomerNotice | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [stuck, setStuck] = useState(false);

  const initialCart = useRef<StoredCart | null>(null);
  if (!initialCart.current) initialCart.current = readCart(qr);
  const [entries, setEntries] = useState<CartEntry[]>(
    () => initialCart.current!.entries,
  );
  const nextEntryId = useRef(
    initialCart.current.entries.reduce(
      (max, entry) => Math.max(max, entry.id),
      0,
    ),
  );
  const [note, setNote] = useState(() => initialCart.current!.note);
  const [cartInView, setCartInView] = useState(false);
  const cartRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const previousQr = useRef(qr);

  const say = useCallback((text: string) => {
    setToast({ text, id: Date.now() });
  }, []);

  useEffect(() => {
    void apiRequest<{ items: PublicTableDto[] }>('/api/tables', {
      customer: true,
    })
      .then((result) => {
        setTables(result.items);
        setTablesError('');
      })
      .catch((err) => setTablesError(errorMessage(err)));
  }, []);

  useEffect(() => {
    const syncOnline = () => setOnline(navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (searchOpen) mobileSearchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const navTop = mobileNavRef.current?.getBoundingClientRect().top ?? 999;
        setStuck(navTop <= 66 && window.scrollY > 40);
      });
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', check);
    };
  }, []);

  useEffect(() => {
    const el = cartRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (list) => setCartInView(Boolean(list[0]?.isIntersecting)),
      { threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    if (previousQr.current === qr) return;
    previousQr.current = qr;
    setCredentials(readCredentials(qr));
    const loaded = readCart(qr);
    nextEntryId.current = loaded.entries.reduce(
      (max, entry) => Math.max(max, entry.id),
      nextEntryId.current,
    );
    setEntries(loaded.entries);
    setNote(loaded.note);
    setAccess(null);
    setPending(null);
    setError('');
    setNotice(null);
  }, [qr]);

  useEffect(() => {
    writeCart(qr, { entries, note });
  }, [qr, entries, note]);

  const save = useCallback(
    (next: Credentials) => {
      if (qr) localStorage.setItem(`cafe:table:${qr}`, JSON.stringify(next));
      setCredentials(next);
    },
    [qr],
  );

  const reload = useCallback(async () => {
    const currentGeneration = ++generation.current;
    if (!qr) {
      try {
        const menu = await apiRequest<MenuResponse>('/api/menu', {
          customer: true,
        });
        if (currentGeneration !== generation.current) return;
        setItems(menu.items);
        setAccess(null);
        setPending(null);
        setError('');
      } catch (err) {
        if (currentGeneration === generation.current)
          setError(errorMessage(err));
      }
      return;
    }
    try {
      let current = readCredentials(qr);
      if (current.pendingRequestId && current.pendingToken) {
        try {
          const result = await apiRequest<PendingRequestStatusResponse>(
            `/api/order-requests/${current.pendingRequestId}`,
            { customer: true, pendingToken: current.pendingToken },
          );
          if (currentGeneration !== generation.current) return;
          if (result.mode === 'APPROVED') {
            current = {
              sessionId: result.session.id,
              sessionToken: result.sessionToken,
            };
            save(current);
            setPending(null);
            setNotice({
              text: 'Nhân viên đã duyệt yêu cầu. Bạn có thể theo dõi và gọi thêm món.',
              tone: 'ok',
            });
          } else if (result.mode === 'PENDING') {
            setPending(result.request);
          } else {
            setPending(null);
            setNotice({
              text:
                result.mode === 'REJECTED'
                  ? `Nhân viên đã từ chối yêu cầu. Lý do: ${result.request.rejectionReason}`
                  : 'Bạn đã hủy yêu cầu.',
              tone: 'warn',
            });
          }
        } catch (err) {
          if (currentGeneration !== generation.current) return;
          if (err instanceof ApiFailure && err.status === 410) {
            current = {};
            save(current);
            setPending(null);
            setNotice({ text: errorMessage(err), tone: 'warn' });
          } else {
            throw err;
          }
        }
      }
      const [menuResult, tableResult] = await Promise.allSettled([
        apiRequest<MenuResponse>('/api/menu', { customer: true }),
        apiRequest<TableAccessResponse>(
          `/api/tables/${encodeURIComponent(qr)}/access`,
          { customer: true, sessionToken: current.sessionToken },
        ),
      ]);
      if (currentGeneration !== generation.current) return;
      if (menuResult.status === 'fulfilled') {
        setItems(menuResult.value.items);
      }
      if (tableResult.status === 'fulfilled') {
        const table = tableResult.value;
        if (current.sessionToken && !table.hasSessionAccess) {
          save({});
          setNotice({
            text: 'Lượt phục vụ đã kết thúc. Quét lại QR để bắt đầu lượt mới.',
            tone: 'warn',
          });
        }
        setAccess(table);
        setError(
          menuResult.status === 'rejected'
            ? errorMessage(menuResult.reason)
            : '',
        );
      } else {
        setAccess(null);
        setError(errorMessage(tableResult.reason));
      }
    } catch (err) {
      if (currentGeneration === generation.current)
        setError(errorMessage(err));
    }
  }, [qr, save]);

  useEffect(() => {
    setLoading(true);
    void reload().finally(() => setLoading(false));
  }, [reload]);

  useEffect(() => {
    if (!pending?.expiresAt) return;
    const delay = Date.parse(pending.expiresAt) - Date.now() + 500;
    const timer = window.setTimeout(() => {
      void reload();
    }, Math.max(250, delay));
    return () => clearTimeout(timer);
  }, [pending?.expiresAt, reload]);

  const live = useRealtime(
    pending && credentials.pendingRequestId
      ? {
          room: 'pending',
          pendingRequestId: credentials.pendingRequestId,
          pendingToken: credentials.pendingToken,
        }
      : credentials.sessionId
        ? {
            room: 'session',
            sessionId: credentials.sessionId,
            sessionToken: credentials.sessionToken,
          }
        : null,
    () => {
      void reload();
    },
  );

  const action = useAction(reload);

  const menuById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );

  const categories = useMemo(
    () => [
      'Tất cả',
      ...new Set(items.map((item) => item.category?.name || 'Khác')),
    ],
    [items],
  );

  useEffect(() => {
    if (category !== 'Tất cả' && !categories.includes(category)) {
      setCategory('Tất cả');
    }
  }, [categories, category]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set('Tất cả', items.length);
    for (const item of items) {
      const key = item.category?.name || 'Khác';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [items]);

  const cart = useMemo(
    () =>
      entries.reduce<Record<string, number>>((result, entry) => {
        result[entry.itemId] = (result[entry.itemId] || 0) + entry.quantity;
        return result;
      }, {}),
    [entries],
  );

  const count = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.quantity, 0),
    [entries],
  );

  const total = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + item.priceVnd * (cart[item.id] || 0),
        0,
      ),
    [items, cart],
  );

  const shownTotal = useTween(total);

  const order = access?.order ?? null;
  const waitingForPayment = order?.status === 'PAYMENT_PENDING';
  const cartLocked = action.busy || pending !== null || waitingForPayment;

  const filteredItems = useMemo(() => {
    const q = normalizeText(search.trim());
    return items.filter(
      (item) =>
        (category === 'Tất cả' ||
          (item.category?.name || 'Khác') === category) &&
        (!q || normalizeText(item.name).includes(q)),
    );
  }, [items, category, search]);

  useReveal(`${category}:${search}:${filteredItems.length}`);

  const heroShowcase = useMemo(() => {
    const withPhotos = items.filter((item) => Boolean(item.imageUrl));
    if (withPhotos.length >= 3) {
      const preferredCodes = [
        'ICED-CARAMEL-MACCHIATO',
        'CAFFE-LATTE',
        'ICED-MATCHA-LATTE',
      ];
      const picked = preferredCodes
        .map((code) => withPhotos.find((item) => item.code === code))
        .filter((item): item is MenuItem => Boolean(item));
      const list = picked.length === 3 ? picked : withPhotos.slice(0, 3);
      return list.map((item) => ({
        id: item.id,
        name: item.name,
        imageUrl: item.imageUrl!,
      }));
    }
    return FALLBACK_HERO_DRINKS;
  }, [items]);

  const navigateTable = useCallback(
    (nextQr: string) => {
      const cleaned = nextQr.trim();
      if (cleaned && (entries.length > 0 || note.trim())) {
        writeCart(cleaned, { entries, note });
        if (!qr) sessionStorage.removeItem(cartStorageKey(''));
      }
      const nextUrl = cleaned
        ? `/menu?qr=${encodeURIComponent(cleaned)}`
        : '/menu';
      if (onNavigate) onNavigate(nextUrl);
      else window.location.assign(nextUrl);
    },
    [entries, note, onNavigate, qr],
  );

  const add = (id: string, delta: number, showToast = false) => {
    if (cartLocked) return;
    const matched = menuById.get(id);
    if (delta > 0 && showToast && matched) say(`Đã thêm ${matched.name}`);
    const newId = ++nextEntryId.current;
    setEntries((old) => {
      const quantity = old
        .filter((entry) => entry.itemId === id)
        .reduce((sum, entry) => sum + entry.quantity, 0);
      if (delta > 0 && quantity >= 100) return old;
      if (delta > 0) {
        const plain = old.find(
          (entry) => entry.itemId === id && !entry.note.trim(),
        );
        if (plain) {
          return old.map((entry) =>
            entry.id === plain.id
              ? { ...entry, quantity: entry.quantity + delta }
              : entry,
          );
        }
        return [...old, { id: newId, itemId: id, quantity: 1, note: '' }];
      }
      const candidates = old.filter((entry) => entry.itemId === id);
      const target = candidates[candidates.length - 1];
      if (!target) return old;
      return old
        .map((entry) =>
          entry.id === target.id
            ? { ...entry, quantity: entry.quantity + delta }
            : entry,
        )
        .filter((entry) => entry.quantity > 0);
    });
  };

  const updateEntry = (id: number, delta: number) => {
    if (cartLocked) return;
    setEntries((old) =>
      old
        .map((entry) => {
          if (entry.id !== id) return entry;
          const quantity = old
            .filter((other) => other.itemId === entry.itemId)
            .reduce((sum, other) => sum + other.quantity, 0);
          return delta > 0 && quantity >= 100
            ? entry
            : { ...entry, quantity: entry.quantity + delta };
        })
        .filter((entry) => entry.quantity > 0),
    );
  };

  const splitEntry = (id: number) => {
    if (cartLocked) return;
    const newId = ++nextEntryId.current;
    setEntries((old) => {
      const entry = old.find((entry) => entry.id === id);
      if (!entry || entry.quantity < 2) return old;
      return [
        ...old.map((other) =>
          other.id === id ? { ...other, quantity: other.quantity - 1 } : other,
        ),
        { ...entry, id: newId, quantity: 1, note: '' },
      ];
    });
  };

  const hasUnavailableInCart = entries.some((entry) => {
    const item = menuById.get(entry.itemId);
    return !item || item.available === false || item.status === 'TAM_HET';
  });

  const submit = () =>
    action.run(async () => {
      if (hasUnavailableInCart) {
        throw new Error(
          'Một món trong giỏ không còn bán. Vui lòng bỏ món đó và chọn món khác.',
        );
      }
      const result = await apiRequest<CreateOrderResponse>('/api/orders', {
        customer: true,
        sessionToken: credentials.sessionToken,
        method: 'POST',
        body: JSON.stringify({
          qrCode: qr,
          items: entries.map((entry) => ({
            menuItemId: entry.itemId,
            quantity: entry.quantity,
            expectedPriceVnd: menuById.get(entry.itemId)!.priceVnd,
            note: [entry.note.trim(), note.trim()].filter(Boolean).join(' · '),
          })),
        }),
      });
      if (result.mode === 'PENDING') {
        setNotice(null);
        save({
          pendingRequestId: result.request.id,
          pendingToken: result.pendingToken,
        });
        setPending(result.request);
      }
      setEntries([]);
      setNote('');
      writeCart(qr, { entries: [], note: '' });
      document.getElementById('theo-doi')?.scrollIntoView({ block: 'start' });
    }, 'Yêu cầu đã được máy chủ ghi nhận.');

  const updateOrderItem = (itemId: string, body: object) =>
    action.run(() =>
      apiRequest(`/api/orders/${order!.id}/items/${itemId}`, {
        customer: true,
        sessionToken: credentials.sessionToken,
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    );

  const cancelPending = () => {
    if (!pending) return;
    void action.run(async () => {
      await apiRequest(`/api/orders/${pending.id}/cancel`, {
        customer: true,
        pendingToken: credentials.pendingToken,
        method: 'POST',
        body: '{}',
      });
      setPending(null);
    }, 'Đã hủy yêu cầu.');
  };

  const activeTableCode =
    access?.table.code ||
    tables.find((t) => t.qrCode === qr)?.code ||
    '';

  const connStatus = !online
    ? { label: 'Ngoại tuyến', tone: 'red' as const }
    : error
      ? { label: 'Lỗi kết nối', tone: 'red' as const }
      : live
        ? {
            label: live,
            tone:
              live === 'Đã kết nối trực tiếp'
                ? ('green' as const)
                : ('amber' as const),
          }
        : access
          ? { label: 'Đã chọn bàn', tone: 'green' as const }
          : { label: 'Chưa vào bàn', tone: 'idle' as const };

  const menuHeading = search.trim()
    ? `Kết quả “${search.trim()}”`
    : category === 'Tất cả'
      ? 'Thực đơn đồ uống'
      : category;

  const renderSearchInput = (withMobileRef: boolean) => (
    <label className="moc-search-pill">
      <MenuIcon name="search" size={18} />
      <input
        ref={withMobileRef ? mobileSearchRef : undefined}
        type="search"
        enterKeyHint="search"
        aria-label="Tìm món uống"
        placeholder="Tìm món uống…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {search && (
        <button
          type="button"
          className="moc-search-clear"
          aria-label="Xóa tìm kiếm"
          onClick={() => setSearch('')}
        >
          <MenuIcon name="close" size={15} />
        </button>
      )}
    </label>
  );

  return (
    <div className="moc-menu-page live-customer">
      <div className="moc-container">
        <header className="moc-subhead">
          <div className="moc-subhead-store">
            <button
              type="button"
              className="moc-store-trigger"
              disabled={action.busy || pending !== null}
              onClick={() => setQrOpen(true)}
            >
              {!hasStaffTopbar && (
                <img
                  src="/logos/logo_2.jpg"
                  alt=""
                  width={34}
                  height={34}
                  className="moc-store-logo"
                />
              )}
              <span>
                {hasStaffTopbar
                  ? activeTableCode
                    ? `BÀN ${activeTableCode}`
                    : 'CHỌN BÀN'
                  : `G18. CAFÉ × ${activeTableCode ? `BÀN ${activeTableCode}` : 'CHỌN BÀN'}`}
              </span>
              <MenuIcon name="right" size={18} />
            </button>
            <p className="moc-store-address">227 Nguyễn Văn Cừ, P.4, Q.5</p>
          </div>

          <nav
            aria-label={
              hasStaffTopbar ? 'Điều hướng thực đơn' : 'Khu vực làm việc'
            }
            className="moc-quick-nav"
          >
            <button
              type="button"
              className="moc-quick-link is-active"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              Thực đơn
            </button>
            {(pending || order) && (
              <a href="#theo-doi" className="moc-quick-link">
                Đơn hàng
              </a>
            )}
            <a href="#gio-hang" className="moc-quick-link">
              Giỏ hàng
            </a>
            <button
              type="button"
              className="moc-quick-link"
              disabled={action.busy || pending !== null}
              onClick={() => setQrOpen(true)}
            >
              <MenuIcon name="qr" size={16} />
              Mã QR
            </button>
          </nav>

          <div className="moc-subhead-right">
            <div className="moc-subhead-status" aria-live="polite">
              <span className="moc-table-badge" aria-hidden="true">
                {activeTableCode || <MenuIcon name="qr" size={18} />}
              </span>
              <span className="moc-conn-pill" role="status">
                <span
                  className={`moc-dot is-${connStatus.tone}${connStatus.tone === 'amber' ? ' is-pulse' : ''}`}
                  aria-hidden="true"
                />
                <span>{connStatus.label}</span>
              </span>
            </div>
            {!hasStaffTopbar && (
              <a
                href="/login"
                className="moc-staff-pill"
                onClick={(event) => {
                  event.preventDefault();
                  if (onNavigate) onNavigate('/login');
                  else window.location.assign('/login');
                }}
              >
                Đăng nhập nhân viên
              </a>
            )}
          </div>
        </header>

        <section className="moc-hero-wrap" aria-labelledby="hero-title">
          <div className="moc-hero-card">
            <span className="moc-hero-blob is-top" aria-hidden="true" />
            <span className="moc-hero-blob is-bottom" aria-hidden="true" />

            <div className="moc-hero-copy">
              <h1 id="hero-title" className="moc-hero-title">
                <span className="moc-rise-line">
                  <span className="moc-rise-inner">Hôm nay bạn</span>
                </span>
                <span className="moc-rise-line">
                  <span className="moc-rise-inner is-delay">uống gì?</span>
                </span>
              </h1>
              <p className="moc-hero-sub">
                Chọn bàn, thêm ghi chú cho từng ly và gửi yêu cầu trực tiếp tới
                quầy pha chế.
              </p>

              <div className="moc-hero-controls">
                <label className="moc-table-select-wrap">
                  <span className="moc-select-icon-left" aria-hidden="true">
                    <MenuIcon name="qr" size={18} />
                  </span>
                  <select
                    aria-label="Chọn bàn"
                    value={qr}
                    disabled={action.busy || pending !== null}
                    onChange={(event) => navigateTable(event.target.value)}
                  >
                    <option value="">Chọn bàn đang ngồi</option>
                    {tables.map((table) => (
                      <option key={table.id} value={table.qrCode}>
                        {table.name} — {table.area}
                      </option>
                    ))}
                  </select>
                  <span className="moc-select-icon-right" aria-hidden="true">
                    <MenuIcon name="down" size={16} />
                  </span>
                </label>
                <button
                  type="button"
                  className="moc-qr-icon-btn"
                  aria-label="Quét mã QR"
                  disabled={action.busy || pending !== null}
                  onClick={() => setQrOpen(true)}
                >
                  <MenuIcon name="qr" size={19} />
                </button>
              </div>
            </div>

            <div className="moc-hero-gallery" aria-hidden="true">
              {heroShowcase.map((drink, index) => (
                <span
                  key={drink.id}
                  className={`moc-hero-float${index === 1 ? ' is-center' : ' is-side'}`}
                  style={{ animationDelay: `${index * -2}s` }}
                >
                  <DrinkPhoto
                    name={drink.name}
                    imageUrl={drink.imageUrl}
                    sizeClass="is-hero"
                  />
                </span>
              ))}
            </div>
          </div>

          <div className="moc-notices">
            {!qr && (
              <MenuNotice tone="info" icon="qr">
                Quét mã QR tại bàn hoặc chọn bàn ở trên để gửi yêu cầu đặt món.
                Bạn có thể xem thực đơn và thêm món vào giỏ trước.
              </MenuNotice>
            )}
            {!online && (
              <MenuNotice tone="error" icon="refresh" role="alert">
                Mất kết nối mạng. Giỏ hàng vẫn được giữ trên thiết bị.
              </MenuNotice>
            )}
            {tablesError && !tables.length && (
              <MenuNotice tone="warn" icon="info">
                Không tải được danh sách bàn: {tablesError}
              </MenuNotice>
            )}
            {(error || action.error) && (
              <MenuNotice tone="error" icon="refresh" role="alert">
                <div className="moc-notice-row">
                  <span>{error || action.error}</span>
                  <button
                    type="button"
                    className="moc-pill-btn is-white is-mini"
                    onClick={() => void reload()}
                  >
                    Tải lại
                  </button>
                </div>
              </MenuNotice>
            )}
            {notice && (
              <MenuNotice
                tone={notice.tone}
                icon={notice.tone === 'ok' ? 'check' : 'info'}
              >
                {notice.text}
              </MenuNotice>
            )}
            {!notice && action.message && (
              <MenuNotice tone="ok" icon="check">
                {action.message}
              </MenuNotice>
            )}
            {access?.hasOpenSession && !access.hasSessionAccess && !pending && (
              <MenuNotice tone="warn" icon="info">
                Bàn đang có lượt phục vụ. Yêu cầu mới của bạn cần nhân viên
                duyệt trước khi tham gia lượt.
              </MenuNotice>
            )}
            {!loading && !error && items.length === 0 && (
              <MenuNotice tone="info" icon="info">
                Thực đơn hiện chưa có món đang bán.
              </MenuNotice>
            )}
          </div>
        </section>

        <div className="moc-body-grid">
          <aside
            className="moc-desk-rail"
            aria-label="Danh mục và tìm kiếm"
          >
            {renderSearchInput(false)}
            <p className="moc-rail-label">Danh mục</p>
            <div className="moc-rail-cats">
              {categories.map((name) => {
                const active = category === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={active}
                    className={`moc-rail-btn${active ? ' is-active' : ''}`}
                    onClick={() => setCategory(name)}
                  >
                    <span>{name}</span>
                    <span className="moc-rail-count tabular">
                      {categoryCounts.get(name) ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="moc-rail-note">
              <MenuIcon name="clock" size={18} />
              <p className="moc-rail-note-title">Pha chế khi bạn đặt</p>
              <p>
                Mỗi ly được chuẩn bị riêng theo ghi chú, thường mất 5–8 phút.
              </p>
            </div>
          </aside>

          <div className="moc-main-col">
            <div id="theo-doi" className="moc-anchor">
              <CustomerOrderCard
                pending={pending}
                order={order}
                menuById={menuById}
                busy={action.busy}
                onCancelPending={cancelPending}
                onUpdateItem={updateOrderItem}
                onScrollToMenu={() =>
                  document
                    .getElementById('thuc-don')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              />
            </div>

            <nav
              ref={mobileNavRef}
              aria-label="Danh mục món"
              className={`moc-mobile-nav${stuck ? ' is-stuck' : ''}`}
            >
              <div className="moc-mobile-pills">
                <button
                  type="button"
                  aria-label="Tìm món uống"
                  aria-pressed={searchOpen}
                  className={`moc-mobile-search-toggle${searchOpen ? ' is-active' : ''}`}
                  onClick={() => {
                    setSearchOpen((prev) => {
                      if (prev) setSearch('');
                      return !prev;
                    });
                  }}
                >
                  <MenuIcon name="search" size={18} />
                </button>
                {categories.map((name) => {
                  const active = category === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={active}
                      className={`moc-mobile-cat-pill${active ? ' is-active' : ''}`}
                      onClick={(event) => {
                        setCategory(name);
                        event.currentTarget.scrollIntoView({
                          inline: 'center',
                          block: 'nearest',
                          behavior: 'smooth',
                        });
                      }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
              {searchOpen && (
                <div className="moc-mobile-search-wrap">
                  {renderSearchInput(true)}
                </div>
              )}
            </nav>

            <section
              id="thuc-don"
              aria-labelledby="menu-title"
              className={`moc-menu-section${pending || order ? ' has-order' : ''}`}
            >
              <div className="moc-menu-head">
                <h2
                  id="menu-title"
                  key={`${category}-${search.trim()}`}
                  className="moc-menu-title"
                >
                  {menuHeading}
                </h2>
                <span className="moc-menu-count tabular" aria-live="polite">
                  {loading && !items.length
                    ? 'Đang tải…'
                    : `${filteredItems.length} món`}
                </span>
              </div>

              {cartLocked && (
                <MenuNotice tone="info" icon="clock">
                  {waitingForPayment
                    ? 'Đơn đang chờ thanh toán nên tạm khóa gọi thêm món.'
                    : pending
                      ? 'Đơn đang chờ nhân viên duyệt nên tạm khóa giỏ hàng.'
                      : 'Đang xử lý yêu cầu…'}
                </MenuNotice>
              )}

              {loading && !items.length ? (
                <div className="moc-drink-grid" aria-busy="true">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div className="moc-skeleton-card" key={idx}>
                      <div className="moc-skeleton-photo moc-shimmer" />
                      <div className="moc-skeleton-line is-title moc-shimmer" />
                      <div className="moc-skeleton-line is-desc moc-shimmer" />
                      <div className="moc-skeleton-pill moc-shimmer" />
                    </div>
                  ))}
                </div>
              ) : filteredItems.length > 0 ? (
                <div className="moc-drink-grid">
                  {filteredItems.map((item, index) => {
                    const soldOut =
                      item.status === 'TAM_HET' || item.available === false;
                    const qty = cart[item.id] || 0;
                    return (
                      <article
                        key={`${category}-${item.id}`}
                        className={`menu-card moc-drink-card${qty > 0 ? ' is-in-cart' : ''}${soldOut ? ' is-sold-out' : ''}`}
                        style={{ '--d': `${(index % 3) * 65}ms` } as CSSProperties}
                      >
                        <div className="moc-drink-media">
                          <DrinkPhoto
                            name={item.name}
                            imageUrl={item.imageUrl}
                            sizeClass="is-card"
                            dim={soldOut}
                          />
                          {soldOut && (
                            <span className="moc-sold-badge">Tạm hết</span>
                          )}
                          {qty > 0 && (
                            <span
                              key={qty}
                              className="moc-qty-badge tabular"
                              aria-hidden="true"
                            >
                              {qty}
                            </span>
                          )}
                        </div>

                        <h3 className="moc-drink-name" title={item.name}>
                          {item.name}
                        </h3>
                        <p
                          className="moc-drink-desc"
                          title={item.description || item.category?.name}
                        >
                          {item.description || item.category?.name}
                        </p>
                        {item.category?.name && (
                          <p className="moc-drink-meta">{item.category.name}</p>
                        )}

                        <div className="moc-drink-foot">
                          {soldOut ? (
                            <span className="moc-pill-btn is-soft is-sold-label">
                              Tạm hết
                            </span>
                          ) : (
                            <DrinkCardAction
                              qty={qty}
                              priceVnd={item.priceVnd}
                              name={item.name}
                              disabled={cartLocked}
                              onAdd={(photoEl) => {
                                flyToCart(photoEl, item.imageUrl, item.name);
                                add(item.id, 1, true);
                              }}
                              onChange={(delta) => add(item.id, delta)}
                            />
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="moc-empty-box">
                  <p>Không tìm thấy món phù hợp.</p>
                  {(category !== 'Tất cả' || search) && (
                    <button
                      type="button"
                      className="moc-pill-btn is-dark"
                      onClick={() => {
                        setCategory('Tất cả');
                        setSearch('');
                      }}
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>

          <aside
            ref={cartRef}
            id="gio-hang"
            aria-label="Giỏ hàng"
            className="moc-cart-panel"
          >
            <div className="moc-cart-head">
              <h2>
                Giỏ hàng ·{' '}
                <span data-cart-target className="tabular">
                  {count}
                </span>{' '}
                món
              </h2>
              {access && (
                <span className="moc-cart-table">{access.table.name}</span>
              )}
            </div>
            <p className="moc-cart-sub">
              Lưu tạm trên thiết bị, không mất khi tải lại trang.
            </p>

            <div className="moc-cart-layout">
              {entries.length === 0 ? (
                <div className="moc-cart-empty">
                  <span className="moc-cart-empty-icon" aria-hidden="true">
                    <MenuIcon name="bag" size={22} />
                  </span>
                  <p className="moc-cart-empty-title">Giỏ hàng đang trống</p>
                  <p className="moc-cart-empty-hint">
                    Chạm vào giá của món để thêm vào giỏ.
                  </p>
                </div>
              ) : (
                <ul className="moc-cart-list">
                  {entries.map((entry) => {
                    const item = menuById.get(entry.itemId);
                    if (!item) {
                      return (
                        <li className="moc-cart-item" key={entry.id}>
                          <div className="moc-cart-unavailable">
                            <span>
                              Món không còn bán · {entry.quantity} ly
                            </span>
                            <button
                              type="button"
                              className="moc-pill-btn is-white is-mini"
                              disabled={cartLocked}
                              onClick={() =>
                                setEntries((old) =>
                                  old.filter((other) => other.id !== entry.id),
                                )
                              }
                            >
                              Bỏ món không còn bán
                            </button>
                          </div>
                        </li>
                      );
                    }
                    const soldOut =
                      item.status === 'TAM_HET' || item.available === false;
                    return (
                      <li className="moc-cart-item" key={entry.id}>
                        <div className="moc-cart-item-row">
                          <DrinkPhoto
                            name={item.name}
                            imageUrl={item.imageUrl}
                            sizeClass="is-thumb"
                            dim={soldOut}
                          />
                          <div className="moc-cart-item-info">
                            <div className="moc-cart-item-top">
                              <strong>{item.name}</strong>
                              <button
                                type="button"
                                className="moc-cart-remove"
                                aria-label={`Bỏ ${item.name} khỏi giỏ`}
                                disabled={cartLocked}
                                onClick={() =>
                                  setEntries((old) =>
                                    old.filter(
                                      (other) => other.id !== entry.id,
                                    ),
                                  )
                                }
                              >
                                <MenuIcon name="close" size={16} />
                              </button>
                            </div>
                            <p className="moc-cart-item-meta tabular">
                              {item.category?.name
                                ? `${item.category.name} · `
                                : ''}
                              {money(item.priceVnd * entry.quantity)}
                            </p>
                          </div>
                        </div>

                        {soldOut ? (
                          <div className="moc-cart-unavailable">
                            <span>Món đang tạm hết</span>
                            <button
                              type="button"
                              className="moc-pill-btn is-white is-mini"
                              disabled={cartLocked}
                              onClick={() =>
                                setEntries((old) =>
                                  old.filter((other) => other.id !== entry.id),
                                )
                              }
                            >
                              Bỏ món
                            </button>
                          </div>
                        ) : (
                          <div className="moc-cart-item-controls">
                            <LineStepper
                              qty={entry.quantity}
                              name={item.name}
                              disabled={cartLocked}
                              onChange={(delta) => updateEntry(entry.id, delta)}
                            />
                            {entry.quantity > 1 && (
                              <button
                                type="button"
                                className="moc-pill-btn is-soft is-compact"
                                disabled={cartLocked}
                                onClick={() => splitEntry(entry.id)}
                              >
                                <MenuIcon name="split" size={15} />
                                Tách ly
                              </button>
                            )}
                          </div>
                        )}

                        <input
                          type="text"
                          className="moc-pill-input"
                          aria-label={`Ghi chú cho ${item.name}`}
                          placeholder={
                            entry.quantity === 1
                              ? 'Ghi chú riêng cho ly này…'
                              : `Ghi chú riêng cho ${entry.quantity} ly…`
                          }
                          maxLength={500}
                          value={entry.note}
                          disabled={cartLocked}
                          onChange={(event) =>
                            setEntries((old) =>
                              old.map((other) =>
                                other.id === entry.id
                                  ? { ...other, note: event.target.value }
                                  : other,
                              ),
                            )
                          }
                        />
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="moc-cart-submit-col">
                {access && (
                  <label className="moc-cart-note-field">
                    Ghi chú
                    <textarea
                      rows={2}
                      value={note}
                      maxLength={497}
                      disabled={cartLocked}
                      placeholder="Ghi chú chung cho đơn (ví dụ: ít đá, mang ra cùng lúc…)"
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </label>
                )}

                <div className="moc-cart-total-row">
                  <span>Tổng tiền</span>
                  <strong className="tabular">{money(shownTotal)}</strong>
                </div>

                {access ? (
                  <button
                    type="button"
                    className="moc-submit-btn"
                    disabled={
                      action.busy ||
                      !count ||
                      !online ||
                      pending !== null ||
                      Boolean(error) ||
                      Boolean(order && order.status !== 'OPEN') ||
                      hasUnavailableInCart
                    }
                    onClick={() => void submit()}
                  >
                    {action.busy ? (
                      <>
                        <span className="moc-spinner" aria-hidden="true" />
                        Đang gửi…
                      </>
                    ) : (
                      'Gửi yêu cầu'
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="moc-choose-table-link"
                    onClick={() => setQrOpen(true)}
                  >
                    <MenuIcon name="qr" size={16} />
                    Chọn bàn để đặt món
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>

        {!hasStaffTopbar && (
          <footer className="moc-menu-footer">
            <span>G18. CAFÉ · 227 Nguyễn Văn Cừ, P.4, Q.5</span>
            <a
              href="/login"
              className="moc-footer-login"
              onClick={(event) => {
                event.preventDefault();
                if (onNavigate) onNavigate('/login');
                else window.location.assign('/login');
              }}
            >
              Đăng nhập nhân viên
            </a>
          </footer>
        )}

        <div className="moc-floating-bar">
          {toast && (
            <div key={toast.id} role="status" className="moc-toast">
              {toast.text}
            </div>
          )}

          <div className="moc-mobile-dock-row">
            <div data-cart-target className="moc-dock-pill">
              <button
                type="button"
                className="moc-dock-btn is-active"
                onClick={() =>
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }
              >
                Thực đơn
              </button>
              <button
                type="button"
                className="moc-dock-btn"
                disabled={action.busy || pending !== null}
                onClick={() => setQrOpen(true)}
              >
                <MenuIcon name="qr" size={16} />
                {activeTableCode || 'Mã QR'}
              </button>
            </div>

            {count > 0 && !cartInView && (
              <a
                href="#gio-hang"
                data-cart-target
                aria-label={`Xem giỏ: ${count} món, ${money(total)}`}
                className="moc-cart-fab"
              >
                <span className="moc-cart-fab-icon">
                  <MenuIcon name="bag" size={20} />
                  <span key={count} className="moc-cart-fab-count tabular">
                    {count}
                  </span>
                </span>
                <span className="moc-cart-fab-copy">
                  <span className="moc-cart-fab-label">
                    Xem giỏ
                    <MenuIcon name="arrowDown" size={11} />
                  </span>
                  <span className="moc-cart-fab-total tabular">
                    {money(shownTotal)}
                  </span>
                </span>
              </a>
            )}
          </div>
        </div>
      </div>

      <QrTableSheet
        open={qrOpen}
        tables={tables}
        selectedQr={qr}
        onClose={() => setQrOpen(false)}
        onSelect={(selectedQr) => {
          setQrOpen(false);
          navigateTable(selectedQr);
        }}
      />
    </div>
  );
}
