import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const suites = [
  "tests/browser.test.ts",
  "tests/multi-origin.test.ts",
  "tests/agent-browser.test.ts",
  "tests/electron.test.ts",
];
const timeoutMs = 90000;
const seed = 4205;
const manifestLimit = 2 * 1024 * 1024;
const runtimeArtifact = join(root, "dist/counter.js");
const packageData = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const environment = {
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  playwright: packageData.devDependencies.playwright,
  electron: packageData.devDependencies.electron,
};
const configuration = { seed, timeoutMs, fixtureVersion: packageData.version, sandbox: true };

function comparePaths(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function sourceId() {
  const git = execFileSync(
    "/usr/bin/git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      cwd: root,
      encoding: "utf8",
      timeout: 5000,
    },
  );
  const files = [...new Set(git.split("\0").filter(Boolean))].sort(comparePaths);
  const hash = createHash("sha256");
  for (const file of files) {
    const digest = createHash("sha256")
      .update(readFileSync(join(root, file)))
      .digest("hex");
    hash.update(JSON.stringify([file, digest]));
  }
  return hash.digest("hex");
}

function execute(tests, outputVariable) {
  const folder = mkdtempSync(join(tmpdir(), "originwarrant-runtime-"));
  const start = performance.now();
  try {
    const run = spawnSync(
      process.execPath,
      [
        join(root, "node_modules/vitest/vitest.mjs"),
        "run",
        "--sequence.seed",
        String(seed),
        ...tests,
      ],
      {
        cwd: root,
        env: { ...process.env, [outputVariable]: folder },
        encoding: "utf8",
        timeout: timeoutMs,
        maxBuffer: 1024 * 1024,
      },
    );
    const records = readdirSync(folder)
      .filter((name) => name.endsWith(".json"))
      .sort(comparePaths)
      .map((name) => JSON.parse(readFileSync(join(folder, name), "utf8")));
    const durationMs = performance.now() - start;
    if (run.error || run.status !== 0 || records.length === 0) {
      return {
        status: "ERROR",
        records,
        durationMs,
        diagnostics: String(run.error ?? run.stderr ?? "").slice(-6000),
      };
    }
    return { status: "OK", records, durationMs };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function artifactId() {
  return createHash("sha256").update(readFileSync(runtimeArtifact)).digest("hex");
}

function captureUsing(tests, evidenceVariable) {
  const identity = sourceId();
  execFileSync(join(root, "node_modules/.bin/tsc"), ["-p", "tsconfig.build.json"], {
    cwd: root,
    timeout: 15000,
  });
  const buildId = artifactId();
  const run = execute(tests, evidenceVariable);
  if (identity !== sourceId() || buildId !== artifactId()) {
    throw new Error("Working-tree source or Electron build changed during execution");
  }
  return { version: 1, sourceId: identity, buildId, environment, configuration, ...run };
}

function capture() {
  const run = captureUsing(suites, "ORIGINWARRANT_RUNTIME_OUTPUT");
  if (run.status === "OK") scenarioIds(run.records);
  return run;
}

function boundedRead(fd) {
  const bytes = Buffer.alloc(manifestLimit + 1);
  let length = 0;
  while (length < bytes.length) {
    const read = readSync(fd, bytes, length, bytes.length - length, length);
    if (read === 0) break;
    length += read;
  }
  if (length > manifestLimit) throw new Error("Runtime manifest exceeds the size limit");
  return bytes.toString("utf8", 0, length);
}

function scenarioIds(records) {
  if (!Array.isArray(records) || records.length === 0 || records.length > 256) {
    throw new Error("Expected a bounded nonempty scenario inventory");
  }
  const ids = new Set();
  for (const record of records) {
    if (
      typeof record?.id !== "string" ||
      !/^[a-z0-9][a-z0-9.-]{0,95}$/u.test(record.id) ||
      !["chromium", "electron"].includes(record.runtime) ||
      typeof record.browserVersion !== "string" ||
      !Object.hasOwn(record, "actual")
    ) {
      throw new Error("Invalid runtime scenario record");
    }
    if (ids.has(record.id)) throw new Error("Duplicate runtime scenario ID");
    ids.add(record.id);
  }
  return ids;
}

function openManifest(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const file = fstatSync(fd);
    if (!file.isFile() || file.size > manifestLimit) throw new Error("Unsupported manifest file");
    const data = JSON.parse(boundedRead(fd));
    if (
      data?.version !== 1 ||
      data.status !== "OK" ||
      typeof data.sourceId !== "string" ||
      typeof data.buildId !== "string"
    ) {
      throw new Error("Expected a complete version 1 runtime manifest");
    }
    scenarioIds(data.records);
    return data;
  } finally {
    closeSync(fd);
  }
}

function scenarioResult(record) {
  const result = { ...record };
  delete result.verificationMs;
  return result;
}

function compare(expected, observed) {
  const current = new Map(observed.map((record) => [record.id, record]));
  return expected.map((record) => {
    const actual = current.get(record.id);
    if (!actual) return { id: record.id, status: "MISSING" };
    if (record.runtime !== actual.runtime || record.browserVersion !== actual.browserVersion) {
      return { id: record.id, status: "INCOMPATIBLE" };
    }
    return {
      id: record.id,
      status: isDeepStrictEqual(scenarioResult(record), scenarioResult(actual))
        ? "MATCH"
        : "MISMATCH",
      verdictMatches: record.verdict === actual.verdict,
      observationMatches: isDeepStrictEqual(record.actual, actual.actual),
      verificationMs: actual.verificationMs,
    };
  });
}

function reproduce(reference, id) {
  if (
    reference.sourceId !== sourceId() ||
    !isDeepStrictEqual(reference.environment, environment) ||
    !isDeepStrictEqual(reference.configuration, configuration)
  ) {
    return {
      status: "INCOMPATIBLE",
      reason: "Source, environment, or fixture configuration differs",
    };
  }
  const expected = id ? reference.records.filter((record) => record.id === id) : reference.records;
  if (expected.length === 0) throw new Error("Scenario ID is absent from the capture");
  const run = capture();
  if (run.status !== "OK") return run;
  if (run.sourceId !== reference.sourceId) {
    return { status: "INCOMPATIBLE", reason: "Source changed between preflight and capture" };
  }
  if (run.buildId !== reference.buildId)
    return { status: "INCOMPATIBLE", reason: "Electron fixture build differs" };
  const scenarios = compare(expected, run.records);
  const completeSet = id || isDeepStrictEqual(scenarioIds(expected), scenarioIds(run.records));
  const status =
    completeSet && scenarios.every((entry) => entry.status === "MATCH") ? "OK" : "MISMATCH";
  return {
    status,
    durationMs: run.durationMs,
    sourceId: run.sourceId,
    environment,
    configuration,
    scenarios,
  };
}

function reproducibility(reference) {
  const trials = Array.from({ length: 5 }, () => reproduce(reference));
  const observations = trials.flatMap((trial) => trial.scenarios ?? []);
  const matches = observations.filter(({ status }) => status === "MATCH").length;
  const successful = trials.filter(({ status }) => status === "OK").length;
  return {
    status: successful === trials.length ? "OK" : "MISMATCH",
    trials,
    matches,
    distinct: reference.records.length,
    repetitions: trials.length,
    verdictMatches: observations.filter(({ verdictMatches }) => verdictMatches).length,
    observationMatches: observations.filter(({ observationMatches }) => observationMatches).length,
    suiteDurationMs: durationSummary(trials.map(({ durationMs }) => durationMs)),
    verificationMs: durationSummary(observations.map(({ verificationMs }) => verificationMs)),
    measurement:
      "Verification timings cover the agent and Electron IPC evidence evaluations. Suite time includes browser launch and observation.",
    successful,
    attempts: trials.length * reference.records.length,
  };
}

function durationSummary(samples) {
  const sorted = samples.filter(Number.isFinite).sort((a, b) => a - b);
  const rank = (percentile) => sorted[Math.ceil(sorted.length * percentile) - 1] ?? null;
  return {
    samples: sorted.length,
    minimum: sorted[0] ?? null,
    median: rank(0.5),
    p95: rank(0.95),
    maximum: sorted.at(-1) ?? null,
  };
}

function assessLive(run) {
  const detected = run.records.filter(
    ({ expected, variant }) => expected === "FAIL" && variant.verdict === "FAIL",
  ).length;
  const inconclusive = run.records.filter(
    ({ variant }) => variant.verdict === "INCONCLUSIVE",
  ).length;
  const falsePositives = run.records.filter(
    ({ expected, variant }) => expected !== "FAIL" && variant.verdict === "FAIL",
  ).length;
  const falseNegatives = run.records.filter(
    ({ expected, variant }) => expected === "FAIL" && variant.verdict !== "FAIL",
  ).length;
  const preserved = run.records.filter(
    ({ hardened, restored }) => hardened.verdict === "PASS" && restored.verdict === "PASS",
  ).length;
  const legitimateRegressions = run.records.filter(
    ({ category }) => category === "legitimate-behavior-regression",
  ).length;
  const observerFaults = run.records.filter(({ category }) => category === "observer-fault").length;
  const statuses = run.records.filter(
    ({ category, hardened, variant }) =>
      category === "legitimate-behavior-regression" &&
      hardened.httpStatus === 200 &&
      typeof variant.httpStatus === "number",
  );
  return {
    ...run,
    detected,
    inconclusive,
    falsePositives,
    falseNegatives,
    preserved,
    comparison: {
      legitimateRegressions,
      observerFaults,
      deliberatelyWeakenedControls: 0,
      unsupported: run.records.filter(({ variant }) => variant.verdict === "UNSUPPORTED").length,
      executionErrors: run.records.filter(({ variant }) => variant.verdict === "ERROR").length,
      statusCodeBaseline: {
        comparable: statuses.length,
        detected: statuses.filter(({ variant }) => variant.httpStatus >= 400).length,
      },
    },
  };
}

function main([command, manifest, scenario, ...extra]) {
  if (extra.length > 0) throw new Error("Unexpected positional arguments");
  switch (command) {
    case "capture":
      if (!manifest) return capture();
      break;
    case "reproduce":
      if (manifest) return reproduce(openManifest(manifest), scenario);
      break;
    case "benchmark":
      if (manifest && !scenario) return reproducibility(openManifest(manifest));
      break;
    case "live":
      if (!manifest)
        return assessLive(
          captureUsing(
            ["tests/live-variants.test.ts", "tests/electron-live.test.ts"],
            "ORIGINWARRANT_LIVE_OUTPUT",
          ),
        );
      break;
  }
  throw new Error(
    "Usage: node scripts/runtime.mjs capture | reproduce <manifest> [scenario] | benchmark <manifest> | live",
  );
}

try {
  const result = main(process.argv.slice(2));
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  process.exitCode = result.status === "OK" ? 0 : 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : "Runtime verification failed.");
  process.exitCode = 2;
}
