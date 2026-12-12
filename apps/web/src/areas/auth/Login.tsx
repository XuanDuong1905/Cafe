import { useState, type FormEvent } from 'react';
import type { LoginResponse, StaffRole } from '@cafe/contracts';
import { apiRequest, errorMessage, saveLogin } from '../../lib/api';
import { IconEye, IconEyeOff } from '../../components/Icons';

interface LoginProps {
  onSuccess?: (role: StaffRole) => void;
  onGoHome?: () => void;
}

export function Login({ onSuccess, onGoHome }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [error, setError] = useState('');
  const [helperMsg, setHelperMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: username.trim(),
          password,
          keepSignedIn,
        }),
      });
      saveLogin(result, keepSignedIn);
      setPassword('');
      onSuccess?.(result.user.role);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <header className="login-topbar">
        <a
          href="/menu"
          className="login-brand-link"
          aria-label="Quay lại thực đơn G18. CAFÉ"
          onClick={(e) => {
            e.preventDefault();
            if (onGoHome) onGoHome();
            else window.location.assign('/menu');
          }}
        >
          <img
            src="/logos/logo_2.jpg"
            alt="G18. CAFÉ"
            className="login-topbar-logo"
          />
        </a>
      </header>

      <div className="login-stage">
        <form className="login-box" onSubmit={handleSubmit}>
          <h1>Đăng nhập nhân viên</h1>

          <div className={`floating-field${username ? ' has-value' : ''}`}>
            <input
              id="login-username"
              required
              maxLength={100}
              disabled={busy}
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (helperMsg) setHelperMsg('');
              }}
              placeholder=" "
              autoComplete="username"
            />
            <label htmlFor="login-username">Tên đăng nhập</label>
          </div>

          <div
            className={`floating-field has-icon${password ? ' has-value' : ''}`}
          >
            <input
              id="login-password"
              required
              maxLength={200}
              disabled={busy}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder=" "
              autoComplete="current-password"
            />
            <label htmlFor="login-password">Mật khẩu</label>
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <IconEye size={19} /> : <IconEyeOff size={19} />}
            </button>
          </div>

          <div className="login-options">
            <label className="login-checkbox">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(event) => setKeepSignedIn(event.target.checked)}
                disabled={busy}
              />
              Duy trì đăng nhập 7 ngày
            </label>
            <button
              type="button"
              className="login-link"
              onClick={() =>
                setHelperMsg(
                  'Vui lòng liên hệ quản lý quán để cấp lại mật khẩu tài khoản nội bộ.',
                )
              }
            >
              Quên mật khẩu?
            </button>
          </div>
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
          )}
          {helperMsg && <p className="login-helper">{helperMsg}</p>}

          <div className="login-submit-wrap">
            <button type="submit" className="login-submit-btn" disabled={busy}>
              {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
