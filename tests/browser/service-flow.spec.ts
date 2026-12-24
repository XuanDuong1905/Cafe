import { test, expect, type Page } from '@playwright/test';
async function login(
  page: Page,
  path: string,
  username: string,
  password: string,
) {
  await page.goto(path);
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

test('PA04 TC-TT-05: staff rejects a pending request with a reason visible after customer reload', async ({ browser, baseURL }) => {
  const customerContext = await browser.newContext({ baseURL });
  const staffContext = await browser.newContext({ baseURL });
  try {
    const customer = await customerContext.newPage();
    const pos = await staffContext.newPage();
    await customer.goto('/menu?qr=QR-B02');
    await customer.getByRole('button', { name: 'Thêm Caffè Latte', exact: true }).click();
    await customer.getByRole('button', { name: 'Gửi yêu cầu' }).click();
    const pending = customer.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' });
    await expect(pending).toBeVisible();

    await login(pos, '/pos', 'server', 'Server@123');
    const request = pos.locator('.pos-queue-row').filter({ hasText: 'B02' });
    await request.getByRole('button', { name: 'Từ chối', exact: true }).click();
    const dialog = pos.getByRole('dialog', { name: 'Từ chối yêu cầu · B02' });
    const confirm = dialog.getByRole('button', { name: 'Xác nhận từ chối' });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Lý do từ chối').fill('Món cần thêm thời gian chuẩn bị');
    await confirm.click();
    await expect(request).toHaveCount(0);
    const reason = customer.getByText('Nhân viên đã từ chối yêu cầu. Lý do: Món cần thêm thời gian chuẩn bị', { exact: true });
    await expect(reason).toBeVisible();
    await expect(pending).toHaveCount(0);
    await customer.reload();
    await expect(reason).toBeVisible();
    await expect(pending).toHaveCount(0);
  } finally {
    await Promise.all([customerContext.close(), staffContext.close()]);
  }
});

test('real UI: customer request, approval, KDS, full invoice, manager report and QR download', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const contexts = await Promise.all(
    Array.from({ length: 4 }, () => browser.newContext({ baseURL })),
  );
  const [customer, pos, kds, admin] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const errors: string[] = [];
  for (const page of [customer, pos, kds, admin])
    page.on('pageerror', (error) => errors.push(error.message));
  try {
    await customer.goto('/menu?qr=QR-B03');
    await expect(
      customer.getByRole('heading', { name: 'Hôm nay bạn uống gì?' }),
    ).toBeVisible();
    const drink = customer.locator('.menu-card').filter({ hasText: 'Caffè Latte' });
    await drink
      .getByRole('button', { name: 'Thêm Caffè Latte' })
      .click({ clickCount: 2 });
    await customer.getByRole('button', { name: 'Gửi yêu cầu' }).click();
    await expect(
      customer.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
    ).toBeVisible();
    await customer.reload();
    await expect(
      customer.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
    ).toBeVisible();
    await login(pos, '/pos', 'server', 'Server@123');
    await pos.getByRole('button', { name: 'Duyệt yêu cầu' }).click();
    await expect(
      customer.getByRole('heading', { name: 'Đơn hàng của bạn · B03' }),
    ).toBeVisible();
    const orderCode = await pos.locator('.pos-slip-sub .mono-code').innerText();
    await login(kds, '/kds', 'barista', 'Barista@123');
    const card = kds.locator('article').filter({ hasText: 'B03' });
    await contexts[0].setOffline(true);
    await card.getByRole('button', { name: 'Bắt đầu pha' }).click();
    await contexts[0].setOffline(false);
    await expect(
      customer.getByText('Đang pha chế', { exact: true }),
    ).toBeVisible();
    await card.getByRole('button', { name: 'Pha xong' }).click();
    await pos.getByRole('button', { name: 'Xác nhận giao' }).click();
    const checkout = pos.getByRole('button', { name: 'Chốt hóa đơn', exact: true });
    const checkoutApi = /\/api\/orders\/[^/]+\/invoices$/;
    await pos.route(checkoutApi, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      expect((await route.fetch()).status()).toBe(201);
      await route.abort('connectionreset');
    });
    await checkout.click();
    const locked = customer.getByText('Đơn đang chờ thanh toán.', {
      exact: false,
    });
    await expect(locked).toBeVisible();
    await pos.unroute(checkoutApi);
    const confirmPayment = pos.getByRole('button', {
      name: 'Xác nhận đã thu',
      exact: true,
    });
    const cancelInvoice = pos.getByRole('button', {
      name: 'Hủy hóa đơn chờ',
      exact: true,
    });
    await pos.reload();
    for (const width of [360, 768, 1280]) {
      await customer.setViewportSize({ width, height: 844 });
      await pos.setViewportSize({ width, height: 844 });
      await expect(locked).toBeVisible();
      await expect(confirmPayment).toBeEnabled();
      await expect(cancelInvoice).toBeEnabled();
      for (const page of [customer, pos]) {
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    }
    await cancelInvoice.click();
    await pos.getByLabel('Lý do hủy hóa đơn').fill('Khách muốn gọi thêm');
    await pos
      .getByRole('button', { name: 'Xác nhận hủy hóa đơn', exact: true })
      .click();
    await expect(locked).toHaveCount(0);
    await checkout.click();
    await confirmPayment.click();
    await expect(pos.getByText('Chưa có đơn đang phục vụ.')).toBeVisible();
    const receipt = pos.getByRole('region', { name: 'Hóa đơn đã thu' });
    await expect(receipt).toBeVisible();
    await expect(
      receipt
        .getByRole('row')
        .filter({ hasText: 'Caffè Latte' })
        .getByRole('cell')
        .nth(1),
    ).toHaveText('2');
    await expect(
      receipt.getByRole('button', { name: 'In hóa đơn', exact: true }),
    ).toBeEnabled();
    await pos.emulateMedia({ media: 'print' });
    const receiptWidth = await receipt
      .locator('article')
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(Math.abs(receiptWidth - (72 * 96) / 25.4)).toBeLessThan(1);
    await pos.pdf({
      path: 'test-results/receipt-80mm.pdf',
      width: '80mm',
      preferCSSPageSize: true,
      printBackground: true,
    });
    await pos.emulateMedia({ media: 'screen' });
    await expect(
      customer.getByText('Lượt phục vụ đã kết thúc.', { exact: false }),
    ).toBeVisible();
    await login(admin, '/admin', 'manager', 'Manager@123');
    await admin.getByRole('button', { name: 'Tra cứu đơn', exact: true }).click();
    const codeField = admin.getByLabel('Mã đơn', { exact: true });
    await codeField.fill(orderCode);
    await admin.getByRole('combobox', { name: /Trạng thái/ }).selectOption('PAID');
    await admin.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    const orderRows = admin.locator('.admin-table tbody tr');
    await expect(orderRows).toHaveCount(1);
    await expect(orderRows.first()).toContainText(orderCode);
    await expect(orderRows.first()).toContainText('B03');
    await orderRows.first().getByRole('button', { name: 'Xem', exact: true }).click();
    const orderDetails = admin.getByRole('dialog');
    await expect(orderDetails.getByRole('heading', { name: `B03 · ${orderCode}` })).toBeVisible();
    await expect(orderDetails).toContainText('Caffè Latte');
    await expect(orderDetails).toContainText('× 2');
    await expect(orderDetails).toContainText('Tiền mặt');
    await orderDetails.getByRole('button', { name: 'Đóng', exact: true }).click();
    await codeField.fill('ORD-NOT-FOUND');
    await admin.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(admin.getByText('Không có đơn phù hợp trong khoảng lọc đã chọn.')).toBeVisible();
    await expect(orderRows).toHaveCount(0);
    for (const width of [360, 768, 1280]) {
      await admin.setViewportSize({ width, height: 844 });
      await expect(codeField).toBeVisible();
      expect(await admin.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await admin.getByRole('button', { name: 'Doanh thu', exact: true }).click();
    await expect(
      admin.getByText('Doanh thu đã thu', { exact: true }),
    ).toBeVisible();
    await expect(
      admin
        .locator('.stat-card')
        .filter({ hasText: 'Đơn hoàn tất' })
        .locator('b'),
    ).toHaveText('2');
    await admin.getByRole('button', { name: 'Bàn & QR' }).click();
    const download = admin.waitForEvent('download');
    await admin.getByRole('button', { name: 'Tải QR' }).first().click();
    expect((await download).suggestedFilename()).toContain('QR.png');
    await admin.screenshot({
      path: 'test-results/admin-tables.png',
      fullPage: true,
    });
    await customer.setViewportSize({ width: 390, height: 844 });
    await customer.screenshot({
      path: 'test-results/customer-mobile.png',
      fullPage: true,
    });
    expect(
      await customer.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test('route guards and admin create/edit forms', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  try {
    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { name: 'Đăng nhập nhân viên' }),
    ).toBeVisible();
    await login(page, '/pos', 'server', 'Server@123');
    await page.getByRole('button', { name: 'Quản lý', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Không có quyền truy cập' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await login(page, '/pos', 'manager', 'Manager@123');
    await expect(page).toHaveURL(/\/admin$/);
    for (const path of ['/pos', '/kds']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Không có quyền truy cập' })).toBeVisible();
      await page.getByRole('button', { name: 'Mở khu vực của tôi' }).click();
      await expect(page).toHaveURL(/\/admin$/);
    }
    await page.getByRole('button', { name: 'Thêm mới' }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Mã', { exact: true }).fill('UI-TEST');
    await form.getByLabel('Tên', { exact: true }).fill('Món kiểm thử UI');
    await form.getByLabel('Giá bán (VND)').fill('22000');
    await form.getByLabel('Nhóm món').selectOption({ label: 'Matcha' });
    await form.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(
      page.getByRole('cell', { name: 'Món kiểm thử UI UI-TEST' }),
    ).toBeVisible();
    const row = page.getByRole('row').filter({ hasText: 'UI-TEST' });
    await row.getByRole('button', { name: 'Sửa', exact: true }).click();
    await form.getByLabel('Tình trạng bán').selectOption('TAM_HET');
    await form.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(
      row.getByRole('cell', { name: 'Tạm hết', exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: 'test-results/admin-menu.png',
      fullPage: true,
    });
  } finally {
    await context.close();
  }
});

test('F06: protected routes preserve the intended URL and reject untrusted return destinations', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [path, username, password, heading] of [
    ['/pos', 'server', 'Server@123', 'Phục vụ · POS'],
    ['/kds', 'barista', 'Barista@123', 'Pha chế · KDS'],
    ['/admin', 'manager', 'Manager@123', 'Quản lý quán'],
  ]) {
    const target = `${path}?from=route-test#workspace`;
    await page.goto('/menu?qr=QR-B01');
    await page.goto(target);
    await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('next') === target);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Đăng nhập nhân viên' })).toBeVisible();
    await page.getByLabel('Tên đăng nhập', { exact: true }).fill(username);
    await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL((url) => `${url.pathname}${url.search}${url.hash}` === target);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/menu\?qr=QR-B01$/);
    await page.goForward();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('next') === target);
    await expect(page.getByRole('heading', { name: 'Đăng nhập nhân viên' })).toBeVisible();
  }
  await login(page, '/login?next=%2F%2Fexample.invalid%2F', 'server', 'Server@123');
  await expect(page).toHaveURL(/\/pos$/);
  await page.goto('/route-khong-ton-tai');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  await page.getByRole('link', { name: 'Về thực đơn' }).click();
  await expect(page).toHaveURL(/\/menu$/);
});

test('unavailable item reason reaches customer, cancellation unlocks empty-session closure', async ({
  browser,
  baseURL,
}) => {
  const contexts = await Promise.all(
    Array.from({ length: 3 }, () => browser.newContext({ baseURL })),
  );
  const [customer, pos, kds] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  try {
    await customer.goto('/menu?qr=QR-B04');
    await customer.getByRole('button', { name: 'Thêm Caffè Latte' }).click();
    await customer.getByRole('button', { name: 'Gửi yêu cầu' }).click();
    await login(pos, '/pos', 'server', 'Server@123');
    await pos.getByRole('button', { name: 'Duyệt yêu cầu' }).click();
    await login(kds, '/kds', 'barista', 'Barista@123');
    await kds
      .getByRole('button', { name: 'Không thể phục vụ', exact: true })
      .click();
    await kds.getByLabel('Lý do').fill('Hết sữa tươi');
    await kds.getByRole('button', { name: 'Gửi lý do' }).click();
    await expect(
      customer.getByText('Không thể phục vụ — Hết sữa tươi'),
    ).toBeVisible();
    const orderButton = pos.getByRole('button', { name: /^B04 / });
    await orderButton.click();
    const customerNotice = customer.getByText(
      'Món báo hết vẫn nằm trong tổng tiền đến khi bạn xác nhận hủy.',
    );
    const staffNotice = pos.getByText(
      'Chờ khách xác nhận hủy món không thể phục vụ.',
      { exact: true },
    );
    for (const width of [360, 768, 1280]) {
      await customer.setViewportSize({ width, height: 844 });
      await pos.setViewportSize({ width, height: 844 });
      await expect(customerNotice).toBeVisible();
      await expect(staffNotice).toBeVisible();
      for (const page of [customer, pos]) {
        const documentWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        expect(documentWidth).toBeLessThanOrEqual(width);
      }
    }
    await expect(
      pos.getByRole('button', { name: 'Chốt hóa đơn', exact: true }),
    ).toBeDisabled();
    const closeWithoutPayment = pos.getByRole('button', {
      name: 'Đóng lượt không có món tính tiền',
    });
    await expect(closeWithoutPayment).toBeDisabled();
    await customer
      .getByRole('button', { name: 'Xác nhận hủy để chọn món thay thế' })
      .click();
    await expect(
      customer.getByText('Đã hủy — Hết sữa tươi', { exact: true }),
    ).toBeVisible();
    await expect(closeWithoutPayment).toBeEnabled();
    await closeWithoutPayment.click();
    await expect(orderButton).toHaveCount(0);
    await expect(
      customer.getByText('Lượt phục vụ đã kết thúc.', { exact: false }),
    ).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test('HTTP LAN-like origin can submit and cancel orders without randomUUID', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext();
  // Serve the real application through an ordinary HTTP origin, not localhost's secure-context exception.
  await context.route('http://cafe-http.test/**', async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: `${baseURL}${url.pathname}${url.search}`,
    });
    await route.fulfill({ response });
  });
  const page = await context.newPage();
  try {
    await page.goto('http://cafe-http.test/menu?qr=QR-B06');
    expect(await page.evaluate(() => window.isSecureContext)).toBe(false);
    expect(await page.evaluate(() => typeof crypto.randomUUID)).toBe(
      'undefined',
    );
    await page.getByRole('button', { name: 'Thêm Caffè Latte' }).click();
    const sent = page.waitForRequest(
      (request) =>
        request.method() === 'POST' && request.url().endsWith('/api/orders'),
    );
    await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
    expect((await sent).headers()['idempotency-key']).toMatch(/^[a-f0-9]{32}$/);
    await expect(
      page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Hủy yêu cầu', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Đang chờ nhân viên duyệt' }),
    ).not.toBeVisible();
    await login(page, 'http://cafe-http.test/pos', 'server', 'Server@123');
    await expect(
      page.getByRole('heading', { name: 'Phục vụ · POS' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  } finally {
    await context.close();
  }
});

test('failed credential writes leave no stored passwords and temporary auth-check errors keep the session', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  try {
    await page.goto('/pos');
    await page.getByLabel('Tên đăng nhập').fill('server');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Server@123');
    await page.route('**/api/auth/login', (route) => route.abort('failed'));
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    expect(
      await page.evaluate(() =>
        Object.keys(sessionStorage).some((key) =>
          key.startsWith('cafe:intent:'),
        ),
      ),
    ).toBe(false);
    await page.unroute('**/api/auth/login');
    await page.route('**/api/auth/login', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'INTERNAL_ERROR',
          message: 'Tạm gián đoạn',
        }),
      }),
    );
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Tạm gián đoạn');
    expect(
      await page.evaluate(() =>
        Object.keys(sessionStorage).some((key) =>
          key.startsWith('cafe:intent:'),
        ),
      ),
    ).toBe(false);
    await page.unroute('**/api/auth/login');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Phục vụ · POS' }),
    ).toBeVisible();
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'INTERNAL_ERROR',
          message: 'Tạm gián đoạn',
        }),
      }),
    );
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Phục vụ · POS' }),
    ).toBeVisible();
    await page.unroute('**/api/auth/me');
    await page.route('**/api/auth/me', (route) => route.abort('failed'));
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Phục vụ · POS' }),
    ).toBeVisible();
    await page.unroute('**/api/auth/me');
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'UNAUTHORIZED',
          message: 'Phiên đã hết hạn',
        }),
      }),
    );
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Đăng nhập nhân viên' }),
    ).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === '/login' && url.searchParams.get('next') === '/pos');
    const expired = page.getByText('Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.');
    await expect(expired).toBeVisible();
    await page.reload();
    await expect(expired).toBeVisible();
    expect(
      await page.evaluate(
        () => sessionStorage.getItem('cafe:staff-token') === null,
      ),
    ).toBe(true);
    await page.unroute('**/api/auth/me');
    await page.getByLabel('Tên đăng nhập', { exact: true }).fill('server');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Server@123');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/pos$/);
    await expect(page.getByRole('heading', { name: 'Phục vụ · POS' })).toBeVisible();
    await expect(expired).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('PA04 TC-TT-03/07/08: POS collects a split invoice and then closes the remaining balance', async ({
  browser,
  baseURL,
}) => {
  const contexts = await Promise.all(
    Array.from({ length: 3 }, () => browser.newContext({ baseURL })),
  );
  const [customer, pos, kds] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const errors: string[] = [];
  for (const page of [customer, pos, kds])
    page.on('pageerror', (error) => errors.push(error.message));
  try {
    await customer.goto('/menu?qr=QR-B05');
    await customer
      .getByRole('button', { name: 'Thêm Caffè Americano', exact: true })
      .click({ clickCount: 2 });
    await customer
      .getByRole('button', { name: 'Thêm Iced Matcha Latte', exact: true })
      .click();
    await customer.getByRole('button', { name: 'Gửi yêu cầu' }).click();
    await login(pos, '/pos', 'server', 'Server@123');
    await pos
      .locator('article')
      .filter({ hasText: 'B05' })
      .getByRole('button', { name: 'Duyệt yêu cầu' })
      .click();
    await expect(
      customer.getByRole('heading', { name: 'Đơn hàng của bạn · B05' }),
    ).toBeVisible();
    const tableOrder = pos.getByRole('button', { name: /^B05 / });
    await tableOrder.click();
    await login(kds, '/kds', 'barista', 'Barista@123');
    const coffee = kds
      .locator('article')
      .filter({ hasText: 'B05' })
      .filter({ hasText: 'Caffè Americano' });
    const tea = kds
      .locator('article')
      .filter({ hasText: 'B05' })
      .filter({ hasText: 'Iced Matcha Latte' });
    await coffee.getByRole('button', { name: 'Bắt đầu pha' }).click();
    await tea.getByRole('button', { name: 'Bắt đầu pha' }).click();
    await coffee.getByRole('button', { name: 'Pha xong' }).click();
    await pos.getByRole('button', { name: 'Xác nhận giao' }).click();

    const full = pos.getByRole('button', { name: 'Chốt hóa đơn', exact: true });
    const split = pos.getByText('Tách hóa đơn', { exact: true });
    const quantity = pos.getByRole('spinbutton', {
      name: 'Số lượng thu · Caffè Americano',
    });
    const create = pos.getByRole('button', { name: 'Tạo hóa đơn riêng' });
    const confirm = pos.getByRole('button', {
      name: 'Xác nhận đã thu',
      exact: true,
    });
    await expect(full).toBeDisabled();
    await expect(full).toHaveAccessibleDescription(
      'Chốt toàn bộ sau khi giao đủ món.',
    );
    await pos.bringToFront();
    await split.focus();
    await pos.keyboard.press('Space');
    await expect(quantity).toBeEnabled();
    await pos.keyboard.press('Tab');
    await expect(quantity).toBeFocused();
    await pos.keyboard.press('Shift+Tab');
    await expect(split).toBeFocused();
    await expect(
      pos.getByRole('spinbutton', { name: 'Số lượng thu · Iced Matcha Latte' }),
    ).toHaveCount(0);
    await expect(create).toBeDisabled();
    await quantity.fill('1');
    await expect(
      pos.getByText('Thu riêng 65.000 ₫', { exact: true }),
    ).toBeVisible();
    for (const width of [320, 360, 768, 1024, 1280, 1440]) {
      await pos.setViewportSize({ width, height: 844 });
      await expect(create).toBeEnabled();
      expect(
        await pos.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect((await quantity.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }

    const checkoutApi = /\/api\/orders\/[^/]+\/invoices$/;
    await pos.route(checkoutApi, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      expect((await route.fetch()).status()).toBe(201);
      await route.abort('connectionreset');
    });
    await create.click();
    const locked = customer.getByText('Đơn đang chờ thanh toán.', {
      exact: false,
    });
    await expect(locked).toBeVisible();
    await pos.unroute(checkoutApi);
    await pos.reload();
    await tableOrder.click();
    const pendingLines = pos.getByRole('list', {
      name: 'Món trong hóa đơn chờ',
    });
    await expect(
      pendingLines.getByText('Caffè Americano × 1 · 65.000 ₫'),
    ).toBeVisible();
    await pos
      .getByRole('button', { name: 'Hủy hóa đơn chờ', exact: true })
      .click();
    await pos.getByLabel('Lý do hủy hóa đơn').fill('Chốt lại một ly');
    await pos
      .getByRole('button', { name: 'Xác nhận hủy hóa đơn', exact: true })
      .click();
    await expect(locked).toHaveCount(0);
    await split.click();
    await quantity.fill('1');
    await create.click();
    await expect(
      pendingLines.getByText('Caffè Americano × 1 · 65.000 ₫'),
    ).toBeVisible();
    await confirm.click();
    const receipt = pos.getByRole('region', { name: 'Hóa đơn đã thu' });
    await expect(
      receipt.getByText('Đã thu hóa đơn', { exact: true }),
    ).toBeVisible();
    await expect(
      receipt.getByText('Tổng đã thu 65.000 ₫ · Còn lại 150.000 ₫', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(tableOrder).toBeVisible();
    await expect(
      customer.getByText('Đang pha chế', { exact: true }),
    ).toBeVisible();
    await expect(
      customer.getByText(
        'Tổng: 215.000 ₫ · Đã trả: 65.000 ₫ · Còn lại: 150.000 ₫',
      ),
    ).toBeVisible();

    await receipt.getByRole('button', { name: 'Đóng hóa đơn' }).click();
    await split.click();
    await expect(quantity).toHaveAttribute('max', '1');
    await quantity.fill('2');
    await expect(quantity).toHaveAttribute('aria-invalid', 'true');
    await expect(quantity).toHaveAccessibleDescription(
      'Nhập số nguyên từ 0 đến 1.',
    );
    await expect(create).toBeDisabled();
    await tea.getByRole('button', { name: 'Pha xong' }).click();
    await pos.getByRole('button', { name: 'Xác nhận giao' }).click();
    await full.click();
    await expect(pendingLines.getByRole('listitem')).toHaveCount(2);
    await expect(
      pos.getByText('Hóa đơn chờ thu 150.000 ₫.', { exact: true }),
    ).toBeVisible();
    await pos.getByLabel('Phương thức').selectOption('BANK_TRANSFER');
    await pos.route(checkoutApi, (route) =>
      route.request().method() === 'GET'
        ? route.abort('failed')
        : route.continue(),
    );
    await confirm.click();
    await expect(tableOrder).toHaveCount(0);
    await expect(
      customer.getByText('Lượt phục vụ đã kết thúc.', { exact: false }),
    ).toBeVisible();
    await expect(
      receipt.getByText('Đã thanh toán đủ', { exact: true }),
    ).toBeVisible();
    await pos.unroute(checkoutApi);
    await receipt.getByRole('button', { name: 'Xem lịch sử hóa đơn' }).click();
    await expect(receipt.getByRole('article')).toHaveCount(2);
    await expect(
      receipt.getByText('Đã thu: 65.000 ₫', { exact: true }),
    ).toBeVisible();
    await expect(
      receipt.getByText('Đã thu: 150.000 ₫', { exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
