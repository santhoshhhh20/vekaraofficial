import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";

const screensDir = path.join(process.cwd(), "docs", "screens");

test.describe("Category Banner Showcase", () => {
  test("shows single Supabase category banner with title overlay, removes duplicate heading, centers search bar, and works across all categories", async ({
    page,
  }) => {
    test.setTimeout(120_000);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/category/shirts");

    const consent = page.getByTestId("consent-banner");
    if ((await consent.count()) > 0 && (await consent.isVisible())) {
      await consent.getByRole("button", { name: "Decline" }).click();
    }

    const banner = page.getByTestId("category-banner-slideshow");
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(banner.locator("h1")).toHaveText("Shirts");
    await expect(page.locator("main h1")).toHaveCount(1);

    // Banner height fits compact showcase proportions (~220..335px on 1280px)
    const bannerBox = await banner.boundingBox();
    expect(bannerBox).not.toBeNull();
    if (bannerBox) {
      expect(bannerBox.height).toBeGreaterThanOrEqual(210);
      expect(bannerBox.height).toBeLessThanOrEqual(340);
    }

    // Search bar below banner is horizontally centered inside viewport
    const searchInput = page.getByPlaceholder(/Search shirts, jeans/i);
    const searchForm = searchInput.locator("xpath=ancestor::form[1]");
    const formBox = await searchForm.boundingBox();
    expect(formBox).not.toBeNull();
    if (formBox) {
      const formCenter = formBox.x + formBox.width / 2;
      expect(Math.abs(formCenter - 640)).toBeLessThanOrEqual(24);
    }

    await page.screenshot({ path: path.join(screensDir, "category-shirts-1280.png") });

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(
      axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Confirm single-banner layout works consistently across all key categories
    for (const [url, expectedHeading] of [
      ["/category/cotton-pants", "Cotton Pants"],
      ["/category/t-shirts", "T-Shirts"],
      ["/category/pants", "Pants"],
      ["/shop/all", "All menswear"],
    ] as const) {
      await page.goto(url);
      const sectionBanner = page.getByTestId("category-banner-slideshow");
      await expect(sectionBanner).toBeVisible({ timeout: 15_000 });
      await expect(sectionBanner.locator("h1")).toHaveText(expectedHeading);
      await expect(page.locator("main h1")).toHaveCount(1);
    }

    // Mobile 375px layout & exact compact height + zero overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/category/shirts");
    const mobileBanner = page.getByTestId("category-banner-slideshow");
    await expect(mobileBanner).toBeVisible();
    await expect(mobileBanner.locator("h1")).toHaveText("Shirts");
    const mobileBox = await mobileBanner.boundingBox();
    expect(mobileBox).not.toBeNull();
    if (mobileBox) {
      expect(mobileBox.height).toBeGreaterThanOrEqual(210);
      expect(mobileBox.height).toBeLessThanOrEqual(240);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await page.screenshot({ path: path.join(screensDir, "category-shirts-375.png") });

    // API returns 1 active slide for category queries and separates homepage banners
    const homeRes = await page.request.get("/api/banners");
    const shirtsRes = await page.request.get("/api/banners?category=shirts");
    const homeJson = (await homeRes.json()) as { ok: boolean; data: Array<{ category_slug: string | null }> };
    const shirtsJson = (await shirtsRes.json()) as { ok: boolean; data: Array<{ category_slug: string | null }> };
    expect(homeJson.ok).toBe(true);
    expect(shirtsJson.ok).toBe(true);
    expect(homeJson.data.every((item) => item.category_slug === null)).toBe(true);
    expect(shirtsJson.data).toHaveLength(1);
    expect(shirtsJson.data[0]?.category_slug).toBe("shirts");
  });
});
