import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    // Test-only values; dotenv never overrides variables that are already set.
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-only-secret-not-used-anywhere-else-0123456789",
    },
    // Integration tests share one database; run files one at a time.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
