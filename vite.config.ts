import { sqlite } from "./server/sqlite.ts";
import {
  defineConfig,
  loadEnv,
  type PreviewServer,
  type ViteDevServer,
} from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { createApi } from "./server/api.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["GOOGLE_CLIENT_ID", "GAME_DB"]);
  function setup(server: ViteDevServer | PreviewServer) {
    const api = createApi({
      clientId: env.GOOGLE_CLIENT_ID,
      db: sqlite(env.GAME_DB),
    });
    server.middlewares.use("/api", api.app);
    server.httpServer?.once("close", api.close);
  }
  return {
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.data/**",
          "**/*.sqlite*",
        ],
      },
    },
    plugins: [
      react(),
      tailwind(),
      {
        name: "accounts",
        configureServer: setup,
        configurePreviewServer: setup,
      },
    ],
  };
});
