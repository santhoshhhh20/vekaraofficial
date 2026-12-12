import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";

export async function exportUserData(userId: string) {
  const client = createServiceSupabaseClient();
  const [profile, addresses, sizeProfile, wishlist, views] = await Promise.all([
    client.from("profiles").select("id,full_name,email,phone,whatsapp_opt_in,whatsapp_consent_at,created_at").eq("id", userId).maybeSingle(),
    client.from("addresses").select("*").eq("user_id", userId),
    client.from("size_profiles").select("*").eq("user_id", userId).maybeSingle(),
    client.from("wishlist_items").select("product_id,created_at").eq("user_id", userId),
    client.from("product_views").select("product_id,viewed_at").eq("user_id", userId),
  ]);
  for (const result of [profile, addresses, sizeProfile, wishlist, views]) if (result.error) throw result.error;
  return { profile: profile.data, addresses: addresses.data, size_profile: sizeProfile.data, wishlist: wishlist.data, product_views: views.data };
}

export async function deleteUserData(userId: string) {
  const client = createServiceSupabaseClient();
  const invoiceStorage = client.storage.from("invoices");
  const { data: files, error: listError } = await invoiceStorage.list(userId, { limit: 1000, offset: 0 });
  if (listError) throw listError;
  if (files.length > 0) {
    const { error: removeError } = await invoiceStorage.remove(files.filter((file) => file.id).map((file) => `${userId}/${file.name}`));
    if (removeError) throw removeError;
  }
  const { error } = await client.rpc("delete_account_personal_data", { p_user_id: userId });
  if (error) throw error;
}
