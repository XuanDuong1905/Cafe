import { useState, type FormEvent } from 'react';
import type { StaffAccountDto, StaffRole } from '@cafe/contracts';

import { ApiClientError, loginStaff, ROLE_LABELS } from './auth-store';

export interface LoginViewProps {
  requiredRole?: StaffRole;
  targetLabel?: string;
  sessionMessage?: string;
  onLoggedIn: (user: StaffAccountDto) => void;
}

const DEMO_ACCOUNTS: Array<{ label: string; username: string; password: string; role: StaffRole }> = [
  { label: 'Quản lý (manager)', username: 'manager', password: 'Manager@123', role: 'MANAGER' },
  { label: 'Phục vụ (server)', username: 'server', password: 'Server@123', role: 'SERVER' },
  { label: 'Pha chế (barista)', username: 'barista', password: 'Barista@123', role: 'BARISTA' },
];

export function LoginView({
  requiredRole,
  targetLabel,
  sessionMessage,
  onLoggedIn,
}: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await loginStaff({ username, password });
      onLoggedIn(result.user);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Không thể đăng nhập lúc này. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-gate-wrap">
      <div className="auth-gate-card">
        <div>
          <span className="eyebrow">G18 COFFEE · XÁC THỰC NỘI BỘ</span>
          <h2>Đăng nhập nhân viên</h2>
          <p className="auth-gate-subtitle">
            {requiredRole
              ? `Khu vực ${targetLabel ?? ''} yêu cầu tài khoản có vai trò ${ROLE_LABELS[requiredRole]}.`
              : 'Đăng nhập bằng tài khoản được cấp để truy cập đúng khu vực phân quyền.'}
          </p>
        </div>

        {sessionMessage && <div className="notice-box warn">{sessionMessage}</div>}
        {error && <div className="notice-box error">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="form-field">
            Tên đăng nhập
            <input
              type="text"
              autoComplete="username"
              placeholder="Ví dụ: manager, server, barista"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>

          <label className="form-field">
            Mật khẩu
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          <button type="submit" className="btn primary" disabled={submitting}>
            {submitting ? 'Đang xác thực…' : 'Đăng nhập'}
          </button>
        </form>

        <div className="demo-accounts-box">
          <span className="demo-accounts-title">Điền nhanh tài khoản mẫu để kiểm thử phân quyền:</span>
          <div className="demo-accounts-btns">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                className={`btn${requiredRole === acc.role ? ' active' : ''}`}
                onClick={() => {
                  setUsername(acc.username);
                  setPassword(acc.password);
                  setError('');
                }}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
