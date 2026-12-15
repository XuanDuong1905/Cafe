import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import express from 'express';

import { requireStaffRole } from '../service/auth.js';

import { AuthError } from './errors.js';
import { createAuthenticateStaffMiddleware } from './middleware.js';
import { hashPassword, verifyPassword } from './password.js';
import { InMemoryAuthRepository } from './repository.js';
import { createAuthRouter } from './router.js';
import { AuthService } from './service.js';

function createAuthFixture(initialNow = Date.parse('2026-12-10T08:00:00.000Z')) {
  let currentNow = initialNow;
  const repository = new InMemoryAuthRepository({ now: () => currentNow });
  const service = new AuthService({
    repository,
    jwtSecret: 'test-jwt-secret-key-for-tv3-auth-tests',
    sessionTtlSeconds: 3600,
    now: () => currentNow,
  });

  return {
    repository,
    service,
    advanceSeconds: (seconds: number) => {
      currentNow += seconds * 1000;
    },
  };
}

async function startTestServer(service: AuthService) {
  const app = express();
  app.use(express.json());
  app.use('/api', createAuthenticateStaffMiddleware(service));
  app.use('/api', createAuthRouter(service));
  app.get('/api/pos-only', requireStaffRole('SERVER'), (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/api/kds-only', requireStaffRole('BARISTA'), (_req, res) => {
    res.json({ ok: true });
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe('Auth module (TV3 — CN-10, CN-13, QD-02, TC-13, TC-14)', () => {
  it('hashes and verifies passwords in TV2-compatible scrypt format', () => {
    const hashed = hashPassword('Manager@123', 'g18-manager-salt');
    assert.ok(hashed.startsWith('scrypt$g18-manager-salt$'));
    assert.equal(verifyPassword('Manager@123', hashed), true);
    assert.equal(verifyPassword('WrongPass', hashed), false);
    assert.equal(verifyPassword('Manager@123', 'invalid-format'), false);
  });

  it('TC-13: logs in valid staff, verifies session, and blocks invalid credentials or locked accounts', async () => {
    const { service } = createAuthFixture();

    const login = await service.login({ username: 'manager', password: 'Manager@123' });
    assert.equal(login.tokenType, 'Bearer');
    assert.equal(login.user.role, 'MANAGER');
    assert.ok(login.accessToken.split('.').length === 3);

    const verified = await service.verifyAccessToken(login.accessToken);
    assert.equal(verified.staff.id, login.user.id);
    assert.equal(verified.staff.role, 'MANAGER');
    assert.equal(verified.staff.sessionId, login.sessionId);

    const me = await service.getMe(verified.staff);
    assert.equal(me.user.username, 'manager');
    assert.equal(me.sessionId, login.sessionId);

    await assert.rejects(
      () => service.login({ username: 'manager', password: 'WrongPassword' }),
      (err: unknown) => err instanceof AuthError && err.code === 'INVALID_CREDENTIALS',
    );

    await assert.rejects(
      () => service.login({ username: 'nonexistent', password: 'Manager@123' }),
      (err: unknown) => err instanceof AuthError && err.code === 'INVALID_CREDENTIALS',
    );
  });

  it('TC-13 / QD-02: logout immediately revokes session and blocks old JWT', async () => {
    const { service } = createAuthFixture();

    const login = await service.login({ username: 'server', password: 'Server@123' });
    const verified = await service.verifyAccessToken(login.accessToken);

    const logout = await service.logout(verified.staff);
    assert.equal(logout.ok, true);
    assert.equal(logout.sessionId, login.sessionId);

    await assert.rejects(
      () => service.verifyAccessToken(login.accessToken),
      (err: unknown) => err instanceof AuthError && err.code === 'SESSION_REVOKED',
    );
  });

  it('rejects expired JWT sessions', async () => {
    const { service, advanceSeconds } = createAuthFixture();

    const login = await service.login({ username: 'barista', password: 'Barista@123' });
    advanceSeconds(3601);

    await assert.rejects(
      () => service.verifyAccessToken(login.accessToken),
      (err: unknown) => err instanceof AuthError && err.code === 'SESSION_EXPIRED',
    );
  });

  it('TC-13 / TC-14: creates staff account, blocks duplicate username, locks account and revokes active sessions', async () => {
    const { service } = createAuthFixture();
    const managerLogin = await service.login({ username: 'manager', password: 'Manager@123' });
    const managerStaff = {
      id: managerLogin.user.id,
      role: managerLogin.user.role,
      sessionId: managerLogin.sessionId,
    };

    const created = await service.createAccount({
      username: 'server.new',
      fullName: 'Nhân viên mới',
      password: 'Password123',
      role: 'SERVER',
    });
    assert.equal(created.username, 'server.new');
    assert.equal(created.role, 'SERVER');
    assert.equal(created.isActive, true);

    await assert.rejects(
      () =>
        service.createAccount({
          username: 'SERVER.NEW',
          fullName: 'Trùng tên',
          password: 'Password123',
          role: 'SERVER',
        }),
      (err: unknown) => err instanceof AuthError && err.code === 'USERNAME_TAKEN',
    );

    const newStaffLogin1 = await service.login({ username: 'server.new', password: 'Password123' });
    const newStaffLogin2 = await service.login({ username: 'server.new', password: 'Password123' });

    // Lock the account -> must revoke both active sessions immediately
    const locked = await service.updateAccount(created.id, { isActive: false }, managerStaff);
    assert.equal(locked.account.isActive, false);
    assert.equal(locked.revokedSessionsCount, 2);

    await assert.rejects(
      () => service.verifyAccessToken(newStaffLogin1.accessToken),
      (err: unknown) => err instanceof AuthError && err.code === 'SESSION_REVOKED',
    );
    await assert.rejects(
      () => service.verifyAccessToken(newStaffLogin2.accessToken),
      (err: unknown) => err instanceof AuthError && err.code === 'SESSION_REVOKED',
    );
    await assert.rejects(
      () => service.login({ username: 'server.new', password: 'Password123' }),
      (err: unknown) => err instanceof AuthError && err.code === 'ACCOUNT_DISABLED',
    );

    // Manager cannot lock self
    await assert.rejects(
      () => service.updateAccount(managerStaff.id, { isActive: false }, managerStaff),
      (err: unknown) => err instanceof AuthError && err.code === 'CANNOT_LOCK_SELF',
    );

    // Unlock allows fresh login
    await service.updateAccount(created.id, { isActive: true, role: 'BARISTA' }, managerStaff);
    const relogin = await service.login({ username: 'server.new', password: 'Password123' });
    assert.equal(relogin.user.role, 'BARISTA');
  });

  it('enforces role-based access control over HTTP via authenticateStaff middleware', async () => {
    const { service } = createAuthFixture();
    const { baseUrl, close } = await startTestServer(service);

    try {
      // Login as SERVER
      const serverRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'server', password: 'Server@123' }),
      });
      assert.equal(serverRes.status, 200);
      const serverData = (await serverRes.json()) as { accessToken: string };

      // SERVER can access /api/pos-only and /api/auth/me
      const posOk = await fetch(`${baseUrl}/api/pos-only`, {
        headers: { authorization: `Bearer ${serverData.accessToken}` },
      });
      assert.equal(posOk.status, 200);

      // SERVER cannot access /api/admin/accounts or /api/kds-only
      const adminDenied = await fetch(`${baseUrl}/api/admin/accounts`, {
        headers: { authorization: `Bearer ${serverData.accessToken}` },
      });
      assert.equal(adminDenied.status, 403);

      const kdsDenied = await fetch(`${baseUrl}/api/kds-only`, {
        headers: { authorization: `Bearer ${serverData.accessToken}` },
      });
      assert.equal(kdsDenied.status, 403);

      // Login as MANAGER -> can list accounts, cannot access /api/pos-only (QD-02)
      const mgrRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: 'manager', password: 'Manager@123' }),
      });
      assert.equal(mgrRes.status, 200);
      const mgrData = (await mgrRes.json()) as { accessToken: string };

      const accountsOk = await fetch(`${baseUrl}/api/admin/accounts`, {
        headers: { authorization: `Bearer ${mgrData.accessToken}` },
      });
      assert.equal(accountsOk.status, 200);

      const mgrPosDenied = await fetch(`${baseUrl}/api/pos-only`, {
        headers: { authorization: `Bearer ${mgrData.accessToken}` },
      });
      assert.equal(mgrPosDenied.status, 403);

      // Logout revokes token -> /api/auth/me returns 401
      const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { authorization: `Bearer ${mgrData.accessToken}` },
      });
      assert.equal(logoutRes.status, 200);

      const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
        method: 'GET',
        headers: { authorization: `Bearer ${mgrData.accessToken}` },
      });
      assert.equal(meAfterLogout.status, 401);
    } finally {
      await close();
    }
  });

  it('NFR-SEC-03: returns 429 RATE_LIMITED when login requests exceed per-IP threshold', async () => {
    const { service } = createAuthFixture();
    const app = express();
    app.use(express.json());
    app.use('/api', createAuthRouter(service, { loginRateLimit: { maxRequests: 2, windowMs: 60_000 } }));

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address();
    assert(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const attempt = () =>
        fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ username: 'manager', password: 'wrong' }),
        });

      assert.equal((await attempt()).status, 401);
      assert.equal((await attempt()).status, 401);
      const limited = await attempt();
      assert.equal(limited.status, 429);
      const errBody = (await limited.json()) as { code: string };
      assert.equal(errBody.code, 'RATE_LIMITED');
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });
});
