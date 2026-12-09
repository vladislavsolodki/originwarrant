import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import istanbulCoverage from "istanbul-lib-coverage";
import istanbulReport from "istanbul-lib-report";
import reports from "istanbul-reports";
import convert from "v8-to-istanbul";

const root = fileURLToPath(new URL("../", import.meta.url));
const { createCoverageMap } = istanbulCoverage;
const { createContext } = istanbulReport;
const out = resolve(root, "coverage");
const dir = await mkdtemp(join(tmpdir(), "originwarrant-coverage-"));
const parse = async (path) => JSON.parse(await readFile(path, "utf8"));
async function sourcePaths(folder, extensions) {
  const directory = resolve(root, folder);
  const files = await readdir(directory, { recursive: true });
  return files
    .filter((name) => extensions.test(name) && !name.endsWith(".d.ts"))
    .map((name) => resolve(directory, name));
}

const lab = new Set(await sourcePaths("lab", /\.[cm]?js$/u));
const sources = new Set([...lab, ...(await sourcePaths("src", /\.ts$/u))]);
const cli = resolve(root, "dist/cli.js");
const cliSource = resolve(root, "src/cli.ts");

function measuredRanges(script, source) {
  if (script.source === undefined || script.source === source) return script.functions;
  const offset = script.source.indexOf(source);
  if (offset < 0 || script.source.includes(source, offset + 1)) {
    throw new Error(`Could not map runtime source for ${script.url}`);
  }
  const translate = (range) => ({
    count: range.count,
    startOffset: Math.max(0, range.startOffset - offset),
    endOffset: Math.min(source.length, range.endOffset - offset),
  });
  return script.functions.flatMap((entry) => {
    const ranges = entry.ranges
      .map(translate)
      .filter((range) => range.startOffset < range.endOffset);
    return ranges.length === 0 ? [] : [{ ...entry, ranges }];
  });
}

async function addRun(map, runtimeReport, seen) {
  for (const script of runtimeReport.result) {
    const path = script.url.startsWith("file:") ? fileURLToPath(script.url) : script.url;
    if (!lab.has(path) && path !== cli) continue;
    const source = await readFile(path, "utf8");
    const reporter = convert(path, 0, { source });
    await reporter.load();
    reporter.applyCoverage(measuredRanges(script, source));
    map.merge(reporter.toIstanbul());
    seen.add(path);
  }
}

function checks(map, seen) {
  const missing = [...lab, cli]
    .filter((path) => !seen.has(path))
    .map((file) => relative(root, file));
  const actual = new Set(map.files());
  const inventory = {
    missing: [...sources].filter((file) => !actual.has(file)).map((file) => relative(root, file)),
    unexpected: [...actual]
      .filter((file) => !sources.has(file))
      .map((file) => relative(root, file)),
  };
  const metrics = map.getCoverageSummary().toJSON();
  const totals = Object.fromEntries(
    ["lines", "statements", "functions", "branches"].map((key) => [key, metrics[key]]),
  );
  const percentages = Object.fromEntries(
    map
      .files()
      .map((file) => [relative(root, file), map.fileCoverageFor(file).toSummary().toJSON().lines]),
  );
  const lowTotals = Object.values(totals).some(
    ({ total, covered }) => total > 0 && covered / total <= 0.9,
  );
  const lowFiles = Object.values(percentages).some(
    ({ total, covered }) => total > 0 && covered / total <= 0.9,
  );
  return {
    missing,
    inventory,
    totals,
    files: percentages,
    passed:
      missing.length === 0 &&
      inventory.missing.length === 0 &&
      inventory.unexpected.length === 0 &&
      !lowTotals &&
      !lowFiles,
  };
}

async function coverage() {
  const run = spawnSync(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      "--coverage",
      "--reporter=default",
      "--reporter=junit",
      "--outputFile.junit=coverage-tests.xml",
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, ORIGINWARRANT_COVERAGE: dir },
    },
  );
  if (run.error) throw run.error;
  if (run.status !== 0) return run.status ?? 1;
  const core = createCoverageMap(await parse(join(out, "coverage-final.json")));
  const runtime = createCoverageMap();
  const seen = new Set();
  for (const file of await readdir(dir)) await addRun(runtime, await parse(join(dir, file)), seen);
  const combined = createCoverageMap();
  for (const file of core.files()) {
    if (file !== cliSource || !runtime.files().includes(file)) {
      combined.addFileCoverage(core.fileCoverageFor(file));
    }
  }
  combined.merge(runtime);
  const context = createContext({ dir: out, coverageMap: combined });
  for (const name of ["json", "lcovonly", "text"]) reports.create(name).execute(context);
  const summary = checks(combined, seen);
  await writeFile(join(out, "quality.json"), JSON.stringify(summary, null, 2) + "\n");
  if (!summary.passed) console.error("Coverage requirements failed. See coverage/quality.json.");
  return summary.passed ? 0 : 1;
}

try {
  process.exitCode = await coverage();
} finally {
  await rm(dir, { recursive: true, force: true });
}
