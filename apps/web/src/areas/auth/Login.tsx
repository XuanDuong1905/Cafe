import { useState, type FormEvent } from 'react';
import { IconEye, IconEyeOff } from '../../components/Icons';

interface LoginProps {
  onSuccess: (targetPath: '/admin' | '/pos' | '/kds') => void;
  onGoHome: () => void;
}

export function Login({ onSuccess, onGoHome }: LoginProps) {
  const [username, setUsername] = useState('admin.duong');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [helperMsg, setHelperMsg] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setHelperMsg('Vui lòng nhập tên đăng nhập hoặc email nhân viên.');
      return;
    }
    const lower = username.trim().toLowerCase();
    if (lower.startsWith('pos')) {
      onSuccess('/pos');
    } else if (lower.startsWith('kds')) {
      onSuccess('/kds');
    } else {
      onSuccess('/admin');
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
            onGoHome();
          }}
        >
          <img src="/logos/logo_2.jpg" alt="G18. CAFÉ" className="login-topbar-logo" />
        </a>
      </header>

      <main className="login-stage">
        <form className="login-box" onSubmit={handleSubmit} noValidate>
          <h1>Chào mừng trở lại!</h1>

          <div className={`floating-field${username ? ' has-value' : ''}`}>
            <input
              id="login-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (helperMsg) setHelperMsg('');
              }}
              placeholder=" "
              autoComplete="username"
            />
            <label htmlFor="login-username">Tên đăng nhập hoặc email</label>
          </div>

          <div className={`floating-field has-icon${password ? ' has-value' : ''}`}>
            <input
              id="login-password"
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
            <div className="login-keep">
              <label className="login-checkbox">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                />
                <span>Duy trì đăng nhập.</span>
              </label>
              <button
                type="button"
                className="login-link"
                onClick={() =>
                  setHelperMsg(
                    'Phiên đăng nhập sẽ được giữ trên thiết bị này cho đến khi bạn đăng xuất hoặc Quản lý thu hồi.',
                  )
                }
              >
                Chi tiết
              </button>
            </div>

            <button
              type="button"
              className="login-link"
              onClick={() =>
                setHelperMsg('Vui lòng liên hệ Quản lý quán (admin.duong) để cấp lại mật khẩu tài khoản nội bộ.')
              }
            >
              Quên mật khẩu?
            </button>
          </div>

          {helperMsg && <p className="login-helper">{helperMsg}</p>}

          <div className="login-submit-wrap">
            <button type="submit" className="login-submit-btn">
              Đăng nhập
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
