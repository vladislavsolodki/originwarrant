import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";
import { command } from "../src/command.js";
import { demo } from "../src/demo.js";
import { toJunit, toSarif } from "../src/report.js";
import { verifyObservation } from "../src/verify.js";

it("runs the built CLI and supports diagnostics and usage", async () => {
  const invoke = promisify(execFile);
  const env = { ...process.env, NODE_V8_COVERAGE: process.env.ORIGINWARRANT_COVERAGE };
  const { stdout } = await invoke(process.execPath, ["dist/cli.js", "demo", "approved"], { env });
  expect(verifyObservation(JSON.parse(stdout))).toMatchObject({
    verdict: "PASS",
    observedEffects: 1,
  });
  expect((await command(["--help"])).text).toMatch(/^Usage:/u);
  expect((await command(["doctor"])).text).toContain(process.version);
  expect((await command(["demo"])).exitCode).toBe(0);
  expect((await command(["demo", "invalid"])).exitCode).toBe(64);
  expect((await command([])).exitCode).toBe(64);
  expect((await command(["verify", "record.json", "xml"])).exitCode).toBe(64);
  expect((await command(["replay", "record.json", "json"])).exitCode).toBe(64);
});

it("validates and replays bounded evidence with CI-specific exits and outputs", async () => {
  const directory = await mkdtemp(join(tmpdir(), "originwarrant-"));
  const path = join(directory, "evidence.json");
  try {
    expect((await command(["verify", directory])).exitCode).toBe(3);
    expect((await command(["verify", path])).exitCode).toBe(3);
    await writeFile(path, " ".repeat(1024 * 1024 + 1));
    expect((await command(["verify", path])).exitCode).toBe(3);
    await writeFile(path, "{}");
    expect((await command(["validate", path])).exitCode).toBe(3);
    const input = demo("approved");
    await writeFile(path, JSON.stringify(input));
    expect((await command(["validate", path])).exitCode).toBe(0);
    expect((await command(["replay", path])).exitCode).toBe(0);
    await writeFile(path, JSON.stringify({ ...input, observation: { status: "observed" } }));
    expect((await command(["verify", path, "junit"])).text).toContain(
      '<error message="missing-dispatch"/>',
    );
    expect((await command(["verify", path])).exitCode).toBe(2);
    await writeFile(path, JSON.stringify({ ...input, observation: { status: "unsupported" } }));
    expect((await command(["verify", path])).exitCode).toBe(4);
    await writeFile(
      path,
      JSON.stringify({ ...input, scenario: { ...input.scenario, expectation: "unchanged" } }),
    );
    const sarif = await command(["verify", path, "sarif"]);
    expect(sarif.exitCode).toBe(1);
    expect(sarif.text).toContain("forbidden-effect");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it("escapes report identifiers and exports only demonstrated violations in SARIF", () => {
  const input = demo("approved");
  const passed = verifyObservation(input);
  const failed = verifyObservation({
    ...input,
    scenario: { ...input.scenario, expectation: "unchanged" },
  });
  const error = verifyObservation(null);
  const junit = toJunit([passed, error, { ...failed, scenarioId: '<a "&\'">' }]);
  expect(junit).toContain('tests="3" failures="1" errors="1"');
  expect(junit).toContain("&lt;a &quot;&amp;&apos;&quot;&gt;");
  expect(junit).toContain('<failure message="forbidden-effect"/>');
  expect(toSarif([passed, failed, error]).runs[0]?.results).toHaveLength(1);
});
