export const orderStatuses = ["pending_payment", "paid", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "returned", "refunded", "failed", "return_requested", "processing"] as const;
export type OrderStatus = typeof orderStatuses[number];
const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["paid", "cancelled", "failed"], paid: ["confirmed", "cancelled", "refunded"],
  confirmed: ["packed", "cancelled"], packed: ["shipped", "cancelled"], shipped: ["out_for_delivery", "returned"],
  out_for_delivery: ["delivered", "returned"], delivered: ["return_requested"], return_requested: ["returned", "refunded"],
  returned: ["refunded"], cancelled: ["refunded"], failed: [], refunded: [], processing: ["packed", "cancelled"],
};
export class InvalidOrderTransitionError extends Error {
  constructor(from: OrderStatus, to: OrderStatus) { super(`Order cannot move from ${from} to ${to}.`); this.name = "InvalidOrderTransitionError"; }
}
export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean { return transitions[from].includes(to); }
export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrder(from, to)) throw new InvalidOrderTransitionError(from, to);
  if (to === "cancelled" && ["shipped", "out_for_delivery", "delivered"].includes(from)) throw new InvalidOrderTransitionError(from, to);
}
export function allowedOrderTransitions(from: OrderStatus): readonly OrderStatus[] { return transitions[from]; }
