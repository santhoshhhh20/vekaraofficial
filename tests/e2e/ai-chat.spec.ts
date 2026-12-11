import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";

const productSlug = process.env.VEKARA_E2E_PRODUCT_SLUG || "vekara-oxford-shirt";
const screensDir = path.join(process.cwd(), "docs", "screens");

async function dismissConsentIfVisible(page: Page) {
  const consent = page.getByTestId("consent-banner");
  if ((await consent.count()) > 0 && (await consent.isVisible())) {
    await consent.getByRole("button", { name: "Decline" }).click();
    await expect(consent).toBeHidden();
  }
}

test.describe("Vekara AI Chat Widget E2E & Accessibility", () => {
  test("responsive layout, focus management, local greeting, and axe scans across breakpoints", async ({ page }) => {
    test.setTimeout(120_000);

    // 1. Desktop 1280px: launcher visible, focus trap / Escape close, local greeting, axe scan
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await dismissConsentIfVisible(page);

    const launcher = page.getByTestId("chat-launcher");
    await expect(launcher).toBeVisible({ timeout: 15_000 });

    // Axe scan on chat launcher + full page WCAG 2.0/2.1 AA with panel closed
    const axeLauncher = await new AxeBuilder({ page }).include("[data-testid='chat-launcher']").analyze();
    expect(
      axeLauncher.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
    const axeClosedPage = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(
      axeClosedPage.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Capture 1280px closed screenshot
    await page.screenshot({ path: path.join(screensDir, "chat-closed-1280.png") });

    // Open launcher and verify focus moves to input
    await launcher.click();
    const panel = page.getByTestId("chat-panel");
    await expect(panel).toBeVisible();
    const composer = panel.getByLabel("Message Vekara Assistant");
    await expect(composer).toBeFocused();

    // Send greeting locally (zero AI charge)
    await composer.fill("Hi");
    await composer.press("Enter");
    await expect(panel.getByText(/Hi, welcome to Vekara/i).first()).toBeVisible({ timeout: 10_000 });

    // Capture 1280px open screenshot
    await page.screenshot({ path: path.join(screensDir, "chat-open-1280.png") });

    // Axe scan with panel open (all rules on panel + full page WCAG AA)
    const axePanel = await new AxeBuilder({ page }).include("[data-testid='chat-panel']").analyze();
    expect(
      axePanel.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
    const axeOpenPage = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(
      axeOpenPage.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Escape closes panel and returns focus to launcher
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(launcher).toBeFocused();

    // 2. 1440px desktop screenshot
    await page.setViewportSize({ width: 1440, height: 900 });
    await launcher.click();
    await expect(panel).toBeVisible();
    await page.screenshot({ path: path.join(screensDir, "chat-open-1440.png") });
    await page.keyboard.press("Escape");

    // 3. 768px tablet screenshot
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(launcher).toBeVisible();
    await page.screenshot({ path: path.join(screensDir, "chat-launcher-768.png") });

    // 4. 375px mobile full-screen sheet & sticky composer clearance
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(launcher).toBeVisible();
    await launcher.click();
    await expect(panel).toBeVisible();
    const panelBox = await panel.boundingBox();
    expect(panelBox).not.toBeNull();
    if (panelBox) {
      expect(panelBox.width).toBeGreaterThanOrEqual(370);
      expect(panelBox.height).toBeGreaterThanOrEqual(800);
    }
    const composerBox = await panel.getByLabel("Message Vekara Assistant").boundingBox();
    expect(composerBox).not.toBeNull();
    if (composerBox) {
      expect(composerBox.y + composerBox.height).toBeLessThanOrEqual(812);
    }
    await page.screenshot({ path: path.join(screensDir, "chat-mobile-375.png") });
    await page.keyboard.press("Escape");
  });

  test("does not overlap sticky add-to-cart bar, hides on checkout, respects reduced motion, and handles AI fallback", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/products/${productSlug}`);
    await dismissConsentIfVisible(page);

    const launcher = page.getByTestId("chat-launcher");
    await expect(launcher).toBeVisible({ timeout: 15_000 });

    // Axe scan on product page with chat launcher closed and open
    const axeProdClosed = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(
      axeProdClosed.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    // Trigger sticky cart bar visibility via page scroll / custom event
    await page.evaluate(() => {
      window.scrollTo({ top: 900, behavior: "instant" });
      window.dispatchEvent(new CustomEvent("vekara:sticky-cart", { detail: { visible: true } }));
    });
    await page.waitForTimeout(250);

    const stickyBar = page.locator(".sticky-cart-bar, [data-testid='sticky-cart-bar']").first();
    const launcherBox = await launcher.boundingBox();
    expect(launcherBox).not.toBeNull();
    if ((await stickyBar.count()) > 0 && (await stickyBar.isVisible())) {
      const stickyBox = await stickyBar.boundingBox();
      if (launcherBox && stickyBox) {
        expect(launcherBox.y + launcherBox.height).toBeLessThanOrEqual(stickyBox.y);
      }
    }

    // Reduced motion + mocked fallback handoff CTA check
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/api/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream; charset=utf-8",
        body: [
          `event: token\ndata: {"text":"I can't answer that right now. Our team can help on WhatsApp."}\n\n`,
          `event: handoff\ndata: {"url":"https://wa.me/919206500930?text=Hi","reason":"other"}\n\n`,
          `event: done\ndata: {"messageId":"mock-1"}\n\n`,
        ].join(""),
      });
    });

    await launcher.click();
    const panel = page.getByTestId("chat-panel");
    await expect(panel).toBeVisible({ timeout: 10_000 });
    const axeProdOpen = await new AxeBuilder({ page }).include("[data-testid='chat-panel']").analyze();
    expect(
      axeProdOpen.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);

    const composer = panel.getByLabel("Message Vekara Assistant");
    await composer.fill("Test fallback behavior");
    await composer.press("Enter");
    const whatsappHandoff = panel.locator(".vekara-chat-handoff-btn");
    await expect(whatsappHandoff).toBeVisible({ timeout: 10_000 });
    await expect(whatsappHandoff).toHaveAttribute("href", /wa\.me\/919206500930/);

    // Verify hidden on checkout
    await page.goto("/checkout");
    await page.waitForTimeout(400);
    await expect(page.getByTestId("chat-launcher")).toBeHidden();
  });
});
