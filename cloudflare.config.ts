import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "vekara-worker",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-11",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      VEKARA_DEPLOYMENT_TARGET: bindings.text("cloudflare-workers"),
      AUTH_SESSION_SECRET: bindings.secret(),
    },
  }),
});
