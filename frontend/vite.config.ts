import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://127.0.0.1:8080"
    },
    fs: {
      // mock 모드에서 ../dataset/events.jsonl 을 그대로 읽는다.
      allow: [".."]
    }
  }
});
