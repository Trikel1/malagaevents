import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { assertNotProduction } from "./scripts/staging/guard.mjs";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  if (mode === "staging") {
    // .env (producción) se carga siempre; si falta .env.staging.local, Vite caería
    // en silencio sobre producción. Se aborta antes de arrancar.
    const env = loadEnv(mode, process.cwd(), "");
    assertNotProduction({ url: env.VITE_SUPABASE_URL, projectRef: env.STAGING_PROJECT_REF });
  }
  return {
    server: {
      host: "::",
      port: 8080,
      hmr: {
        overlay: false,
      },
    },
    plugins: [
      react(),
      mode === "development" && componentTagger(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null, // registration handled by src/pwa/register.ts
        devOptions: { enabled: false },
        filename: "sw.js",
        manifest: false, // we ship /public/manifest.webmanifest manually
        workbox: {
          // Keep precache tiny (~2 KB) so installs/updates never stall mobile Chrome or Safari.
          globPatterns: ["offline.html", "manifest.webmanifest"],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          // Do NOT set navigateFallback here: Workbox registers NavigationRoute BEFORE
          // runtimeCaching, which hijacked SPA routes (/sports, /events, …) with offline.html
          // even when online. Offline fallback is handled inside NetworkFirst below.
          navigateFallback: null,
          runtimeCaching: [
            // HTML navigations — always network-first with NO short timeout; only show
            // /offline.html when the network genuinely fails and no cached page exists.
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" &&
                !/^\/(admin|auth|~oauth|api)/.test(url.pathname),
              handler: "NetworkFirst",
              options: {
                cacheName: "html-shell",
                expiration: { maxEntries: 15, maxAgeSeconds: 60 * 60 * 24 },
                precacheFallback: { fallbackURL: "/offline.html" },
              },
            },
            // Hashed built assets — cache-first
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && /\/assets\/.*\.(?:js|css|woff2?)$/.test(url.pathname),
              handler: "CacheFirst",
              options: {
                cacheName: "static-assets",
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            // Icons / images from same origin — stale-while-revalidate, short TTL
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && /\.(?:png|jpg|jpeg|svg|webp|avif|ico)$/.test(url.pathname),
              handler: "StaleWhileRevalidate",
              options: {
                cacheName: "img-same-origin",
                expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 7 },
              },
            },
          ],
        },
      }),
    ].filter(Boolean),
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (!id.includes("node_modules")) return;
            if (id.includes("@supabase")) return "supabase-vendor";
            if (id.includes("i18next") || id.includes("react-i18next")) return "i18n-vendor";
            if (id.includes("recharts") || id.includes("d3-")) return "charts-vendor";
            if (id.includes("leaflet")) return "map-vendor";
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
