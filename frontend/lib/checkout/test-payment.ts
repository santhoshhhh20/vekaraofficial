export type TestModeEnvInput = {
  nodeEnv?: string;
  cashfreeAppId?: string | null;
  cashfreeSecretKey?: string | null;
  cashfreeBaseUrl?: string | null;
  appUrl?: string | null;
};

export const VEKARA_TEST_CHECKOUT_DATA = {
  full_name: "Santhosh Kumar (Test Order)",
  email: "santhoshkumarcc01@gmail.com",
  phone: "+919342035536",
  line1: "No. 42, Palani Road, RM Towers",
  line2: "Opposite Bus Stand",
  landmark: "Near Udumalpet Clock Tower",
  city: "Udumalpet",
  state: "Tamil Nadu",
  pincode: "642126",
} as const;

export function isTestPaymentModeEnabled(input: TestModeEnvInput): boolean {
  // E-01: configuration must never authorize fabricated payment success.
  // Sandbox payments use the normal verified Cashfree flow.
  void input;
  return false;
}

export function buildTestPaymentIds(orderNumber: string) {
  const normalized = orderNumber.replace(/[^A-Za-z0-9-]/g, "");
  return {
    paymentSessionId: `test_session_${normalized}`,
    cfPaymentId: `TESTPAY-${normalized}`,
    eventKey: `test-payment:${normalized}`,
  };
}

const ORDER_EMAIL_SUBJECT_LABELS: Record<string, string> = {
  order_placed: "Order Confirmed",
  order_confirmed: "Order Confirmed",
  order_shipped: "Order Shipped",
  order_out_for_delivery: "Out for Delivery",
  order_delivered: "Order Delivered",
  order_cancelled: "Order Cancelled",
  refund_processed: "Refund Processed",
  return_update: "Return Update",
};

export function buildOrderConfirmationSubject(orderNumber: string, eventType: string): string {
  const base =
    ORDER_EMAIL_SUBJECT_LABELS[eventType] ??
    eventType.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
  return `Vekara — ${base} (${orderNumber})`;
}
