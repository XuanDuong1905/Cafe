import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import type { LoginResponse, StaffDto, StaffRole } from '@cafe/contracts';
import { ApiFailure, apiRequest, errorMessage, saveLogin } from '../../lib/api';
import { formatRole } from '../../lib/format';
import { shakeElement } from '../../lib/motion';

export type StaffAreaPath = '/pos' | '/kds' | '/admin';

const ROLE_HOME: Record<StaffRole, StaffAreaPath> = {
  SERVER: '/pos',
  BARISTA: '/kds',
  MANAGER: '/admin',
};

const AREA_META: Record<
  StaffAreaPath,
  { title: string }
> = {
  '/pos': { title: 'POS' },
  '/kds': { title: 'KDS' },
  '/admin': { title: 'Quản trị' },
};

const LOGIN_LOCK_SECONDS = 60;

const ICON_PATHS = {
  user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  eyeOff:
    'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  back: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  check: 'm5 12 5 5 9-10',
  alert:
    'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  close: 'm6 6 12 12M18 6 6 18',
  caps: 'M12 4 4 12h4v4h8v-4h4L12 4ZM8 20h8',
} as const;

type LoginIconName = keyof typeof ICON_PATHS;

function LoginIcon({
  name,
  size = 18,
}: {
  name: LoginIconName;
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
      className="lg-icon"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function BrandShowcase() {
  const photos = [
    {
      src: '/drinks/iced-caramel-macchiato.png',
      slot: 'is-top',
      delay: '0s',
    },
    {
      src: '/drinks/mocha-cookie-crumble-frappuccino.png',
      slot: 'is-mid',
      delay: '-2s',
    },
    {
      src: '/drinks/caffe-latte.png',
      slot: 'is-bot',
      delay: '-4s',
    },
  ];

  return (
    <aside className="lg-brand-panel" aria-label="Giới thiệu khu vực nội bộ">
      <span className="lg-brand-glow" aria-hidden="true" />
      {photos.map((photo) => (
        <span
          key={photo.src}
          aria-hidden="true"
          className={`lg-brand-photo ${photo.slot}`}
          style={{ animationDelay: photo.delay }}
        >
          <img src={photo.src} alt="" />
        </span>
      ))}

      <p className="lg-brand-pill">
        <LoginIcon name="lock" size={14} />
        Khu vực nội bộ
      </p>

      <div className="lg-brand-copy">
        <p className="lg-brand-headline">
          <span className="lg-rise-line">
            <span className="lg-rise-inner">Mỗi ly ngon</span>
          </span>{' '}
          <span className="lg-rise-line">
            <span className="lg-rise-inner" style={{ animationDelay: '0.1s' }}>
              bắt đầu từ
            </span>
          </span>{' '}
          <span className="lg-rise-line">
            <span
              className="lg-rise-inner is-muted"
              style={{ animationDelay: '0.2s' }}
            >
              một ca làm tốt.
            </span>
          </span>
        </p>

        <p className="lg-brand-sub">
          Đăng nhập bằng tài khoản nội bộ để bắt đầu ca làm việc tại quán.
        </p>
      </div>

      <p className="lg-brand-foot">G18. CAFÉ · Hệ thống gọi món tại bàn</p>
    </aside>
  );
}

function ForgotPasswordDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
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
  }, [onClose]);

  const steps = [
    'Báo quản lý ca hoặc quản lý quán tên đăng nhập của bạn.',
    'Quản lý vào Quản lý quán → Tài khoản → Sửa / khóa → Mật khẩu mới.',
    'Đăng nhập bằng mật khẩu mới được cấp và bảo mật thông tin ca làm.',
  ];

  return (
    <div
      className="lg-dialog-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forgot-dialog-title"
    >
      <button
        type="button"
        aria-label="Đóng hộp thoại"
        tabIndex={-1}
        className="lg-dialog-backdrop"
        onClick={onClose}
      />
      <div className="lg-dialog-panel">
        <span className="lg-dialog-handle" aria-hidden="true" />
        <div className="lg-dialog-head">
          <h2 id="forgot-dialog-title">Quên mật khẩu?</h2>
          <button
            type="button"
            autoFocus
            aria-label="Đóng"
            className="lg-dialog-close"
            onClick={onClose}
          >
            <LoginIcon name="close" size={18} />
          </button>
        </div>

        <p className="lg-dialog-intro">
          Vì lý do bảo mật, mật khẩu tài khoản nội bộ chỉ được đặt lại bởi quản
          lý quán.
        </p>

        <ol className="lg-dialog-steps">
          {steps.map((step, index) => (
            <li
              key={step}
              className="lg-dialog-step"
              style={{ animationDelay: `${100 + index * 80}ms` }}
            >
              <span className="lg-step-num">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="lg-dialog-contact">
          <span className="lg-contact-avatar" aria-hidden="true">
            QL
          </span>
          <p>
            <strong>Quản lý quán</strong>
            <span>
              Liên hệ trực tiếp tại quầy hoặc qua nhóm nội bộ của quán.
            </span>
          </p>
        </div>

        <button
          type="button"
          className="lg-submit-btn is-compact"
          onClick={onClose}
        >
          Đã hiểu
        </button>
      </div>
    </div>
  );
}

function LoginInfoNotice({
  icon = 'lock',
  children,
}: {
  icon?: LoginIconName;
  children: ReactNode;
}) {
  return (
    <div className="lg-info-notice" role="status">
      <span className="lg-notice-icon">
        <LoginIcon name={icon} size={17} />
      </span>
      <div className="lg-notice-content">{children}</div>
    </div>
  );
}

interface LoginProps {
  next?: StaffAreaPath;
  sessionNotice?: string;
  currentStaff?: StaffDto | null;
  onSuccess?: (role: StaffRole) => void;
  onGoHome?: () => void;
  onNavigate?: (path: string) => void;
  onLogout?: () => Promise<void> | void;
}

export function Login({
  next,
  sessionNotice,
  currentStaff = null,
  onSuccess,
  onGoHome,
  onNavigate,
  onLogout,
}: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    password?: string;
  }>({});
  const [authError, setAuthError] = useState('');
  const [lockUntil, setLockUntil] = useState(0);
  const [lockMessage, setLockMessage] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [capsLock, setCapsLock] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const locked = lockUntil > now;
  const waitSeconds = Math.max(0, Math.ceil((lockUntil - now) / 1000));

  useEffect(() => {
    if (!lockUntil) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= lockUntil) {
        setLockUntil(0);
        setLockMessage('');
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [lockUntil]);

  const shakeForm = () => {
    shakeElement(formRef.current);
  };

  const checkCaps = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (typeof event.getModifierState === 'function') {
      setCapsLock(event.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || locked) return;

    const trimmedUsername = username.trim();
    const nextFieldErrors = {
      username: trimmedUsername ? undefined : 'Vui lòng nhập tên đăng nhập.',
      password: password ? undefined : 'Vui lòng nhập mật khẩu.',
    };
    setFieldErrors(nextFieldErrors);
    setAuthError('');

    if (nextFieldErrors.username || nextFieldErrors.password) {
      shakeForm();
      (nextFieldErrors.username ? usernameRef : passwordRef).current?.focus();
      return;
    }

    setBusy(true);
    try {
      const result = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: trimmedUsername,
          password,
          keepSignedIn,
        }),
      });
      saveLogin(result, keepSignedIn);
      setPassword('');
      onSuccess?.(result.user.role);
    } catch (error) {
      shakeForm();
      if (error instanceof ApiFailure && error.status === 429) {
        const current = Date.now();
        setNow(current);
        setLockUntil(current + LOGIN_LOCK_SECONDS * 1000);
        setLockMessage(errorMessage(error));
      } else {
        setAuthError(errorMessage(error));
      }
    } finally {
      setBusy(false);
    }
  };

  const goMenu = () => {
    if (onGoHome) onGoHome();
    else window.location.assign('/menu');
  };

  const goPath = (target: string) => {
    if (onNavigate) onNavigate(target);
    else window.location.assign(target);
  };

  return (
    <div className="lg-page">
      <BrandShowcase />

      <div className="lg-right-col">
        <header className="lg-header">
          <a
            href="/menu"
            className="lg-logo"
            aria-label="G18. CAFÉ — Quay lại thực đơn"
            onClick={(event) => {
              event.preventDefault();
              goMenu();
            }}
          >
            <img
              src="/logos/logo_2.jpg"
              alt=""
              width={36}
              height={36}
              className="lg-logo-img"
            />
            <span className="lg-logo-text">
              G18<span className="lg-logo-dot">.</span> CAFÉ
            </span>
          </a>

          <a
            href="/menu"
            className="lg-back-pill"
            onClick={(event) => {
              event.preventDefault();
              goMenu();
            }}
          >
            <LoginIcon name="back" size={18} />
            Xem thực đơn
          </a>
        </header>

        <main className="lg-main">
          <div className="lg-card">
            <p className="lg-eyebrow-pill">
              <LoginIcon name="lock" size={14} />
              Dành cho nhân viên
            </p>

            <h1 className="lg-title">
              <span className="lg-rise-line">
                <span className="lg-rise-inner">Đăng nhập</span>
              </span>{' '}
              <span className="lg-rise-line">
                <span
                  className="lg-rise-inner"
                  style={{ animationDelay: '0.08s' }}
                >
                  nhân viên
                </span>
              </span>
            </h1>

            <p className="lg-subtitle">
              Dùng tài khoản do quản lý quán cấp để vào ca làm việc.
            </p>

            {sessionNotice && !currentStaff && (
              <LoginInfoNotice icon="lock">{sessionNotice}</LoginInfoNotice>
            )}

            {next && !currentStaff && (
              <LoginInfoNotice icon="lock">
                Vui lòng đăng nhập để vào khu vực{' '}
                <strong>{AREA_META[next].title}</strong>.
              </LoginInfoNotice>
            )}

            {currentStaff && (
              <LoginInfoNotice icon="user">
                <span>
                  Bạn đang đăng nhập với{' '}
                  <strong>{currentStaff.fullName}</strong> (
                  {formatRole(currentStaff.role)}).
                </span>
                <div className="lg-session-actions">
                  <button
                    type="button"
                    className="lg-chip-btn is-dark"
                    onClick={() => {
                      if (onSuccess) onSuccess(currentStaff.role);
                      else goPath(ROLE_HOME[currentStaff.role]);
                    }}
                  >
                    Vào {AREA_META[ROLE_HOME[currentStaff.role]].title}
                    <LoginIcon name="right" size={15} />
                  </button>
                  {onLogout && (
                    <button
                      type="button"
                      className="lg-chip-btn is-white"
                      onClick={() => void onLogout()}
                    >
                      Đăng xuất
                    </button>
                  )}
                </div>
              </LoginInfoNotice>
            )}

            <form
              ref={formRef}
              noValidate
              className="lg-form"
              onSubmit={handleSubmit}
              aria-describedby="login-status"
            >
              <div className="lg-field" style={{ animationDelay: '0.16s' }}>
                <label htmlFor="login-username">Tên đăng nhập</label>
                <div className="lg-input-wrap">
                  <span className="lg-input-icon" aria-hidden="true">
                    <LoginIcon name="user" size={19} />
                  </span>
                  <input
                    ref={usernameRef}
                    id="login-username"
                    name="username"
                    type="text"
                    required
                    maxLength={100}
                    disabled={busy}
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="Nhập tên đăng nhập"
                    value={username}
                    aria-invalid={fieldErrors.username ? true : undefined}
                    aria-describedby={
                      fieldErrors.username ? 'login-username-error' : undefined
                    }
                    className={`lg-input${fieldErrors.username ? ' has-error' : ''}`}
                    onChange={(event) => {
                      setUsername(event.target.value);
                      if (fieldErrors.username) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          username: undefined,
                        }));
                      }
                      if (authError) setAuthError('');
                      if (lockUntil) {
                        setLockUntil(0);
                        setLockMessage('');
                      }
                    }}
                  />
                </div>
                {fieldErrors.username && (
                  <p id="login-username-error" className="lg-field-error">
                    <LoginIcon name="alert" size={14} />
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div className="lg-field" style={{ animationDelay: '0.22s' }}>
                <label htmlFor="login-password">Mật khẩu</label>
                <div className="lg-input-wrap">
                  <span className="lg-input-icon" aria-hidden="true">
                    <LoginIcon name="lock" size={19} />
                  </span>
                  <input
                    ref={passwordRef}
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    maxLength={200}
                    disabled={busy}
                    autoComplete="current-password"
                    enterKeyHint="go"
                    placeholder="Nhập mật khẩu"
                    value={password}
                    aria-invalid={fieldErrors.password ? true : undefined}
                    aria-describedby={
                      fieldErrors.password ? 'login-password-error' : undefined
                    }
                    className={`lg-input has-toggle${fieldErrors.password ? ' has-error' : ''}`}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          password: undefined,
                        }));
                      }
                      if (authError) setAuthError('');
                    }}
                    onKeyDown={checkCaps}
                    onKeyUp={checkCaps}
                    onBlur={() => setCapsLock(false)}
                  />
                  <button
                    type="button"
                    className="lg-pw-toggle"
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    <span
                      key={String(showPassword)}
                      className="lg-pw-toggle-icon"
                    >
                      <LoginIcon
                        name={showPassword ? 'eyeOff' : 'eye'}
                        size={18}
                      />
                    </span>
                    <span aria-hidden="true">
                      {showPassword ? 'Ẩn' : 'Hiện'}
                    </span>
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="login-password-error" className="lg-field-error">
                    <LoginIcon name="alert" size={14} />
                    {fieldErrors.password}
                  </p>
                )}
                {capsLock && (
                  <p className="lg-caps-warn">
                    <LoginIcon name="caps" size={14} />
                    Caps Lock đang bật.
                  </p>
                )}
              </div>

              <div className="lg-options-wrap" style={{ animationDelay: '0.28s' }}>
                <div className="lg-options-row">
                  <label className="lg-remember-label">
                    <span className="lg-checkbox-control">
                      <input
                        type="checkbox"
                        checked={keepSignedIn}
                        disabled={busy}
                        onChange={(event) =>
                          setKeepSignedIn(event.target.checked)
                        }
                      />
                      <span
                        className={`lg-checkbox-box${keepSignedIn ? ' is-checked' : ''}`}
                        aria-hidden="true"
                      >
                        {keepSignedIn && (
                          <span className="lg-checkbox-tick">
                            <LoginIcon name="check" size={14} />
                          </span>
                        )}
                      </span>
                    </span>
                    <span>Duy trì đăng nhập 7 ngày</span>
                  </label>

                  <button
                    type="button"
                    className="lg-forgot-btn"
                    onClick={() => setForgotOpen(true)}
                  >
                    Quên mật khẩu?
                  </button>
                </div>

                {keepSignedIn && (
                  <p className="lg-remember-hint">
                    Phiên được lưu trên thiết bị này. Không nên bật trên máy
                    dùng chung.
                  </p>
                )}
              </div>

              <div id="login-status" aria-live="assertive">
                {locked ? (
                  <div role="alert" className="lg-alert is-rate-limited">
                    <div className="lg-alert-row">
                      <span className="lg-notice-icon">
                        <LoginIcon name="clock" size={17} />
                      </span>
                      <p>
                        <strong>Đăng nhập quá nhiều lần (429)</strong>
                        <span>
                          {lockMessage || 'Vui lòng thử lại sau'}{' '}
                          <b className="tabular">
                            {Math.floor(waitSeconds / 60)}:
                            {String(waitSeconds % 60).padStart(2, '0')}
                          </b>
                          .
                        </span>
                      </p>
                    </div>
                    <div className="lg-lock-track" aria-hidden="true">
                      <div
                        className="lg-lock-fill"
                        style={{
                          width: `${Math.min(100, (waitSeconds / LOGIN_LOCK_SECONDS) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : authError ? (
                  <div role="alert" className="lg-alert is-error">
                    <span className="lg-notice-icon">
                      <LoginIcon name="alert" size={17} />
                    </span>
                    <p>{authError}</p>
                  </div>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={busy || locked}
                className={`lg-submit-btn${locked ? ' is-locked' : ''}`}
              >
                {busy ? (
                  <>
                    <span className="lg-spinner" aria-hidden="true" />
                    Đang đăng nhập…
                  </>
                ) : locked ? (
                  <>
                    <LoginIcon name="clock" size={18} />
                    Tạm khóa · {waitSeconds}s
                  </>
                ) : (
                  <>
                    Đăng nhập
                    <LoginIcon name="right" size={18} />
                  </>
                )}
              </button>
            </form>
          </div>
        </main>

        <footer className="lg-footer">
          G18. CAFÉ · Hệ thống gọi món tại bàn
        </footer>
      </div>

      {forgotOpen && (
        <ForgotPasswordDialog onClose={() => setForgotOpen(false)} />
      )}
    </div>
  );
}
