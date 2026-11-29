import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "");
  const resolvedApiBase =
    process.env.VITE_API_BASE_URL ||
    process.env.REACT_APP_API_BASE_URL ||
    process.env.API_BASE_URL ||
    fileEnv.VITE_API_BASE_URL ||
    fileEnv.REACT_APP_API_BASE_URL ||
    fileEnv.API_BASE_URL ||
    "http://127.0.0.1:8000";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    define: {
      __APP_API_BASE_URL__: JSON.stringify(resolvedApiBase.replace(/\/+$/, "")),
    },
    server: {
      allowedHosts: true,
    },
  };
});
