import { expect, test } from "@playwright/test";
import sharp from "sharp";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Password").fill("e2e-admin-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/orders/);
}

test("the owner ships an order and the customer sees the courier", async ({ page }) => {
  await page.goto("/");

  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: "Guava", exact: true }) });
  await card.getByRole("button", { name: "Add" }).click();
  for (let i = 0; i < 2; i++) await card.getByRole("button", { name: "One more Guava" }).click();
  await page.goto("/checkout");
  await page.getByLabel("Full name").fill("Kiran Desai");
  await page.getByLabel("Mobile number").fill("9712345678");
  await page.getByLabel("House / flat, building and street").fill("5, Vrundavan Flats, Alkapuri");
  await page.getByLabel("Pincode").fill("390007");
  await page.getByLabel(/Cash on delivery/).check();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
  const customerUrl = page.url();
  const orderNumber = (await page.getByText(/^Order RSY-/).textContent())!.replace("Order ", "").trim();

  await signIn(page);
  await page.getByRole("link", { name: new RegExp(orderNumber) }).click();
  await page.getByRole("button", { name: "Mark as packed" }).click();
  await page.getByLabel("Courier").fill("Porter");
  await page.getByLabel(/Tracking or booking ID/).fill("PRT-1001");
  await page.getByLabel(/Tracking link/).fill("https://example.com/track/PRT-1001");
  await page.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(page.getByRole("button", { name: "Mark as delivered" })).toBeVisible();

  await page.goto(customerUrl);
  await expect(page.getByRole("heading", { name: "On its way" })).toBeVisible();
  await expect(page.getByText("Porter · Tracking ID PRT-1001")).toBeVisible();
  await expect(page.getByRole("link", { name: "Follow your delivery" })).toHaveAttribute("href", "https://example.com/track/PRT-1001");
});

test("the owner adds a new flavour with a photo and it goes on sale", async ({ page }, info) => {
  // A realistic phone-photo size (2–5 MB) to catch upload limits.
  const photo = info.outputPath("kokum.png");
  await sharp({ create: { width: 1100, height: 1100, channels: 3, background: "#7a1f4b", noise: { type: "gaussian", mean: 120, sigma: 40 } } }).png().toFile(photo);
  const { size } = await import("node:fs").then((fs) => fs.statSync(photo));
  expect(size).toBeGreaterThan(2 * 1024 * 1024);
  expect(size).toBeLessThan(5 * 1024 * 1024);

  await signIn(page);
  await page.getByRole("link", { name: "Products" }).click();
  await page.getByRole("link", { name: "Add product" }).click();
  await page.getByLabel("Name").fill("Kokum");
  await expect(page.getByLabel("Web address")).toHaveValue("kokum");
  await page.getByLabel("MRP (₹)").fill("99");
  await page.getByLabel(/Selling price/).fill("120");
  await page.getByLabel("Bottles in stock").fill("30");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByText("Selling price cannot be more than MRP")).toBeVisible();
  await expect(page.getByLabel("Bottles in stock")).toHaveValue("30");

  await page.getByLabel(/Selling price/).fill("89");
  await page.locator("#image").setInputFiles(photo);
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page).toHaveURL(/\/admin\/products\?saved=1/);

  await page.goto("/");
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: "Kokum", exact: true }) });
  await expect(card).toContainText("₹89");
  await expect(card.getByRole("img", { name: "Kokum" })).toHaveAttribute("src", /\/api\/images\//);
});

