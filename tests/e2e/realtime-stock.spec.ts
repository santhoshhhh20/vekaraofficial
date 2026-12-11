import { test, expect } from "@playwright/test";

const storageState = process.env.VEKARA_E2E_STORAGE_STATE;
const productSlug = process.env.VEKARA_E2E_PRODUCT_SLUG;
const sku = process.env.VEKARA_E2E_VARIANT_SKU;
test.describe("admin to storefront Realtime", () => {
  test.skip(!storageState || !productSlug || !sku, "Set VEKARA_E2E_STORAGE_STATE, VEKARA_E2E_PRODUCT_SLUG, and VEKARA_E2E_VARIANT_SKU for the Supabase test project.");
  test("stock updates in admin appear on an already-open product page", async ({ browser }) => {

  const context = await browser.newContext({ storageState: storageState! });
  const productPage = await context.newPage();
  const adminPage = await context.newPage();
  try {
    await productPage.goto(`/products/${productSlug}`);
    const stockRow = productPage.getByTestId(`availability-${sku}`);
    await expect(stockRow).toBeVisible();

    await adminPage.goto("/admin");
    const input = adminPage.getByTestId(`stock-input-${sku}`);
    await expect(input).toBeVisible();
    const oldStock = await input.inputValue();
    await input.fill("2");
    await adminPage.getByTestId(`save-stock-${sku}`).click();
    await expect(adminPage.getByRole("status")).toContainText(`Stock updated for ${sku}`);
    await expect(stockRow).toContainText("Only 2 left", { timeout: 15_000 });
    await input.fill(oldStock);
    await adminPage.getByTestId(`save-stock-${sku}`).click();
  } finally {
    await context.close();
  }
  });
});
