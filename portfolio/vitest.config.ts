import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

// Separate from vite.config.ts on purpose: the unit tests cover plain modules
// and must not boot the TanStack Start / Nitro plugins.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: { include: ["src/**/*.test.ts"], environment: "node", unstubGlobals: true },
});
