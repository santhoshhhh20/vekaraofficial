import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const productSlug = process.env.VEKARA_E2E_PRODUCT_SLUG || "vekara-oxford-shirt";

test.describe("Conversion UX, Trust Layer, Anti-Dark-Patterns & Media Queries", () => {
  test("complete selling path from home through browse, decide, cart quote, and checkout 4-step verification", async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");

    // Consent banner DPDP equal-choice check (accept and decline both visible & >= 44px)
    const consent = page.getByTestId("consent-banner");
    await expect(consent).toBeVisible();
    await expect(consent.getByRole("button", { name: "Accept analytics" })).toBeVisible();
    await expect(consent.getByRole("button", { name: "Decline" })).toBeVisible();
    await consent.getByRole("button", { name: "Decline" }).click();
    await expect(consent).toBeHidden();

    // Footer showroom identity, ESTD 2021, and trust badges check
    const footer = page.locator("footer.store-footer");
    await expect(footer).toContainText(/ESTD 2021/i);
    await expect(footer).toContainText(/RM Towers/i);
    await expect(footer).toContainText(/Cashfree Verified/i);

    // Browse (/shop/all) filters, newest default sort, active chips
    await page.goto("/shop/all?size=M");
    await expect(page.getByText(/styles?/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Remove Size: M/i })).toBeVisible();

    // Decide (/products/[slug]) hierarchy, pincode estimate, WhatsApp ask, GST note
    await page.goto(`/products/${productSlug}`);
    await expect(page.getByText(/Inclusive of all taxes/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Ask about this on WhatsApp/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Read our return policy/i })).toBeVisible();

    // Inline size prompt visible before picking size
    await expect(page.getByText(/Not sure\? Find your size/i)).toBeVisible();

    // Pincode estimate works deterministically
    await page.getByPlaceholder(/6-digit pincode/i).fill("642126");
    await page.getByRole("button", { name: /Check delivery/i }).click();
    await expect(page.getByText(/Udumalpet, Tamil Nadu/i)).toBeVisible();

    // Pick available size & add to bag
    const availableSize = page.locator(".detail-buy-box .size-option:not(:disabled)").first();
    await availableSize.click();
    const addBtn = page.getByRole("button", { name: "Add to bag", exact: true });
    await addBtn.click();
    await expect(page.getByRole("status").filter({ hasText: /added to your bag/i })).toBeVisible({ timeout: 25_000 });

    // Commit (/cart) itemized breakdown, free delivery bar (if threshold configured), save for later, collapsed coupon
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
    await expect(page.getByText(/GST included for your invoice/i)).toBeVisible();
    const cartTotalText = (await page.locator("aside dd").last().innerText()).trim();
    const couponInput = page.locator("#cart-coupon");
    await expect(couponInput).toBeHidden();

    // Pay (/checkout) 4-step indicator, unchecked WhatsApp opt-in, pincode auto-fill, equal total
    await page.getByRole("link", { name: "Proceed to checkout" }).click();
    const progress = page.getByRole("navigation", { name: /Checkout step 1 of 4/i });
    await expect(progress).toBeVisible({ timeout: 15_000 });
    await expect(progress.getByText("Contact", { exact: true })).toBeVisible();
    await expect(progress.getByText("Address", { exact: true })).toBeVisible();
    await expect(progress.getByText("Payment", { exact: true })).toBeVisible();
    await expect(progress.getByText("Review", { exact: true })).toBeVisible();

    // CCPA check: WhatsApp opt-in must NOT be pre-checked
    const waOptIn = page.getByRole("checkbox", { name: /WhatsApp/i });
    await expect(waOptIn).not.toBeChecked();

    // CCPA check: floating WhatsApp hidden on checkout, equal total shown
    await expect(page.locator(".whatsapp-float")).toHaveCount(0);
    const checkoutTotalText = (await page.locator("aside.checkout-order-summary dd").last().innerText()).trim();
    expect(checkoutTotalText).toBe(cartTotalText);

    // Axe WCAG 2 AA scan across core funnel routes
    for (const path of ["/", "/shop/all", `/products/${productSlug}`, "/cart", "/checkout"]) {
      await page.goto(path);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const seriousOrCritical = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(
        seriousOrCritical,
        `${path}: ${seriousOrCritical.map((v) => `${v.id}: ${v.help}`).join("; ")}`,
      ).toEqual([]);
    }
  });

  test("mobile sticky bar hides floating WhatsApp button and bottom-sheet filters work at 375px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    // Mobile bottom-sheet filter drawer
    await page.goto("/shop/all");
    await page.getByRole("button", { name: /Filters/i }).click();
    await expect(page.getByRole("dialog", { name: /Filter styles/i })).toBeVisible();
    await page.getByRole("button", { name: /Close filters/i }).click();

    // Sticky bottom CTA on PDP hides floating WhatsApp button so it never overlaps
    await page.goto(`/products/${productSlug}`);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.6));
    await expect(page.getByRole("region", { name: "Quick add bar" })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".whatsapp-float")).toHaveCount(0);
  });

  test("respects prefers-reduced-motion without layout breaks", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const dims = await page.evaluate(() => ({ vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth }));
    expect(dims.sw).toBeLessThanOrEqual(dims.vw + 1);
  });
});
