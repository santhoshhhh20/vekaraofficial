import "server-only";
import { ApiException } from "@/lib/api";
import {
  getActiveAuthSession,
  revokeCurrentSession,
  type AuthUser,
} from "@/modules/users/services/custom-auth.service";
import {
  loadProfileRoleForServer,
  loadCustomerAccountProfile,
  loadCustomerNotificationPreferences,
  loadCustomerContactProfile,
  saveCustomerNotificationPreferences,
  updateCustomerFullName,
  requireAdminIdentity,
  requireUser,
} from "@/modules/users/repositories/auth.repository";
import {
  deleteUserData,
  exportUserData,
  listAddresses,
  saveAddress,
  deleteAddress,
  listWishlistProductIds,
  addWishlistItem,
  removeWishlistItem,
  mergeWishlistItems,
} from "@/modules/users/repositories";
import { revokeAllUserSessions } from "@/modules/users/repositories/custom-auth.repository";
import type { AddressInput } from "@/lib/validation";
import { exportCustomerCart } from "@/modules/cart/services/cart.service";
import { exportCustomerOrders } from "@/modules/orders/services/orders.service";

export async function getAuthContext(): Promise<{ user: AuthUser | null; sessionIat: number | null }> {
  const active = await getActiveAuthSession();
  return active ? { user: active.user, sessionIat: active.session.iat } : { user: null, sessionIat: null };
}

export async function requireCustomerContext() {
  const context = await getAuthContext();
  return { ...context, user: requireUser(context.user) };
}

export async function requireAdminContext() {
  const context = await getAuthContext();
  const user = await requireAdminIdentity(context.user);
  if (context.sessionIat === null || Math.floor(Date.now() / 1000) - context.sessionIat > 12 * 60 * 60) {
    throw new ApiException("ADMIN_SESSION_EXPIRED", "Administrator sessions expire after 12 hours. Sign in again.", 401);
  }
  return { ...context, user };
}

export async function requireAdminIdentityContext() {
  const context = await getAuthContext();
  const user = await requireAdminIdentity(context.user);
  return { ...context, user };
}

export async function getCurrentRole() {
  const context = await getAuthContext();
  return context.user ? loadProfileRoleForServer(context.user.id) : null;
}

export async function getRoleForAuthenticatedAccount(userId: string) {
  return loadProfileRoleForServer(userId);
}
export async function getCustomerProfile(userId: string) {
  return loadCustomerNotificationPreferences(userId);
}
export async function getCustomerContactProfile(userId: string) {
  return loadCustomerContactProfile(userId);
}
export async function getCustomerAccountProfile(userId: string) {
  return loadCustomerAccountProfile(userId);
}
export async function saveCustomerFullName(userId: string, fullName: string) {
  return updateCustomerFullName(userId, fullName);
}
export async function getWishlistProductIds(userId: string) {
  return listWishlistProductIds(userId);
}
export async function addProductToWishlist(userId: string, productId: string) {
  return addWishlistItem(userId, productId);
}
export async function removeProductFromWishlist(userId: string, productId: string) {
  return removeWishlistItem(userId, productId);
}
export async function mergeCustomerWishlist(userId: string, productIds: string[]) {
  return mergeWishlistItems(userId, productIds);
}
export async function getCustomerAddresses(userId: string) {
  return listAddresses(userId);
}
export async function getCurrentCustomerAddresses() {
  const { user } = await requireCustomerContext();
  return listAddresses(user.id);
}
export async function saveCurrentCustomerAddress(input: AddressInput, id?: string) {
  const { user } = await requireCustomerContext();
  return saveAddress(user.id, input, id);
}
export async function deleteCurrentCustomerAddress(id: string) {
  const { user } = await requireCustomerContext();
  return deleteAddress(user.id, id);
}
export async function saveNotificationPreferences(
  userId: string,
  input: { whatsapp_opt_in: boolean; email_updates_opt_in: boolean },
) {
  return saveCustomerNotificationPreferences(userId, input);
}

export async function exportCurrentUserData() {
  const { user } = await requireCustomerContext();
  const [account, cart, orders] = await Promise.all([
    exportUserData(user.id),
    exportCustomerCart(user.id),
    exportCustomerOrders(user.id),
  ]);
  return { ...account, cart, orders };
}

export async function deleteCurrentUserAccount() {
  const { user, sessionIat } = await requireCustomerContext();
  if (sessionIat === null || Math.floor(Date.now() / 1000) - sessionIat > 15 * 60) {
    throw new ApiException("RECENT_AUTH_REQUIRED", "Sign in again before deleting your account.", 401);
  }
  await revokeCurrentSession();
  await revokeAllUserSessions(user.id);
  await deleteUserData(user.id);
  return { deleted: true };
}
