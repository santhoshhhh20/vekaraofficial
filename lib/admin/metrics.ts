export type OrderFinancialRow = {
  id: string;
  status: string;
  payment_status: string;
  total_paise: number;
};

export type PaymentLedgerRow = {
  id: string;
  order_id: string;
  amount_paise: number;
  status: string;
  method: string | null;
};

export type RefundLedgerRow = {
  id: string;
  order_id: string;
  amount_paise: number;
  status: string;
};

export type AdminRevenueMetrics = {
  gross_paid_paise: number;
  cod_expected_paise: number;
  refunded_paise: number;
  net_received_paise: number;
  total_orders: number;
  paid_orders_count: number;
  pending_orders_count: number;
  delivered_orders_count: number;
};

/** Computes integer-paise financial totals and fulfillment counts for the admin dashboard. */
export function computeAdminRevenueMetrics(
  orders: OrderFinancialRow[],
  payments: PaymentLedgerRow[],
  refunds: RefundLedgerRow[],
): AdminRevenueMetrics {
  const paidOrderIds = new Set(
    orders
      .filter((order) => order.payment_status === "paid" || order.payment_status === "refunded")
      .map((order) => order.id),
  );

  let grossPaidPaise = 0;
  for (const payment of payments) {
    if (payment.status === "success") {
      grossPaidPaise += payment.amount_paise;
    }
  }
  if (grossPaidPaise === 0) {
    for (const order of orders) {
      if (paidOrderIds.has(order.id)) {
        grossPaidPaise += order.total_paise;
      }
    }
  }

  let codExpectedPaise = 0;
  for (const order of orders) {
    if (
      order.payment_status !== "paid" &&
      order.payment_status !== "refunded" &&
      order.status !== "cancelled" &&
      order.status !== "failed"
    ) {
      codExpectedPaise += order.total_paise;
    }
  }

  let refundedPaise = 0;
  for (const refund of refunds) {
    if (refund.status === "processed" || refund.status === "success") {
      refundedPaise += refund.amount_paise;
    }
  }

  return {
    gross_paid_paise: grossPaidPaise,
    cod_expected_paise: codExpectedPaise,
    refunded_paise: refundedPaise,
    net_received_paise: Math.max(0, grossPaidPaise - refundedPaise),
    total_orders: orders.length,
    paid_orders_count: paidOrderIds.size,
    pending_orders_count: orders.filter(
      (order) =>
        order.status === "pending_payment" ||
        order.status === "paid" ||
        order.status === "confirmed" ||
        order.status === "packed",
    ).length,
    delivered_orders_count: orders.filter((order) => order.status === "delivered").length,
  };
}
