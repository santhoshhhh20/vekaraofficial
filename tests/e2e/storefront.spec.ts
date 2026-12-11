import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const configured = Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) && (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));
const productSlug = process.env.VEKARA_E2E_PRODUCT_SLUG;

test.describe("storefront home experience", () => {
  test.skip(!configured, "Configure Supabase to render storefront data for browser tests.");
  test("hero advances, pauses on hover, responds to swipe, and scrolls away in document flow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Offers" });
    const dots = hero.locator(".hero-dot");
    test.skip((await hero.count()) === 0 || (await dots.count()) < 2, "At least two active offer banners are needed for slideshow interaction coverage.");
    await expect(hero).toBeVisible();
    const first = await hero.locator("h2").innerText();
    await expect.poll(async () => hero.locator("h2").innerText(), { timeout: 8_000 }).not.toBe(first);
    await hero.hover();
    const pausedAt = await hero.locator("h2").innerText();
    await page.waitForTimeout(5_300);
    await expect(hero.locator("h2")).toHaveText(pausedAt);
    const beforeSwipe = await hero.locator("h2").innerText();
    const bounds = await hero.boundingBox();
    if (!bounds) throw new Error("Hero has no visible bounds.");
    await page.mouse.move(bounds.x + bounds.width * 0.8, bounds.y + bounds.height * 0.55);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.55, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => hero.locator("h2").innerText()).not.toBe(beforeSwipe);
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight + 100, behavior: "instant" }));
    await expect.poll(async () => hero.evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  });

  test("keyboard-only navigation opens and uses the mobile drawer", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const openMenu = page.getByRole("button", { name: "Open menu" });
    await openMenu.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Size Analyser" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

});

test.describe("cart and checkout", () => {
  test.skip(!configured || !productSlug, "Configure Supabase and VEKARA_E2E_PRODUCT_SLUG for cart and checkout browser coverage.");
  test("retain selected product and show the review flow", async ({ page }) => {
    await page.goto(`/products/${productSlug}`);
    const availableSize = page.locator(".detail-buy-box .size-option:not(:disabled)").first();
    await expect(availableSize).toBeVisible();
    await availableSize.click();
    const addButton = page.getByRole("button", { name: "Add to bag", exact: true });
    await addButton.click();
    await expect(addButton).toHaveText("Add to bag", { timeout: 20_000 });
    await expect(page.getByRole("status")).toContainText("added to your bag");
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Your bag" })).toBeVisible();
    await page.getByRole("link", { name: "Proceed to checkout" }).click();
    await expect(page.getByRole("heading", { name: "Contact & verification" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Review your order" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send 6-digit code" })).toBeVisible();
  });
});

test.describe("storefront accessibility", () => {
  test.skip(!configured, "Configure Supabase to render storefront pages for accessibility scans.");
  test("axe scans major public storefront pages", async ({ page }) => {
  test.setTimeout(90_000);
  const paths = ["/", "/shop/all", "/cart", "/checkout", "/size-finder", "/login", "/account", "/account/orders", "/account/addresses", "/account/size-profile", "/wishlist", "/policies/privacy", "/contact", ...(productSlug ? [`/products/${productSlug}`] : [])];
  for (const path of paths) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(results.violations, `${path}: ${results.violations.map((item) => `${item.id}: ${item.help}`).join("; ")}`).toEqual([]);
  }
  });
});
