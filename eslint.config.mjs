import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated coverage report (gitignored); not ours to lint.
    "coverage/**",
    // Generated Playwright output (gitignored); not ours to lint.
    "test-results/**",
    "playwright-report/**",
    "blob-report/**",
    "playwright/.cache/**",
  ]),

  // Guards that keep the money/domain module pure and deterministic. The whole
  // architecture (ADR-0011, ADR-0027) and the data boundary in src/data depend on
  // these holding — this lint turns the rules into an enforced gate, not just a
  // convention. Scoped to src/domain only; src/data is deliberately allowed the
  // clock and I/O that these rules forbid here.
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      // Keep the module unit-testable with no framework/runtime deps (ADR-0011).
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react-dom",
                "next",
                "next/*",
                "@supabase/*",
                "@mui/*",
              ],
              message:
                "The domain module must stay pure (ADR-0011): no React/Next/Supabase/MUI imports — keep calculations framework-free and unit-testable.",
            },
          ],
        },
      ],
      // Keep calendar math deterministic and clock-free (ADR-0027). The UTC→local
      // conversion lives at the data boundary (src/data), never in here.
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date']",
          message:
            "No `new Date()` in the domain module (ADR-0027): it must be deterministic. The clock lives at the data boundary (src/data/as-of-date.ts).",
        },
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message:
            "No `Date.now()` in the domain module (ADR-0027): it must be deterministic.",
        },
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='UTC']",
          message:
            "No `Date.UTC()` in the domain module (ADR-0027): it must be deterministic.",
        },
      ],
    },
  },
]);

export default eslintConfig;
