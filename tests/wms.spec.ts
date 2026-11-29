import { expect, test, type Page } from "@playwright/test";

const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. Supply EVAL_* credentials before running Playwright tests.`
    );
  }
  return value;
}

function getDemoCreds() {
  return {
    admin: {
      username: process.env.EVAL_ADMIN_USERNAME || "demo_admin",
      password: requireEnv("EVAL_ADMIN_PASSWORD"),
    },
    auditor: {
      username: process.env.EVAL_AUDITOR_USERNAME || "demo_auditor",
      password: requireEnv("EVAL_AUDITOR_PASSWORD"),
    },
    technician: {
      username: process.env.EVAL_TECHNICIAN_USERNAME || "demo_technician",
      password: requireEnv("EVAL_TECHNICIAN_PASSWORD"),
    },
  };
}

async function loginViaUi(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("current-username")).toHaveText(username);
}

async function logoutViaUi(page: Page) {
  await page.getByTestId("logout-trigger-button").click();
  await expect(page.getByText("Sign out of GridFlow WMS?")).toBeVisible();
  await page.getByTestId("confirm-logout-button").click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
}

test.describe("Warehouse Management System E2E", () => {
  test("1. Role-based login and RBAC enforcement in UI and API", async ({
    page,
    request,
  }) => {
    const creds = getDemoCreds();

    // Verify SEO metadata, heading landmark, and favicon asset load cleanly
    await page.goto("/login");
    await expect(page).toHaveTitle(/GridFlow WMS/);
    await expect(page.locator("h1")).toHaveText("GridFlow WMS");
    const faviconRes = await request.get("/favicon.svg");
    expect(faviconRes.status()).toBe(200);
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();

    // Password visibility eye toggle switches between masked and plain text
    const passwordInput = page.getByLabel("Password");
    await expect(passwordInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show characters" }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide characters" }).click();
    await expect(passwordInput).toHaveAttribute("type", "password");

    // Invalid credentials show authentication failure toast
    await page.getByLabel("Username").fill(creds.auditor.username);
    await page.getByLabel("Password").fill("WrongPassword123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Authentication failed")).toBeVisible();

    // Auditor: read-only access + dashboard, no Load or User Management
    await loginViaUi(page, creds.auditor.username, creds.auditor.password);
    await expect(page.getByText(`Signed in as ${creds.auditor.username}`)).toBeVisible();
    await expect(page.getByTestId("current-role")).toHaveText("AUDITOR");
    await expect(page.getByRole("link", { name: "Auditor Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "User Management" })).toHaveCount(0);

    await page.getByRole("link", { name: "Warehouse Map" }).click();
    await expect(page.getByTestId("open-load-button")).toHaveCount(0);

    await page.goto("/users");
    await expect(page.getByText("Access Restricted")).toBeVisible();

    // Verify backend also enforces 403 for Auditor on Load
    const auditorLoginRes = await request.post(`${API_BASE_URL}/api/auth/login/`, {
      data: {
        username: creds.auditor.username,
        password: creds.auditor.password,
      },
    });
    expect(auditorLoginRes.ok()).toBeTruthy();
    const { access: auditorToken } = (await auditorLoginRes.json()) as {
      access: string;
    };

    const forbiddenLoad = await request.post(`${API_BASE_URL}/api/warehouse/load/`, {
      headers: { Authorization: `Bearer ${auditorToken}` },
      data: {
        pallet_number: "PLT-RBAC-BLOCK",
        barcode: "111222333",
        item_name: "Blocked Item",
        quantity: 1,
        destination: "B2",
      },
    });
    expect(forbiddenLoad.status()).toBe(403);

    // Canceling logout dialog keeps user signed in; confirming logs out with toast
    await page.getByTestId("logout-trigger-button").click();
    await expect(page.getByText("Sign out of GridFlow WMS?")).toBeVisible();
    await page.getByTestId("cancel-logout-button").click();
    await expect(page.getByTestId("current-username")).toHaveText(
      creds.auditor.username
    );

    // Technician: map + shuttle + load, no auditor dashboard or user admin
    await logoutViaUi(page);
    await expect(page.getByText(`Session ended for ${creds.auditor.username}.`)).toBeVisible();
    await loginViaUi(page, creds.technician.username, creds.technician.password);
    await expect(page.getByTestId("current-role")).toHaveText("TECHNICIAN");
    await expect(page.getByTestId("open-load-button")).toBeVisible();
    await expect(page.getByRole("link", { name: "Auditor Dashboard" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "User Management" })).toHaveCount(0);

    await page.goto("/auditor");
    await expect(page.getByText("Access Restricted")).toBeVisible();

    // Admin: sees all navigation links
    await logoutViaUi(page);
    await loginViaUi(page, creds.admin.username, creds.admin.password);
    await expect(page.getByTestId("current-role")).toHaveText("ADMIN");
    await expect(page.getByRole("link", { name: "Auditor Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "User Management" })).toBeVisible();
  });

  test("2. Technician Load, persistence across reload, and Unload lifecycle", async ({
    page,
  }) => {
    const creds = getDemoCreds();
    await loginViaUi(page, creds.technician.username, creds.technician.password);

    // Pick any currently FREE storage cell
    const freeCell = page.locator('[data-testid^="cell-"][data-state="FREE"]').first();
    const cellTestId = await freeCell.getAttribute("data-testid");
    expect(cellTestId).toBeTruthy();
    const slotCode = cellTestId!.replace("cell-", "");

    await freeCell.click();
    await page.getByTestId("load-selected-slot-btn").click();

    const uniquePallet = `PLT-E2E-${Date.now()}`;
    await page.getByLabel("Pallet Number").fill(uniquePallet);
    await page.getByLabel("Barcode").fill("890999888777");
    await page.getByLabel("Item / Product Name").fill("Precision Bearing Assembly");
    await page.getByLabel("Quantity").fill("14");
    await expect(page.getByLabel("Destination Location")).toHaveValue(slotCode);
    await page.getByRole("button", { name: "Submit Load" }).click();

    await expect(page.getByTestId("operation-banner")).toContainText(uniquePallet);
    await expect(page.getByTestId(cellTestId!)).toHaveAttribute("data-state", "OCCUPIED");
    await expect(page.getByTestId("inspector-pallet-number")).toHaveText(uniquePallet);
    await expect(page.getByTestId("inspector-quantity")).toHaveText("14");

    // Reload browser to prove database persistence
    await page.reload();
    await page.getByTestId(cellTestId!).click();
    await expect(page.getByTestId(cellTestId!)).toHaveAttribute("data-state", "OCCUPIED");
    await expect(page.getByTestId("inspector-pallet-number")).toHaveText(uniquePallet);

    // Unload back to A1 and verify slot returns to FREE
    await page.getByTestId("unload-button").click();
    await expect(page.getByTestId("operation-banner")).toContainText("returned from");
    await expect(page.getByTestId(cellTestId!)).toHaveAttribute("data-state", "FREE");
  });

  test("3. Transfer point A1 and API validation safeguards", async ({
    page,
    request,
  }) => {
    const creds = getDemoCreds();
    await loginViaUi(page, creds.technician.username, creds.technician.password);

    // A1 is clearly marked TRANSFER
    const a1Cell = page.getByTestId("cell-A1");
    await expect(a1Cell).toHaveAttribute("data-state", "TRANSFER");
    await a1Cell.click();
    await expect(page.getByTestId("location-inspector")).toContainText("transfer point");

    // API rejects loading onto A1 or invalid quantity
    const loginRes = await request.post(`${API_BASE_URL}/api/auth/login/`, {
      data: {
        username: creds.technician.username,
        password: creds.technician.password,
      },
    });
    const { access } = (await loginRes.json()) as { access: string };

    const badA1 = await request.post(`${API_BASE_URL}/api/warehouse/load/`, {
      headers: { Authorization: `Bearer ${access}` },
      data: {
        pallet_number: "PLT-A1-ERR",
        barcode: "111",
        item_name: "Test",
        quantity: 5,
        destination: "A1",
      },
    });
    expect(badA1.status()).toBe(400);

    const badQty = await request.post(`${API_BASE_URL}/api/warehouse/load/`, {
      headers: { Authorization: `Bearer ${access}` },
      data: {
        pallet_number: "PLT-QTY-ERR",
        barcode: "111",
        item_name: "Test",
        quantity: 0,
        destination: "B2",
      },
    });
    expect(badQty.status()).toBe(400);
  });

  test("4. Cross-session warehouse map updates within 5 seconds", async ({
    browser,
  }) => {
    const creds = getDemoCreds();
    const techContext = await browser.newContext();
    const auditorContext = await browser.newContext();

    try {
      const techPage = await techContext.newPage();
      const auditorPage = await auditorContext.newPage();

      await loginViaUi(techPage, creds.technician.username, creds.technician.password);
      await loginViaUi(auditorPage, creds.auditor.username, creds.auditor.password);

      await auditorPage.getByRole("link", { name: "Warehouse Map" }).click();
      await expect(auditorPage.getByTestId("cell-A1")).toBeVisible();
      await expect(auditorPage.getByTestId("ws-connection-status")).toContainText(
        "Live · WebSocket"
      );

      const freeCell = techPage
        .locator('[data-testid^="cell-"][data-state="FREE"]')
        .first();
      const cellTestId = await freeCell.getAttribute("data-testid");
      expect(cellTestId).toBeTruthy();

      await freeCell.click();
      await techPage.getByTestId("load-selected-slot-btn").click();
      const syncPallet = `PLT-SYNC-${Date.now()}`;
      await techPage.getByLabel("Pallet Number").fill(syncPallet);
      await techPage.getByLabel("Barcode").fill("777666555444");
      await techPage.getByLabel("Item / Product Name").fill("Cross-Session Sync Item");
      await techPage.getByLabel("Quantity").fill("8");
      await techPage.getByRole("button", { name: "Submit Load" }).click();

      // Auditor map updates automatically within 5 seconds without reload
      await expect(auditorPage.getByTestId(cellTestId!)).toHaveAttribute(
        "data-state",
        "OCCUPIED",
        { timeout: 5000 }
      );

      // Clean up by unloading and confirming sync back to FREE
      await techPage.getByTestId("unload-button").click();
      await expect(auditorPage.getByTestId(cellTestId!)).toHaveAttribute(
        "data-state",
        "FREE",
        { timeout: 5000 }
      );
    } finally {
      await techContext.close();
      await auditorContext.close();
    }
  });

  test("5. Shuttle status, Auditor 7-day chart, and mobile layout", async ({
    page,
  }) => {
    const creds = getDemoCreds();
    await loginViaUi(page, creds.auditor.username, creds.auditor.password);

    // Auditor dashboard assertions
    await page.getByRole("link", { name: "Auditor Dashboard" }).click();
    await expect(page.getByTestId("auditor-occupied-count")).toBeVisible();
    await expect(page.getByTestId("auditor-free-count")).toBeVisible();
    await expect(page.getByTestId("auditor-7day-chart")).toBeVisible();
    await expect(page.locator('[data-testid^="chart-day-"]')).toHaveCount(7);

    // Inventory search & clear + Transfers tab search
    const invSearch = page.getByTestId("inventory-search-input");
    await invSearch.fill("PLT-1001");
    await expect(page.getByTestId("inventory-row")).toHaveCount(1);
    await page.getByRole("button", { name: "Clear inventory search" }).click();
    await expect(page.getByTestId("inventory-row")).toHaveCount(8);

    await page.getByRole("tab", { name: /Recent Transfers/i }).click();
    await expect(page.getByTestId("transfers-search-input")).toBeVisible();
    await page.getByTestId("transfers-search-input").fill("PLT-1001");
    await expect(page.getByTestId("movement-row").first()).toContainText("PLT-1001");

    // Shuttle status assertions
    await page.getByRole("link", { name: "Shuttle Status" }).click();
    await expect(page.getByTestId("shuttle-identifier")).toContainText("SHUTTLE");
    await expect(page.getByTestId("shuttle-status-badge")).toBeVisible();
    await expect(page.getByTestId("shuttle-battery")).toContainText("%");

    // Verify sidebar collapse & expand toggle works cleanly on desktop
    const sidebar = page.locator('aside[aria-label="Sidebar navigation"]');
    await expect(sidebar).toHaveAttribute("data-collapsed", "false");
    await page.getByTestId("sidebar-toggle").click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "true");
    await page.getByTestId("sidebar-toggle").click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "false");

    // Mobile viewport strict responsiveness check (zero page horizontal overflow across screens)
    const assertNoHorizontalOverflow = async () => {
      const dims = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(dims.scrollWidth).toBeLessThanOrEqual(dims.clientWidth);
    };

    await page.setViewportSize({ width: 375, height: 812 });
    await assertNoHorizontalOverflow();

    await page.getByRole("button", { name: "Toggle navigation menu" }).click();
    await page.getByRole("link", { name: "Warehouse Map" }).click();
    await expect(page.locator('[data-testid^="cell-"]')).toHaveCount(25);
    await expect(page.getByTestId("cell-E5")).toBeVisible();
    await assertNoHorizontalOverflow();

    await page.getByRole("button", { name: "Toggle navigation menu" }).click();
    await page.getByRole("link", { name: "Auditor Dashboard" }).click();
    await expect(page.getByTestId("auditor-7day-chart")).toBeVisible();
    await assertNoHorizontalOverflow();
  });

  test("6. Admin user creation, role assignment, password reset, and removal", async ({
    page,
  }) => {
    const creds = getDemoCreds();
    await loginViaUi(page, creds.admin.username, creds.admin.password);
    await page.getByRole("link", { name: "User Management" }).click();

    const tempUser = `e2e_user_${Date.now()}`;
    await page.getByLabel("Username").fill(tempUser);

    // Weak password keeps requirements unticked and submit disabled
    await page.getByLabel("Initial Password").fill("weak");
    await expect(page.getByTestId("pw-rule-length").first()).toHaveAttribute("data-met", "false");
    await expect(page.getByTestId("create-user-submit")).toBeDisabled();

    // Strong password ticks all 5 requirements and enables submit
    await page.getByLabel("Initial Password").fill("InitialPass123!");
    await expect(page.getByTestId("pw-rule-length").first()).toHaveAttribute("data-met", "true");
    await expect(page.getByTestId("pw-rule-special").first()).toHaveAttribute("data-met", "true");
    await expect(page.getByTestId("create-user-submit")).toBeEnabled();

    await page.getByLabel("Role", { exact: true }).selectOption("TECHNICIAN");
    await page.getByTestId("create-user-submit").click();
    await expect(page.getByTestId("users-banner")).toContainText(tempUser);

    const row = page.getByTestId(`user-row-${tempUser}`);
    await expect(row).toBeVisible();

    // Change role to AUDITOR
    await row.getByLabel(`Role for ${tempUser}`).selectOption("AUDITOR");
    await expect(page.getByTestId("users-banner")).toContainText("AUDITOR");

    // Reset password
    await page.getByTestId(`reset-password-${tempUser}`).click();
    await page
      .getByLabel(`Set New Password for ${tempUser}`)
      .fill("ResetPass456!");
    await page.getByTestId("confirm-reset-password").click();
    await expect(page.getByTestId("users-banner")).toContainText("Password reset");

    // Clicking Remove opens confirmation dialog; Cancel keeps user, Confirm removes user
    await page.getByTestId(`delete-user-${tempUser}`).click();
    await expect(page.getByText("Remove user access?")).toBeVisible();
    await page.getByTestId("cancel-delete-user").click();
    await expect(page.getByTestId(`user-row-${tempUser}`)).toBeVisible();

    await page.getByTestId(`delete-user-${tempUser}`).click();
    await page.getByTestId("confirm-delete-user").click();
    await expect(page.getByTestId(`user-row-${tempUser}`)).toHaveCount(0);

    // Verify User Management page fits cleanly on mobile viewport without horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const dims = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dims.scrollWidth).toBeLessThanOrEqual(dims.clientWidth);
  });
});
