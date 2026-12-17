import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Static single-page game. `npm run build` emits dist/, which is what
// Netlify publishes (see netlify.toml).
export default defineConfig({
  plugins: [react(), tailwindcss()],
});
