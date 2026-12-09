import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

export type RuntimeRecord = Readonly<{
  id: string;
  domain: string;
  contractId: string;
  runtime: "chromium" | "electron";
  browserVersion: string;
  requirement: string;
  initial: string;
  allowedOperation: string;
  expected: unknown;
  forbidden: string;
  transition: string;
  observer: string;
  actual: unknown;
}>;

/** Export only scenario metadata and deliberately synthetic observations. */
export async function recordRuntime(record: RuntimeRecord, verificationMs?: number): Promise<void> {
  const directory = process.env.ORIGINWARRANT_RUNTIME_OUTPUT;
  if (directory) {
    const verdict = isDeepStrictEqual(record.actual, record.expected) ? "PASS" : "FAIL";
    await writeFile(
      join(directory, record.id + ".json"),
      JSON.stringify({ ...record, expectedVerdict: "PASS", verdict, verificationMs }, null, 2) +
        "\n",
      { flag: "wx" },
    );
  }
}
