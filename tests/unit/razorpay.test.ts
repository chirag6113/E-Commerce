import { describe, expect, it } from "vitest";
import { verifyCheckoutSignature, verifyWebhookSignature } from "@/server/payments/razorpay";

const CHECKOUT_SIG = "2b88f38af3950d61dcbf6e4558fcc5f7bef4569a4b003d61b19be04cebcd3797";
const WEBHOOK_BODY = '{"event":"payment.captured"}';
const WEBHOOK_SIG = "45f76ca1189f4f511e19b6d23c973eb2c26f649d94ffc5d019c689c27ed9a642";

describe("verifyCheckoutSignature", () => {
  it("accepts the signature Razorpay computes over order_id|payment_id", () => {
    expect(verifyCheckoutSignature("order_ABC123", "pay_XYZ789", CHECKOUT_SIG, "test_key_secret_value")).toBe(true);
  });
  it("rejects a signature for a different payment", () => {
    expect(verifyCheckoutSignature("order_ABC123", "pay_OTHER", CHECKOUT_SIG, "test_key_secret_value")).toBe(false);
  });
  it("returns false (not throw) for malformed signatures", () => {
    expect(verifyCheckoutSignature("order_ABC123", "pay_XYZ789", "abc", "test_key_secret_value")).toBe(false);
    expect(verifyCheckoutSignature("order_ABC123", "pay_XYZ789", "", "test_key_secret_value")).toBe(false);
  });
});

describe("verifyWebhookSignature", () => {
  it("accepts a correctly signed raw body", () => {
    expect(verifyWebhookSignature(WEBHOOK_BODY, WEBHOOK_SIG, "test_webhook_secret_value")).toBe(true);
  });
  it("rejects a body changed after signing", () => {
    expect(verifyWebhookSignature('{"event":"payment.failed"}', WEBHOOK_SIG, "test_webhook_secret_value")).toBe(false);
  });
  it("rejects a missing signature header", () => {
    expect(verifyWebhookSignature(WEBHOOK_BODY, null, "test_webhook_secret_value")).toBe(false);
  });
});
