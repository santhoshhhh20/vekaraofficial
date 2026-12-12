import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const configured = Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) && (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));

test.describe("storefront responsive presentation", () => {
  test.skip(!configured, "Configure Supabase to render storefront data for browser tests.");

  test("renders without horizontal overflow and captures homepage at key widths", async ({ page }) => {
    test.setTimeout(180_000);
    await mkdir(join(process.cwd(), "docs", "screens"), { recursive: true });
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 812 : 900 });
      await page.goto("/");
      await expect(page.getByRole("main")).toBeVisible();
      await page.locator(".category-tiles").scrollIntoViewIfNeeded();
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
      expect(dimensions.content, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
      for (const reveal of await page.locator(".scroll-reveal").all()) {
        await reveal.scrollIntoViewIfNeeded();
        await expect(reveal).toHaveClass(/is-visible/);
      }
      await expect(page.locator(".category-tiles > .scroll-reveal.is-visible")).toHaveCount(12);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(900);
      await page.screenshot({ path: join(process.cwd(), "docs", "screens", `home-${width}.png`), fullPage: true, animations: "disabled" });
    }
  });

  test("mobile navigation exposes the key customer routes", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer.getByRole("link", { name: "Size Analyser" })).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(drawer.getByRole("link", { name: /my account|login/i })).toBeVisible();
  });
});
