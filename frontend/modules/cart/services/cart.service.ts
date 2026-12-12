import "server-only";
import { ApiException } from "@/lib/api";
import * as repository from "@/modules/cart/repositories/cart.repository";
export async function getCart(userId: string | null, sessionId: string | null) {
  const id = await repository.findOrCreateCart(userId, sessionId);
  return (await repository.readCart(id))!;
}
export async function exportCustomerCart(userId: string) { return repository.readActiveUserCart(userId); }
export async function changeCartQuantity(userId: string | null, sessionId: string | null, variantId: string, quantity: number) {
  const cartId = await repository.findOrCreateCart(userId, sessionId);
  try { await repository.setCartItem(cartId, variantId, quantity); }
  catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("INSUFFICIENT_STOCK")) throw new ApiException("INSUFFICIENT_STOCK", "Requested quantity is not available.", 409);
    if (message.includes("VARIANT_UNAVAILABLE")) throw new ApiException("VARIANT_UNAVAILABLE", "This item is no longer available.", 409);
    throw error;
  }
  return (await repository.readCart(cartId))!;
}
export async function mergeCartAfterLogin(sessionId: string, userId: string) {
  const cartId = await repository.mergeGuestCart(sessionId, userId);
  return repository.readCart(cartId);
}
