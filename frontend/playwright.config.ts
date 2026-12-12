import { defineConfig, devices } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
const hasSupabaseConfig = Boolean(process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) && (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));
export default defineConfig({
  testDir: "./tests/e2e",
  workers: process.env.CI ? 2 : 1,
  use: { baseURL: "http://localhost:3000", ...devices["Desktop Chrome"] },
  ...(hasSupabaseConfig ? { webServer: { command: "pnpm dev", url: "http://localhost:3000", reuseExistingServer: !process.env.CI } } : {}),
});
