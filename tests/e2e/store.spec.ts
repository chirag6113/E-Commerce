import { expect, test, type Page } from "@playwright/test";

async function addBottles(page: Page, flavour: string, count: number) {
  const card = page.locator("article").filter({ has: page.getByRole("heading", { name: flavour, exact: true }) });
  await card.getByRole("button", { name: "Add" }).click();
  for (let i = 1; i < count; i++) await card.getByRole("button", { name: `One more ${flavour}` }).click();
}

async function fillDetails(page: Page, pincode: string) {
  await page.getByLabel("Full name").fill("Meera Joshi");
  await page.getByLabel("Mobile number").fill("9898012345");
  await page.getByLabel("House / flat, building and street").fill("22, Harinagar Society, Gotri Road");
  await page.getByLabel("Pincode").fill(pincode);
}

test("a customer buys with cash on delivery and tracks the order", async ({ page }) => {
  await page.goto("/");
  await addBottles(page, "Mango", 2);
  await addBottles(page, "Orange", 1);
  await page.getByRole("button", { name: /View cart/ }).click();
  await expect(page.getByRole("dialog")).toContainText("₹367");
  await page.getByRole("link", { name: "Checkout" }).click();

  await fillDetails(page, "390021");
  await expect(page.getByText("We deliver here.")).toBeVisible();
  await page.getByLabel(/Cash on delivery/).check();
  await expect(page.getByRole("button", { name: "Place order · ₹407" })).toBeVisible();
  await page.getByRole("button", { name: /Place order/ }).click();

  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
  const orderNumber = (await page.getByText(/^Order RSY-/).textContent())!.replace("Order ", "").trim();
  await expect(page.locator("main").getByText("Cash on delivery", { exact: true })).toBeVisible();

  await page.goto("/track");
  await page.getByLabel("Order number").fill(orderNumber.toLowerCase());
  await page.getByLabel(/Mobile number/).fill("98980 12345");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
  await expect(page.getByText(orderNumber)).toBeVisible();
});

test("checkout is blocked below the ₹299 minimum", async ({ page }) => {
  await page.goto("/");
  await addBottles(page, "Coconut Water", 1);
  await page.goto("/checkout");
  await expect(page.getByRole("button", { name: "Minimum order ₹299" })).toBeDisabled();
  await expect(page.locator("main").getByText(/Add ₹210 more to place your order/)).toBeVisible();
});

test("an address outside Vadodara cannot order", async ({ page }) => {
  await page.goto("/");
  await addBottles(page, "Pomegranate", 2);
  await page.goto("/checkout");
  await fillDetails(page, "380001");
  await expect(page.getByText("We don't deliver here yet.")).toBeVisible();
  await page.getByLabel(/Cash on delivery/).check();
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("We don't deliver to this pincode yet");
});

test("a wrong phone number does not reveal an order", async ({ page }) => {
  await page.goto("/track");
  await page.getByLabel("Order number").fill("RSY-AAAAAA");
  await page.getByLabel(/Mobile number/).fill("9000000000");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("No order matches");
});
