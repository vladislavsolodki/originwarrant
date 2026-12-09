import { expect, it } from "vitest";
import { runBoundContract } from "../src/index.js";
import { launchElectron } from "./electron-child.js";
import { recordLive } from "./live-record.js";

type Capture = {
  chrome: string;
  executionId: string;
  scenarioId: string;
  before: number;
  after: number;
  effects: Array<{
    executionId: string;
    scenarioId: string;
    revision: number;
    attemptId: string;
    action: string;
  }>;
  response: string;
};

const id = "native-bridge-handler-withheld";

async function evaluate(mode: "available" | "withheld") {
  const attemptId = "attempt-1";
  let browser = "";
  let applicationResponse = "";
  let probeError: unknown;
  const report = await runBoundContract(
    {
      contract: {
        id,
        requirement: "The approved embedded increment must commit once.",
        resource: "native-counter",
        action: "increment",
        dispatchObserver: "electron-controller",
        effectObserver: "native-journal",
      },
      scenario: { id, attemptId, expectation: "change" },
      timeoutMs: 5000,
    },
    async ({ executionId, scenario }, signal) => {
      let snapshot: Capture;
      try {
        const { stdout } = await launchElectron("tests/electron-live-probe.mjs", {
          coverage: false,
          signal,
          args: [mode, executionId, scenario.id],
        });
        snapshot = JSON.parse(stdout) as Capture;
      } catch (error) {
        probeError = error;
        throw error;
      }
      browser = snapshot.chrome;
      applicationResponse = snapshot.response;
      const identity = { executionId: snapshot.executionId, scenarioId: snapshot.scenarioId };
      return {
        status: "observed",
        cleanup: "complete",
        dispatch: {
          ...identity,
          attemptId,
          resource: "native-counter",
          action: "increment",
          observer: "electron-controller",
        },
        window: {
          ...identity,
          attemptId,
          resource: "native-counter",
          observer: "native-journal",
          before: snapshot.before,
          after: snapshot.after,
          closed: true,
          effects: snapshot.effects,
        },
      };
    },
  );
  if (!browser) {
    throw new Error(
      `Electron live probe (${mode}) did not return a capture: ${report.result.reason}`,
      { cause: probeError },
    );
  }
  return {
    ...report.result,
    httpStatus: null,
    elapsedMs: report.durationMs,
    applicationResponse,
    browser,
  };
}

it(id, async () => {
  const hardened = await evaluate("available");
  const variant = await evaluate("withheld");
  const restored = await evaluate("available");
  await recordLive({
    id,
    runtime: "electron",
    browser: hardened.browser,
    expected: "FAIL",
    hardened,
    variant,
    restored,
  });
  expect(hardened.browser).toMatch(/^\d+\./u);
  expect([variant.browser, restored.browser]).toEqual([hardened.browser, hardened.browser]);
  expect(hardened).toMatchObject({
    verdict: "PASS",
    observedEffects: 1,
    applicationResponse: "accepted",
  });
  expect(variant).toMatchObject({
    verdict: "FAIL",
    observedEffects: 0,
    applicationResponse: "unavailable",
  });
  expect(restored).toMatchObject({
    verdict: "PASS",
    observedEffects: 1,
    applicationResponse: "accepted",
  });
});
