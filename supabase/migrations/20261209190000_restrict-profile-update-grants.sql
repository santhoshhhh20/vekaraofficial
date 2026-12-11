-- A-02: no broad table UPDATE grant or verification/role-column update grant.
-- Current server repositories use service_role; direct customer updates remain
-- constrained by both these column grants and existing ownership policies.
revoke update on public.profiles from authenticated;
revoke update (id, role, email, phone, phone_verified, email_verified, email_verified_at,
  created_at, updated_at) on public.profiles from authenticated;
grant update (full_name, whatsapp_opt_in, whatsapp_consent_at, email_updates_opt_in)
  on public.profiles to authenticated;
