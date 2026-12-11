"use client";

import { mergeUniqueProductIds, parseWishlistIds, toggleProductId } from "./sync";

const STORAGE_KEY = "vekara-wishlist";
const EVENT_NAME = "vekara-wishlist-updated";

let cachedIds: string[] | null = null;
let authenticated = false;
let inFlightHydration: Promise<string[]> | null = null;

function readGuestIds(): string[] {
  if (typeof window === "undefined") return [];
  return parseWishlistIds(window.localStorage.getItem(STORAGE_KEY));
}

function writeGuestIds(ids: readonly string[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
}

function notifyWishlistChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENT_NAME));
  }
}

export function getCachedWishlistIds(): string[] {
  return cachedIds ?? readGuestIds();
}

export async function hydrateWishlistIds(force = false): Promise<string[]> {
  if (typeof window === "undefined") return [];
  if (!force && cachedIds !== null) return cachedIds;
  if (!force && inFlightHydration) return inFlightHydration;

  const task = (async () => {
    const guestIds = readGuestIds();
    try {
      const response = await fetch("/api/account/wishlist", { cache: "no-store" });
      const result = (await response.json()) as {
        ok: boolean;
        data?: { authenticated?: boolean; product_ids?: string[] };
      };
      if (response.ok && result.ok && result.data?.authenticated) {
        authenticated = true;
        const dbIds = Array.isArray(result.data.product_ids) ? result.data.product_ids : [];
        const extraGuest = guestIds.filter((id) => !dbIds.includes(id));
        if (extraGuest.length > 0) {
          const mergedRes = await fetch("/api/account/wishlist", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ product_ids: extraGuest }),
          });
          const mergedBody = (await mergedRes.json()) as {
            ok: boolean;
            data?: { product_ids?: string[] };
          };
          if (mergedRes.ok && mergedBody.ok && Array.isArray(mergedBody.data?.product_ids)) {
            cachedIds = mergedBody.data.product_ids;
            writeGuestIds(cachedIds);
            notifyWishlistChanged();
            return cachedIds;
          }
        }
        cachedIds = mergeUniqueProductIds(dbIds, []);
        writeGuestIds(cachedIds);
        notifyWishlistChanged();
        return cachedIds;
      }
    } catch {
      // Fallback safely to guest storage on transient network error
    }
    authenticated = false;
    cachedIds = guestIds;
    return cachedIds;
  })();

  inFlightHydration = task;
  try {
    return await task;
  } finally {
    inFlightHydration = null;
  }
}

export async function toggleWishlistProduct(productId: string): Promise<boolean> {
  const current = cachedIds ?? readGuestIds();
  const { next, saved } = toggleProductId(current, productId);
  cachedIds = next;
  writeGuestIds(next);
  notifyWishlistChanged();

  if (!authenticated) {
    await hydrateWishlistIds();
  }
  if (authenticated) {
    try {
      const response = await fetch("/api/account/wishlist", {
        method: saved ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product_id: productId }),
      });
      const result = (await response.json()) as { ok: boolean; data?: { product_ids?: string[] } };
      if (response.ok && result.ok && Array.isArray(result.data?.product_ids)) {
        cachedIds = result.data.product_ids;
        writeGuestIds(cachedIds);
        notifyWishlistChanged();
      }
    } catch {
      // Keep optimistic UI state on transient failure
    }
  }
  return saved;
}

export async function mergeWishlistOnLogin() {
  const guestIds = readGuestIds();
  cachedIds = null;
  authenticated = false;
  if (guestIds.length > 0) {
    await fetch("/api/account/wishlist", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ product_ids: guestIds }),
    }).catch(() => {});
  }
  await hydrateWishlistIds(true);
}

export function resetWishlistClientSession() {
  cachedIds = null;
  authenticated = false;
  inFlightHydration = null;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
    notifyWishlistChanged();
  }
}

export { EVENT_NAME as WISHLIST_UPDATED_EVENT };
