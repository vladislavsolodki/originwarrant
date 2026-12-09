import type { Result } from "./verify.js";

function xml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function junitOutcome(result: Result): string {
  const message = xml(result.reason);
  switch (result.verdict) {
    case "PASS":
      return "";
    case "FAIL":
      return `<failure message="${message}"/>`;
    default:
      return `<error message="${message}"/>`;
  }
}

export function toJunit(results: readonly Result[]): string {
  const failures = results.filter((result) => result.verdict === "FAIL").length;
  const errors = results.filter((result) => !["PASS", "FAIL"].includes(result.verdict)).length;
  const cases = results.map(
    (result) =>
      `<testcase classname="${xml(result.contractId ?? "invalid")}" name="${xml(result.scenarioId ?? "invalid")}">${junitOutcome(result)}</testcase>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="OriginWarrant" tests="${results.length}" failures="${failures}" errors="${errors}">\n${cases.join("\n")}\n</testsuite>\n`;
}

export function toSarif(results: readonly Result[]) {
  return {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: { driver: { name: "OriginWarrant" } },
        results: results
          .filter((result) => result.verdict === "FAIL")
          .map(({ contractId, reason, scenarioId }) => ({
            ruleId: contractId,
            level: "error",
            message: { text: reason },
            properties: { scenarioId },
          })),
      },
    ],
  };
}
