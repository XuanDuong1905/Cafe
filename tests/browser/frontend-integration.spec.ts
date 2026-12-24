import { test, expect, type Page } from '@playwright/test';

async function assertResponsive(page: Page, name: string) {
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    if (width === 320 || width === 1440) {
      await page.screenshot({
        animations: 'disabled',
        path: `test-results/integrated-${name}-${width}.png`,
        fullPage: true,
      });
    }
  }
}

test('public menu uses real categories and search; ordering requires a table QR', async ({
  page,
}) => {
  await page.goto('/menu');
  await expect(
    page.getByRole('heading', { name: 'Thực đơn đồ uống' }),
  ).toBeVisible();
  await expect(
    page.getByText('Quét mã QR tại bàn', { exact: false }),
  ).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm món uống' }).fill('Caffè Latte');
  await expect(page.locator('.menu-card')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Gửi yêu cầu' })).toHaveCount(
    0,
  );
  await page
    .getByRole('searchbox', { name: 'Tìm món uống' })
    .fill('không tồn tại');
  await expect(page.getByText('Không tìm thấy món phù hợp.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Tìm món uống' }).fill('');
  await assertResponsive(page, 'menu');
});

test('table selection resolves a real table and still requires staff approval', async ({
  page,
}) => {
  await page.goto('/menu');
  await expect(
    page.getByRole('combobox', { name: 'Chọn bàn', exact: true }),
  ).toContainText('Bàn 01');
  await page
    .getByRole('combobox', { name: 'Chọn bàn', exact: true })
    .selectOption('QR-B01');
  await expect(page).toHaveURL(/qr=QR-B01/);
  await page.getByRole('button', { name: 'Thêm Caffè Latte', exact: true }).click();
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  await expect(
    page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Hủy yêu cầu', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
  ).toHaveCount(0);
});

test('remembered login survives a new tab and logout clears both tabs', async ({
  context,
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập', { exact: true }).fill('server');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Server@123');
  await page
    .getByRole('checkbox', { name: 'Duy trì đăng nhập 7 ngày' })
    .check();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Phục vụ · POS' }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      Boolean(localStorage.getItem('cafe:staff-token')),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() => sessionStorage.getItem('cafe:staff-token')),
  ).toBeNull();
  const next = await context.newPage();
  await next.goto('/pos');
  await expect(
    next.getByRole('heading', { name: 'Phục vụ · POS' }),
  ).toBeVisible();
  await next.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(
    next.getByRole('heading', { name: 'Đăng nhập nhân viên' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Đăng nhập nhân viên' }),
  ).toBeVisible();
  expect(
    await next.evaluate(() => localStorage.getItem('cafe:staff-token')),
  ).toBeNull();
});

test('split cups retain separate notes and the cart survives a failed submission', async ({
  page,
}) => {
  await page.goto('/menu?qr=QR-B06');
  await page
    .getByRole('button', { name: 'Thêm Caffè Latte', exact: true })
    .click({ clickCount: 2 });
  const cart = page.getByRole('complementary', { name: 'Giỏ hàng' });
  await expect(cart.getByRole('heading')).toHaveText('Giỏ hàng · 2 món');
  await cart.getByRole('button', { name: 'Tách ly' }).click();
  const notes = cart.getByRole('textbox', { name: 'Ghi chú cho Caffè Latte' });
  await expect(notes).toHaveCount(2);
  await notes.nth(0).fill('Ít đá');
  await notes.nth(1).fill('Không đường');
  await page
    .getByRole('textbox', { name: 'Ghi chú', exact: true })
    .fill('Mang ra cùng lúc');
  await assertResponsive(page, 'cart');
  // Clicking the current menu tab must retain the scanned QR and cart.
  await page
    .getByRole('navigation', { name: 'Khu vực làm việc' })
    .getByRole('button', { name: 'Thực đơn', exact: true })
    .click();
  await expect(page).toHaveURL(/qr=QR-B06/);
  await page.route('**/api/orders', (route) => route.abort('failed'));
  const request = page.waitForRequest(
    (request) =>
      request.method() === 'POST' && request.url().endsWith('/api/orders'),
  );
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  const failed = await request;
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(notes.nth(0)).toHaveValue('Ít đá');
  await expect(
    page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
  ).toHaveCount(0);
  await page.unroute('**/api/orders');
  const retry = page.waitForRequest(
    (request) =>
      request.method() === 'POST' && request.url().endsWith('/api/orders'),
  );
  await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
  const sent = await retry;
  expect(sent.headers()['idempotency-key']).toBe(
    failed.headers()['idempotency-key'],
  );
  expect(sent.postDataJSON().items).toEqual([
    expect.objectContaining({ quantity: 1, note: 'Ít đá · Mang ra cùng lúc' }),
    expect.objectContaining({
      quantity: 1,
      note: 'Không đường · Mang ra cùng lúc',
    }),
  ]);
  await expect(
    page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText('Ít đá · Mang ra cùng lúc', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Không đường · Mang ra cùng lúc', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Hủy yêu cầu', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
  ).toHaveCount(0);
});

test('new login authenticates with the API and workspaces fit supported screen widths', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    for (const [username, password, path, title] of [
      ['server', 'Server@123', '/pos', 'Phục vụ · POS'],
      ['barista', 'Barista@123', '/kds', 'Pha chế · KDS'],
      ['manager', 'Manager@123', '/admin', 'Quản lý quán'],
    ]) {
      await page.goto('/login');
      if (username === 'server') {
        await page
          .getByRole('button', { name: 'Đăng nhập', exact: true })
          .click();
        await expect(
          page.getByLabel('Tên đăng nhập', { exact: true }),
        ).toHaveAttribute('aria-invalid', 'true');
        await expect(
          page.getByText('Vui lòng nhập tên đăng nhập.'),
        ).toBeVisible();
        await page
          .getByRole('button', { name: 'Quên mật khẩu?', exact: true })
          .click();
        const forgotDialog = page.getByRole('dialog');
        await expect(
          forgotDialog.getByRole('heading', { name: 'Quên mật khẩu?' }),
        ).toBeVisible();
        await forgotDialog
          .getByRole('button', { name: 'Đã hiểu', exact: true })
          .click();
        await expect(forgotDialog).toHaveCount(0);
      }
      await page.getByLabel('Tên đăng nhập', { exact: true }).fill(username);
      await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
      if (username === 'server') {
        await assertResponsive(page, 'login');
        await page
          .getByRole('button', { name: 'Hiện mật khẩu', exact: true })
          .click();
        await expect(
          page.getByLabel('Mật khẩu', { exact: true }),
        ).toHaveAttribute('type', 'text');
        await page
          .getByRole('button', { name: 'Ẩn mật khẩu', exact: true })
          .click();
      }
      await page
        .getByRole('button', { name: 'Đăng nhập', exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(
        page.getByRole('heading', { name: title, exact: true }),
      ).toBeVisible();
      if (path === '/admin')
        await expect(page.getByRole('table')).toBeVisible();
      await assertResponsive(page, path.slice(1));
      if (path === '/admin') {
        const create = page.getByRole('button', {
          name: 'Thêm mới',
          exact: true,
        });
        await create.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByLabel('Mã', { exact: true })).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(
          dialog.getByRole('button', { name: 'Hủy', exact: true }),
        ).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
        await expect(create).toBeFocused();
      }
      await page
        .getByRole('button', { name: 'Đăng xuất', exact: true })
        .click();
      await expect(
        page.getByRole('heading', { name: 'Đăng nhập nhân viên' }),
      ).toBeVisible();
    }
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
