import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Unit tests sit next to the code; e2e/ belongs to Playwright.
    include: ["src/**/*.test.{js,jsx}"],
  },
});
