import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, it, vi } from "vitest";
import { recordRuntime } from "./runtime-record.js";

it("preserves the first runtime observation and fails any duplicate capture", async () => {
  const dir = await mkdtemp(join(tmpdir(), "originwarrant-unique-runtime-"));
  vi.stubEnv("ORIGINWARRANT_RUNTIME_OUTPUT", dir);
  const record = {
    id: "capture-sample",
    runtime: "chromium" as const,
    domain: "test",
    browserVersion: "159.0.0.0",
    contractId: "capture",
    requirement: "Capture one record",
    initial: "Empty directory",
    allowedOperation: "Create one record",
    expected: true,
    actual: true,
    forbidden: "Replace a previous record",
    transition: "Collect",
    observer: "test",
  };
  try {
    await recordRuntime(record);
    await expect(recordRuntime({ ...record, actual: false })).rejects.toMatchObject({
      code: "EEXIST",
    });
  } finally {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  }
});

const execute = promisify(execFile);
const sample = {
  id: "fixture-check",
  runtime: "chromium",
  browserVersion: "159.0.0.0",
  actual: true,
};
const manifest = {
  version: 1,
  status: "OK",
  sourceId: "different-source",
  buildId: "different-build",
  records: [sample],
};

it("rejects duplicated runtime scenario IDs before launching any fixture", async () => {
  const dir = await mkdtemp(join(tmpdir(), "originwarrant-manifest-"));
  const path = join(dir, "duplicate.json");
  try {
    await writeFile(path, JSON.stringify({ ...manifest, records: [sample, sample] }));
    await expect(
      execute(process.execPath, ["scripts/runtime.mjs", "reproduce", path], { timeout: 5000 }),
    ).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining("Duplicate runtime scenario ID"),
    });
    await writeFile(path, JSON.stringify(manifest));
    await expect(
      execute(process.execPath, ["scripts/runtime.mjs", "reproduce", path], { timeout: 5000 }),
    ).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining("INCOMPATIBLE") });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
