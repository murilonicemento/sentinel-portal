/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { sentinelMockPlugin } from "./mocks/vitePlugin";

export default defineConfig(({ mode }) => ({
  // `vite --mode mock` (pnpm dev:mock): Keycloak falso e o service worker do MSW. Nunca no build.
  plugins: [react(), tailwindcss(), ...(mode === "mock" ? [sentinelMockPlugin()] : [])],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173, // o client sentinel-portal aceita redirecionamentos só para http://localhost:5173
    strictPort: true,
    proxy: {
      "/gateway": { target: "http://localhost:7000", changeOrigin: true },
    },
  },
  preview: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/gateway": { target: "http://localhost:7000", changeOrigin: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 1500,
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    env: {
      VITE_OIDC_AUTHORITY: "http://localhost:8081/realms/sentinel",
      VITE_OIDC_CLIENT_ID: "sentinel-portal",
      VITE_API_BASE: "/gateway/v1",
      VITE_GRAFANA_URL: "http://localhost:3000",
    },
  },
}));
