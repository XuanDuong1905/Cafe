import { test, expect } from '@playwright/test';

test('POS restores a committed receipt after a lost reply and reload without charging twice', async ({
  page,
  request,
}) => {
  async function api(
    path: string,
    body?: unknown,
    token?: string,
    method = 'POST',
  ) {
    const response = await request.fetch('/api' + path, {
      method,
      data: body,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  }
  const server = await api('/auth/login', {
    username: 'server',
    password: 'Server@123',
  });
  const barista = await api('/auth/login', {
    username: 'barista',
    password: 'Barista@123',
  });
  const menu = await api('/menu', undefined, undefined, 'GET');
  const dish = menu.items.find(
    (item: { available: boolean }) => item.available,
  );
  const pending = await api('/orders', {
    qrCode: 'QR-B06',
    items: [{ menuItemId: dish.id, quantity: 1 }],
  });
  const { order } = await api(
    `/orders/${pending.request.id}/approve`,
    {},
    server.token,
  );
  for (const item of order.items) {
    for (const status of ['PREPARING', 'READY'])
      await api(
        `/order-items/${item.id}/status`,
        { status },
        barista.token,
        'PATCH',
      );
    await api(`/order-items/${item.id}/served`, {}, server.token);
  }
  await page.goto('/pos');
  await page.getByLabel('Tên đăng nhập').fill('server');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Server@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.locator('.pos-table-tile').filter({ hasText: order.id }).click();
  await page.getByRole('button', { name: 'Chốt hóa đơn', exact: true }).click();
  const confirm = page.getByRole('button', { name: 'Xác nhận đã thu', exact: true });
  await expect(confirm).toBeEnabled();
  let payments = 0;
  await page.route('**/api/invoices/*/confirm', async (route) => {
    payments++;
    const committed = await route.fetch();
    expect(committed.status()).toBe(200);
    await route.abort('failed');
  });
  const history = `**/api/orders/${order.id}/invoices`;
  await page.route(history, (route) => route.abort('failed'));
  await confirm.click();
  await expect(
    page.getByRole('button', { name: 'Kiểm tra lại hóa đơn' }),
  ).toBeEnabled();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Kiểm tra lại hóa đơn' }),
  ).toBeVisible();
  await page.unroute(history);
  await page.reload();
  const receipt = page.getByRole('region', { name: 'Hóa đơn đã thu' });
  await expect(receipt).toBeVisible();
  await page.reload();
  await expect(receipt).toBeVisible();
  await page.route(history, (route) => route.abort('failed'));
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Kiểm tra lại hóa đơn' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Thử lại thanh toán' }),
  ).toHaveCount(0);
  await page.unroute(history);
  await page.getByRole('button', { name: 'Kiểm tra lại hóa đơn' }).click();
  await expect(receipt).toBeVisible();
  const invoices = await api(
    `/orders/${order.id}/invoices`,
    undefined,
    server.token,
    'GET',
  );
  expect(invoices.invoices).toHaveLength(1);
  expect(payments).toBe(1);
});
