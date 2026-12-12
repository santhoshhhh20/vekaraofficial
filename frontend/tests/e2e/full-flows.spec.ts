import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Vekara full interactive flows and hidden routes", () => {
  test("white sticky navbar renders, product quick-view modal opens with sizes, stock, cart, reviews and similar styles", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const header = page.locator("header.site-header");
    await expect(header).toHaveClass(/site-header-solid/);

    // Click first visible product card to open Quick-View modal
    const firstCardLink = page.locator(".product-card .product-name").first();
    const expectedName = (await firstCardLink.innerText()).trim();
    await firstCardLink.click();

    const dialog = page.getByRole("dialog", { name: expectedName });
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByText(/Select Size & Live Stock/i)).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Add to cart/i })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Buy now/i })).toBeVisible();
    await expect(dialog.getByRole("heading", { name: /Product Reviews|\/ 5/i })).toBeVisible();
    await expect(dialog.getByRole("heading", { name: /Similar Styles/i })).toBeVisible();

    // Add selected size to cart from Quick-View popup
    await dialog.getByRole("button", { name: /Add to cart/i }).click();
    await expect(dialog.getByRole("status")).toContainText(/added to your bag/i, { timeout: 25_000 });

    // Switch to a Similar Style inside the modal
    const firstSimilar = dialog.locator(".qv-similar-card").first();
    const similarName = (await firstSimilar.locator("strong").innerText()).trim();
    await firstSimilar.click();
    await expect(page.getByRole("dialog", { name: similarName })).toBeVisible({ timeout: 15_000 });

    await page.screenshot({ path: "../docs/screens/quick-view-1440.png" });
    await page.getByRole("button", { name: "Close product popup" }).click();
    await expect(page.getByRole("dialog", { name: similarName })).toBeHidden();
  });

  test("size analyser calculates brand recommendations and opens quick view for matched items", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/size-finder");

    await expect(page.getByRole("heading", { name: "Size Analyser" })).toBeVisible();
    await expect(page.locator("select").first().locator("option")).not.toHaveCount(1, { timeout: 10_000 });
    await page.getByRole("spinbutton", { name: /Chest/i }).fill("102");
    await page.getByRole("spinbutton", { name: /Waist/i }).fill("86");
    await page.getByRole("button", { name: /Find my sizes/i }).click();

    await expect(page.getByRole("heading", { name: "Brand recommendations" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Suggested products in your size" })).toBeVisible();
    await page.screenshot({ path: "../docs/screens/size-finder-1440.png", fullPage: true });
    const qvBtn = page.getByRole("button", { name: "Quick view" }).first();
    if (await qvBtn.isVisible()) {
      await qvBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10_000 });
      await page.getByRole("button", { name: "Close product popup" }).click();
    }
  });

  test("all public, utility, policy, auth and tracking pages load cleanly with accessible UI", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const routes = [
      "/login",
      "/admin/login",
      "/reset-password",
      "/orders",
      "/shop",
      "/category/apparel",
      "/category/dry-fit",
      "/category/footwear",
      "/category/accessories",
      "/search?q=shirt",
      "/wishlist",
      "/contact",
      "/policies/privacy",
      "/policies/terms",
      "/policies/returns",
      "/policies/shipping",
    ];

    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status(), `Unexpected HTTP status on ${route}`).toBeLessThan(400);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(axe.violations, `${route}: ${axe.violations.map((v) => `${v.id}: ${v.help}`).join("; ")}`).toEqual([]);
    }

    await page.goto("/login");
    await page.screenshot({ path: "../docs/screens/login-1440.png", fullPage: true });
    await page.goto("/orders");
    await page.screenshot({ path: "../docs/screens/orders-1440.png", fullPage: true });
  });
});
