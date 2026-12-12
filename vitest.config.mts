// Vitest configuration for the money/domain unit tests.
//
// Plain-language version: this tells the test runner WHERE the tests live and
// WHAT environment to run them in. The money rules are plain TypeScript (no
// browser, no React), so we use the fast "node" environment. When we build the
// money module in Phase 1, its test-first Vitest suite (ticket T-8) lands here.

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Pure logic tests run in Node — no browser DOM needed (yet).
    environment: "node",
    // Collect any *.test.ts file under src/ (co-located with the code it tests)
    // or under a top-level tests/ folder.
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Coverage is OFF by default (keeps local `npm test` fast). CI runs it via
    // `npm run test:coverage`, which enforces the floor below. The gate is scoped
    // to the pure money/domain module — the DoD requires its money rules to stay
    // under test, so a drop in coverage there fails the build (ADR-0024 Phase-1 gate).
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.ts"],
      exclude: ["src/domain/**/*.test.ts"],
      // A ratcheting floor set just under today's actual numbers, not 100%: the
      // remaining gaps are fail-loud defensive throws that are unreachable through
      // the typed public API, so demanding 100% would only invite contrived tests
      // or ignore-pragmas. This locks coverage in — it can't quietly regress.
      thresholds: {
        statements: 95,
        branches: 88,
        functions: 100,
        lines: 96,
      },
    },
  },
});
