import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // dostupno i s telefona na istoj Wi-Fi mreži
    port: 5173,
    strictPort: true, // uvijek isti port (bitno da adresa na telefonu ostane ista)
    allowedHosts: [".ts.net"], // dozvoli Tailscale HTTPS adresu (npr. laptop.ime.ts.net)
    proxy: {
      "/api": "http://localhost:3000", // zahtjevi na /api idu na Express server
    },
  },
  build: { chunkSizeWarningLimit: 2500 },
  test: {
    environment: "node",
  },
});
