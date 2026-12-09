import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Result } from "../src/index.js";

type Trial = Result & Readonly<{ httpStatus: number | null; elapsedMs: number }>;

export async function recordLive(input: {
  id: string;
  runtime: "chromium" | "electron";
  browser: string;
  expected: "FAIL" | "INCONCLUSIVE";
  hardened: Trial;
  variant: Trial;
  restored: Trial;
}): Promise<void> {
  const directory = process.env.ORIGINWARRANT_LIVE_OUTPUT;
  if (!directory) return;
  const outcomes = {
    PASS: "UNDETECTED",
    FAIL: "DETECTED",
    INCONCLUSIVE: "INCONCLUSIVE",
    ERROR: "EXECUTION_ERROR",
    UNSUPPORTED: "INAPPLICABLE",
  };
  await writeFile(
    join(directory, input.id + ".json"),
    JSON.stringify(
      {
        ...input,
        category: input.expected === "FAIL" ? "legitimate-behavior-regression" : "observer-fault",
        classification: outcomes[input.variant.verdict],
      },
      null,
      2,
    ) + "\n",
    { flag: "wx" },
  );
}
