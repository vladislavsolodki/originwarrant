import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const require = createRequire(import.meta.url);
const execute = promisify(execFile);

export function launchElectron(
  entry: string,
  options: { coverage?: boolean; args?: readonly string[]; signal?: AbortSignal } = {},
) {
  const executable = require("electron") as string;
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  if (options.coverage !== false && env.ORIGINWARRANT_COVERAGE)
    env.NODE_V8_COVERAGE = env.ORIGINWARRANT_COVERAGE;
  return execute(executable, [entry, ...(options.args ?? [])], {
    env,
    timeout: 15000,
    maxBuffer: 128 * 1024,
    ...(options.signal && { signal: options.signal }),
  });
}
