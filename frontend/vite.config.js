import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const frontendRoot = dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const frontendEnv = loadEnv(mode, frontendRoot, "");
  const backendEnv = loadEnv(mode, resolve(frontendRoot, "../backend"), "");
  const proxyTarget =
    process.env.VITE_API_PROXY_TARGET ||
    frontendEnv.VITE_API_PROXY_TARGET ||
    `http://127.0.0.1:${backendEnv.PORT || "5000"}`;

  return {
    root: frontendRoot,
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port: 5173,
      warmup: {
        clientFiles: ["./src/main.jsx", "./src/App.jsx"],
      },
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
        "/uploads": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
