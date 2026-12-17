import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "icons/RimayPet_logo_icono.png",
        "icons/RimayPet_logo_icono-192.png",
        "icons/RimayPet_logo_icono-512.png",
      ],
      manifest: {
        name: "RimayPet — Alertas de mascotas perdidas",
        short_name: "RimayPet",
        description: "Red social para dueños de mascotas de Ayacucho con alerta geolocalizada de mascotas perdidas.",
        lang: "es",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#1b6b3a",
        background_color: "#f6faf7",
        icons: [
          {
            src: "/icons/RimayPet_logo_icono-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "/icons/RimayPet_logo_icono-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/docs/, /^\/health\//],
      },
    }),
  ],
  server: {
    proxy: {
      "/api/v1": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
      "/ws": {
        target: "ws://localhost:8080",
        ws: true,
      },
      "/health": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/pruebas/setup.ts",
  },
});
