import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { demo, demoCaseSchema, demoOrder } from "./demo.js";
import { toJunit, toSarif } from "./report.js";
import { evidenceSchema } from "./schema.js";
import { verifyObservation } from "./verify.js";
import type { Result, Verdict } from "./verify.js";

const usage =
  "Usage: originwarrant <demo [case] | validate <file> | verify <file> [json|junit|sarif] | replay <file> | doctor>";
const byteLimit = 1024 * 1024;
const exitCodes: Record<Verdict, number> = {
  PASS: 0,
  FAIL: 1,
  INCONCLUSIVE: 2,
  ERROR: 3,
  UNSUPPORTED: 4,
};

export type Output = { exitCode: number; text: string };

function output(exitCode: number, message: string): Output {
  return { exitCode, text: message + "\n" };
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

async function load(path: string): Promise<unknown> {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    if (!(await file.stat()).isFile()) throw new TypeError("Evidence must be a regular file");
    const stream = file.createReadStream({
      start: 0,
      end: byteLimit,
      signal: AbortSignal.timeout(3000),
      autoClose: false,
    });
    const chunks: Buffer[] = [];
    for await (const chunk of stream as AsyncIterable<Buffer>) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    if (bytes.length > byteLimit) throw new RangeError("Evidence exceeds the input limit");
    return JSON.parse(bytes.toString("utf8")) as unknown;
  } finally {
    await file.close();
  }
}

function render(result: Result, format: string): string {
  switch (format) {
    case "junit":
      return toJunit([result]).trimEnd();
    case "sarif":
      return json(toSarif([result]));
    default:
      return json(result);
  }
}

function runDemo(selected: string | undefined): Output {
  if (selected === undefined) {
    const results = demoOrder(0).map((scenario) => verifyObservation(demo(scenario)));
    const code = results.find((result) => result.verdict !== "PASS")?.verdict ?? "PASS";
    return output(exitCodes[code], json(results));
  }
  const scenario = demoCaseSchema.safeParse(selected);
  if (!scenario.success) return output(64, "Unknown demo scenario.");
  const evidence = demo(scenario.data);
  const result = verifyObservation(evidence);
  return output(exitCodes[result.verdict], json(evidence));
}

async function evaluateFile(command: string, path: string, format: string): Promise<Output> {
  let evidence: unknown;
  try {
    evidence = await load(path);
  } catch {
    return output(3, "Evidence must be a readable JSON file of at most 1 MiB.");
  }
  if (command === "validate") {
    return evidenceSchema.safeParse(evidence).success
      ? output(0, "Evidence schema is valid.")
      : output(3, "Evidence does not match a supported schema version.");
  }
  const result = verifyObservation(evidence);
  return output(exitCodes[result.verdict], render(result, format));
}

export async function command(args: readonly string[]): Promise<Output> {
  const [name, argument, format = "json", ...rest] = args;
  if ((name === "--help" || name === "help") && args.length === 1) return output(0, usage);
  if (name === "doctor" && args.length === 1) {
    return output(
      0,
      json({ node: process.version, platform: process.platform, arch: process.arch }),
    );
  }
  if (name === "demo" && args.length <= 2) return runDemo(argument);
  if (
    argument &&
    ((["validate", "replay"].includes(name ?? "") && args.length === 2) ||
      (name === "verify" && rest.length === 0 && ["json", "junit", "sarif"].includes(format)))
  ) {
    return evaluateFile(name ?? "", argument, format);
  }
  return output(64, usage);
}
