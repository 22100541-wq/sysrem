import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      manifest: {
        name: "한동대학교 공인출석계 개발판",
        short_name: "공인출석계",
        lang: "ko",
        display: "standalone",
        start_url: "/",
        theme_color: "#1F3A5F",
        background_color: "#F5F7FA",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{html,js,mjs,css,png,ttf}"],
        runtimeCaching: [],
      },
    }),
  ],
  server: { host: "0.0.0.0" },
});
