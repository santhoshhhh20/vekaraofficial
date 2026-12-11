export type OrderEmailMeta = {
  eyebrow: string;
  heading: string;
  intro: string;
  showItemsAndTotals: boolean;
  showRefundNotice: boolean;
  ctaLabel: string;
  paymentStatusLabel: string;
};

export function formatPaymentStatusLabel(rawStatus: unknown, event: string): string {
  const normalized = typeof rawStatus === "string" ? rawStatus.trim().toLowerCase() : "";
  if (normalized === "paid" || normalized === "captured" || normalized === "success") {
    return event === "order_cancelled" ? "Paid (Refund Initiated if Eligible)" : "Online Paid";
  }
  if (normalized === "refunded") return "Refunded";
  if (normalized === "partially_refunded") return "Partially Refunded";
  if (normalized === "failed") return "Payment Failed";
  if (normalized === "pending" || normalized === "pending_payment") return "Payment Pending";
  if (event === "order_cancelled") return "Cancelled";
  return "Online Paid";
}

export function getOrderEmailMeta(event: string, paymentStatus?: unknown): OrderEmailMeta {
  const paymentStatusLabel = formatPaymentStatusLabel(paymentStatus, event);

  switch (event) {
    case "order_placed":
    case "order_confirmed":
      return {
        eyebrow: "Order Confirmed",
        heading: "Thank you, your order is confirmed",
        intro: "Your Vekara showroom order has been confirmed and is now queued for careful inspection and dispatch from Udumalpet.",
        showItemsAndTotals: true,
        showRefundNotice: false,
        ctaLabel: "Track Your Order",
        paymentStatusLabel,
      };
    case "order_shipped":
      return {
        eyebrow: "Order Shipped",
        heading: "Your order is on the way",
        intro: "Your package has been handed over to our courier partner.",
        showItemsAndTotals: true,
        showRefundNotice: false,
        ctaLabel: "Track Shipment",
        paymentStatusLabel,
      };
    case "order_delivered":
      return {
        eyebrow: "Order Delivered",
        heading: "Your order has been delivered",
        intro: "Thank you for shopping at Vekara Menswear. We hope the fit serves you well.",
        showItemsAndTotals: true,
        showRefundNotice: false,
        ctaLabel: "View Order Details",
        paymentStatusLabel,
      };
    case "order_cancelled":
      return {
        eyebrow: "Order Cancelled",
        heading: "Your order has been cancelled",
        intro: "This order has been cancelled as requested. If payment was completed online, any eligible refund will be processed back to your original payment source.",
        showItemsAndTotals: true,
        showRefundNotice: true,
        ctaLabel: "View Order Status",
        paymentStatusLabel,
      };
    case "refund_processed":
      return {
        eyebrow: "Refund Processed",
        heading: "Your refund has been processed",
        intro: "Your refund has been completed back to your original payment source.",
        showItemsAndTotals: true,
        showRefundNotice: true,
        ctaLabel: "View Order Details",
        paymentStatusLabel,
      };
    case "return_update":
      return {
        eyebrow: "Return Update",
        heading: "Update on your return request",
        intro: "Your Vekara return status has been updated.",
        showItemsAndTotals: true,
        showRefundNotice: false,
        ctaLabel: "View Return Status",
        paymentStatusLabel,
      };
    default:
      return {
        eyebrow: "Order Update",
        heading: "Update on your order",
        intro: "Here is the latest update on your Vekara showroom order.",
        showItemsAndTotals: true,
        showRefundNotice: false,
        ctaLabel: "View Order",
        paymentStatusLabel,
      };
  }
}
