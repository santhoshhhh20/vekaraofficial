import "server-only";
import { createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { AddressInput } from "@/lib/validation";

const db = () => createServiceSupabaseClient();

export async function listAddresses(userId: string) {
  const { data, error } = await db()
    .from("addresses")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function saveAddress(userId: string, input: AddressInput, id?: string) {
  const client = db();
  const query = id
    ? client.from("addresses").update(input).eq("id", id).eq("user_id", userId)
    : client.from("addresses").insert({ ...input, user_id: userId, is_default: false });
  const { data, error } = await query.select("*").single();
  if (error) throw error;
  return data;
}

export async function deleteAddress(userId: string, id: string) {
  const { error } = await db().from("addresses").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
  return { id };
}
