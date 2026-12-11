import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.API_URL || process.env.API_URL || "http://127.0.0.1:3001";
  const port = Number(process.env.PORT || 3000);
  const proxy = { "/api": { target: apiTarget, changeOrigin: true } };
  return {
    plugins: [react()],
    server: { proxy },
    preview: { host: "0.0.0.0", port, allowedHosts: true, proxy },
  };
});
