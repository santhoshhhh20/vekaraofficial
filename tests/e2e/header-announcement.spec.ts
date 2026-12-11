import { expect, test } from "@playwright/test";

test.describe("Homepage Banner Top Details Bar Scroll Behavior", () => {
  test("shows only in the home banner, disappears below it, and returns only when scrolling back into the banner", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    const strip = page.getByTestId("store-announcement");
    const hero = page.locator(".hero-slideshow, .hero-empty").first();
    await expect(hero).toBeVisible({ timeout: 15_000 });
    await expect(strip).toBeVisible();
    await expect(strip).not.toHaveClass(/is-hidden/);

    const heroBox = await hero.boundingBox();
    expect(heroBox).not.toBeNull();
    const heroBottom = heroBox ? heroBox.y + heroBox.height : 900;

    // 1. Scroll down past the homepage banner -> strip disappears
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), heroBottom + 400);
    await expect(strip).toHaveClass(/is-hidden/, { timeout: 5_000 });
    await expect(strip).toBeHidden();

    // 2. Scroll slightly up while still well below the hero banner -> strip stays hidden
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), heroBottom + 120);
    await page.waitForTimeout(150);
    await expect(strip).toHaveClass(/is-hidden/);
    await expect(strip).toBeHidden();

    // 3. Scroll up back into the homepage banner -> strip reappears
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(strip).not.toHaveClass(/is-hidden/, { timeout: 5_000 });
    await expect(strip).toBeVisible();

    // 4. Inner pages (no homepage banner) never show the top announcement strip
    await page.goto("/shop");
    await expect(page.getByTestId("store-announcement")).toHaveClass(/is-hidden/);
    await expect(page.getByTestId("store-announcement")).toBeHidden();
  });
});
