// Shared accessibility assertion — the core of ticket T-9 Setup.
//
// Runs axe-core against the current page and fails if there are any WCAG 2.2 AA
// violations. We scan the whole WCAG 2.0/2.1/2.2 A + AA rule set (the project's
// non-negotiable baseline, see docs/design-guidelines.md). On failure, the error
// message lists each violation in plain language with the exact DOM nodes, so a
// red test tells you precisely what to fix.

import type { Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The WCAG tags that make up "2.2 AA": every A and AA rule from 2.0, 2.1 and 2.2.
const WCAG_22_AA_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];

type AxeViolation = Awaited<
  ReturnType<InstanceType<typeof AxeBuilder>["analyze"]>
>["violations"][number];

function formatViolations(violations: AxeViolation[]): string {
  if (violations.length === 0) return "No accessibility violations.";
  return [
    `${violations.length} accessibility violation(s):`,
    ...violations.map((v) => {
      const nodes = v.nodes
        .map((n) => `       - ${n.target.join(" ")}`)
        .join("\n");
      return `  • [${v.impact ?? "n/a"}] ${v.id}: ${v.help}\n     ${v.helpUrl}\n${nodes}`;
    }),
  ].join("\n");
}

/**
 * Assert the current page has no WCAG 2.2 AA accessibility violations.
 * Attaches the full axe report to the test so failures are debuggable in the HTML report.
 */
export async function expectNoA11yViolations(
  page: Page,
  testInfo?: TestInfo,
): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(WCAG_22_AA_TAGS)
    .analyze();

  if (testInfo) {
    await testInfo.attach("axe-results.json", {
      body: JSON.stringify(results, null, 2),
      contentType: "application/json",
    });
  }

  expect(results.violations, formatViolations(results.violations)).toEqual([]);
}
