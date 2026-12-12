import { describe, expect, it } from "vitest";
import { computeAdminRevenueMetrics } from "@/lib/admin/metrics";

describe("computeAdminRevenueMetrics", () => {
  it("computes gross paid, COD expected, refunds, and net revenue in integer paise", () => {
    const metrics = computeAdminRevenueMetrics(
      [
        { id: "o1", status: "delivered", payment_status: "paid", total_paise: 249900 },
        { id: "o2", status: "confirmed", payment_status: "pending", total_paise: 179900 },
        { id: "o3", status: "cancelled", payment_status: "refunded", total_paise: 129900 },
      ],
      [
        { id: "p1", order_id: "o1", amount_paise: 249900, status: "success", method: "upi" },
        { id: "p2", order_id: "o3", amount_paise: 129900, status: "success", method: "cc" },
      ],
      [{ id: "r1", order_id: "o3", amount_paise: 129900, status: "processed" }],
    );

    expect(metrics.gross_paid_paise).toBe(379800);
    expect(metrics.refunded_paise).toBe(129900);
    expect(metrics.net_received_paise).toBe(249900);
    expect(metrics.cod_expected_paise).toBe(179900);
    expect(metrics.total_orders).toBe(3);
    expect(metrics.paid_orders_count).toBe(2);
    expect(metrics.pending_orders_count).toBe(1);
    expect(metrics.delivered_orders_count).toBe(1);
  });

  it("handles empty ledgers cleanly", () => {
    const metrics = computeAdminRevenueMetrics([], [], []);
    expect(metrics).toEqual({
      gross_paid_paise: 0,
      cod_expected_paise: 0,
      refunded_paise: 0,
      net_received_paise: 0,
      total_orders: 0,
      paid_orders_count: 0,
      pending_orders_count: 0,
      delivered_orders_count: 0,
    });
  });
});
