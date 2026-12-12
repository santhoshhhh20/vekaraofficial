export type InventoryState = { stockQty: number; reservedQty: number };
export type InventoryChange = InventoryState & { availableQty: number };

function assertInventory(state: InventoryState): void {
  if (!Number.isInteger(state.stockQty) || !Number.isInteger(state.reservedQty) || state.stockQty < 0 || state.reservedQty < 0 || state.reservedQty > state.stockQty) {
    throw new Error("Inventory quantities must be non-negative integers and reservations cannot exceed stock.");
  }
}

export function availableStock(state: InventoryState): number {
  assertInventory(state);
  return state.stockQty - state.reservedQty;
}

export function reserveInventory(state: InventoryState, quantity: number): InventoryChange {
  const availableQty = availableStock(state);
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error("Reservation quantity must be a positive integer.");
  if (quantity > availableQty) throw new Error("Insufficient stock.");
  const reservedQty = state.reservedQty + quantity;
  return { stockQty: state.stockQty, reservedQty, availableQty: state.stockQty - reservedQty };
}

export function commitInventory(state: InventoryState, quantity: number): InventoryChange {
  assertInventory(state);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > state.reservedQty) throw new Error("Cannot commit more than the reserved quantity.");
  const stockQty = state.stockQty - quantity;
  const reservedQty = state.reservedQty - quantity;
  return { stockQty, reservedQty, availableQty: stockQty - reservedQty };
}

export function releaseInventory(state: InventoryState, quantity: number): InventoryChange {
  assertInventory(state);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > state.reservedQty) throw new Error("Cannot release more than the reserved quantity.");
  const reservedQty = state.reservedQty - quantity;
  return { stockQty: state.stockQty, reservedQty, availableQty: state.stockQty - reservedQty };
}
