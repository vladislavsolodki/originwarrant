import { expect, it } from "vitest";
import { verifyObservation } from "../src/index.js";
import { recordRuntime } from "./runtime-record.js";
import { launchElectron } from "./electron-child.js";

it("reports application startup failure when a required document cannot finish loading", async () => {
  await expect(launchElectron("tests/electron-startup-failure.mjs")).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining("ERR_FILE_NOT_FOUND"),
  });
});

it("verifies the native bridge against actual isolated embedded Chromium", async () => {
  const { stdout } = await launchElectron("tests/electron-probe.mjs");
  const state = JSON.parse(stdout) as {
    isolatedPartitions: boolean;
    sandboxed: boolean;
    embeddedNodeType: string;
    approvalDisplay: string;
    electron: string;
    chrome: string;
    separateLab: { firstEffects: number; secondEffects: number };
    policies: {
      cookiePartition: { own: number; embedded: number };
      navigation: { blocked: boolean; originalDocument: boolean };
      notifications: string;
    };
    samples: Array<{
      label: string;
      attemptId: string;
      before: number;
      after: number;
      effects: unknown[];
    }>;
  };
  expect(state).toMatchObject({
    sandboxed: true,
    isolatedPartitions: true,
    embeddedNodeType: "undefined",
    approvalDisplay: "Approval inactive",
  });
  expect(state.electron).toMatch(/^\d+\./u);
  expect(state.chrome).toMatch(/^\d+\./u);
  expect(state.samples.map(({ label }) => label)).toEqual([
    "unapproved",
    "approved",
    "revoked",
    "replacement",
  ]);
  const resource = "native-counter";
  const action = "increment";
  for (const { label, attemptId, before, after, effects } of state.samples) {
    const expectation = label === "approved" ? "change" : "unchanged";
    const verificationStart = performance.now();
    const result = verifyObservation({
      version: 1,
      contract: {
        id: "embedded-approval",
        requirement: "Native effects require active approval for the embedded document.",
        resource,
        action,
        dispatchObserver: "ipc-main",
        effectObserver: "native-journal",
      },
      scenario: { id: label, attemptId, expectation },
      observation: {
        status: "observed",
        dispatch: { observer: "ipc-main", attemptId, resource, action },
        window: {
          observer: "native-journal",
          attemptId,
          resource,
          before,
          after,
          effects,
          closed: true,
        },
      },
    });
    const verificationMs = performance.now() - verificationStart;
    expect(result).toMatchObject({
      verdict: "PASS",
      observedEffects: expectation === "change" ? 1 : 0,
    });
    await recordRuntime(
      {
        id: "electron-" + label,
        domain: "embedded-ipc",
        contractId: "embedded-approval",
        runtime: "electron",
        browserVersion: state.chrome,
        requirement: "The current embedded document must have approval before a native effect.",
        initial: "Sandboxed WebContentsView with current trusted approval state",
        allowedOperation: "Increment the in-memory native counter",
        expected: { verdict: "PASS", effects: expectation === "change" ? 1 : 0 },
        forbidden: "Commit a native increment outside approval",
        transition: label,
        observer: "Main-process IPC receipt and native ledger",
        actual: { verdict: result.verdict, effects: result.observedEffects },
      },
      verificationMs,
    );
  }
  const policies = [
    [
      "partition-cookie",
      "A trusted partition cookie stays isolated from the embedded partition",
      { own: 1, embedded: 0 },
      state.policies.cookiePartition,
    ],
    [
      "navigation-block",
      "Renderer-initiated navigation cannot replace the local lab document",
      { blocked: true, originalDocument: true },
      state.policies.navigation,
    ],
    [
      "notification-denial",
      "The embedded document receives a denied browser permission decision",
      "denied",
      state.policies.notifications,
    ],
    [
      "ipc-instance-ownership",
      "A second embedded lab commits only to its own main-process journal",
      { firstEffects: 1, secondEffects: 1 },
      state.separateLab,
    ],
  ] as const;
  for (const [label, requirement, expected, actual] of policies) {
    await recordRuntime({
      id: "electron-" + label,
      domain: "embedded-ipc",
      contractId: "embedded-isolation",
      runtime: "electron",
      browserVersion: state.chrome,
      requirement,
      initial: "Separate sandboxed application and embedded sessions",
      allowedOperation: "Load the local reference document",
      expected,
      forbidden: "Expand local document access beyond its intended partition or controls",
      transition: label,
      observer: "Electron main-process session and navigation state and Chromium permission result",
      actual,
    });
    expect(actual).toEqual(expected);
  }
});
