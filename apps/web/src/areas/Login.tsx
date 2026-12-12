import { useState, type FormEvent } from 'react';
import type { LoginResponse } from '@cafe/contracts';
import { apiRequest, errorMessage, saveLogin } from '../lib/api';
export function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const fields = new FormData(event.currentTarget);
    try {
      saveLogin(
        await apiRequest<LoginResponse>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            username: fields.get('username'),
            password: fields.get('password'),
          }),
        }),
      );
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel login-panel">
      <h1>Đăng nhập nhân viên</h1>
      <p>Dùng tài khoản được quản lý cấp cho vai trò của bạn.</p>
      <form onSubmit={submit}>
        <label>
          Tên đăng nhập
          <input
            name="username"
            autoComplete="username"
            required
            maxLength={100}
          />
        </label>
        <label>
          Mật khẩu
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={200}
          />
        </label>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        <button className="primary-button" disabled={busy}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </section>
  );
}
