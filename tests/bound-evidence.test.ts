import { expect, it } from "vitest";
import { demo } from "../src/demo.js";
import { runBoundContract, verifyObservation } from "../src/index.js";
import type { BoundVerificationInput, EvidenceScope } from "../src/index.js";

const sample = demo("approved");
const { contract, scenario } = sample;

function observation(executionId: string, scenarioId = scenario.id) {
  const { observation } = sample;
  if (observation.status !== "observed" || !observation.dispatch || !observation.window) {
    throw new Error("Missing control evidence");
  }
  const identity = { executionId, scenarioId };
  return {
    status: "observed" as const,
    cleanup: "complete" as const,
    dispatch: { ...observation.dispatch, ...identity },
    window: {
      ...observation.window,
      ...identity,
      effects: observation.window.effects.map((effect) => ({ ...effect, ...identity })),
    },
  };
}

it("allocates separate execution IDs and rejects an old observer record", async () => {
  const request = { contract, scenario, timeoutMs: 1000 };
  const first = await runBoundContract(request, async (input) => {
    expect(Reflect.set(input, "executionId", "old-execution")).toBe(false);
    expect(Reflect.set(input, "scenario", { id: "another" })).toBe(false);
    return observation(input.executionId);
  });
  expect(first.result.verdict).toBe("PASS");
  expect(verifyObservation(first.evidence)).toEqual(first.result);
  const previous = first.evidence;
  if (!previous) throw new Error("Missing evidence");
  const second = await runBoundContract(request, async () => previous.observation);
  expect(second.evidence?.executionId).not.toBe(previous.executionId);
  expect(second.result).toMatchObject({ verdict: "INCONCLUSIVE", reason: "wrong-execution" });
});

it("pins the whole record to independently held scope instead of replaying a coherent old run", () => {
  const executionId = "current-run";
  const scope = { executionId, contract, scenario };
  const input = {
    version: 2,
    executionId,
    contract,
    scenario,
    observation: observation(executionId),
  };
  expect(verifyObservation(input, scope).verdict).toBe("PASS");
  expect(verifyObservation(sample, scope).reason).toBe("wrong-scope");
  const staleScopes: EvidenceScope[] = [
    { ...scope, executionId: "previous-run" },
    { ...scope, scenario: { ...scenario, id: "another-scenario" } },
    { ...scope, scenario: { ...scenario, attemptId: "another-attempt" } },
    { ...scope, scenario: { ...scenario, expectation: "unchanged" } },
    ...Object.keys(contract).map((field) => ({
      ...scope,
      contract: { ...contract, [field]: "different" },
    })),
  ];
  for (const previous of staleScopes) {
    expect(verifyObservation(input, previous)).toMatchObject({
      verdict: "INCONCLUSIVE",
      reason: "wrong-scope",
    });
  }
  const { executionId: stale, ...wrong } = scope;
  expect(stale).toBe(executionId);
  expect(verifyObservation(input, wrong as EvidenceScope).reason).toBe("invalid-scope");
});

it("rejects a coherent record with a replacement policy when the original policy is required", () => {
  const executionId = "current-policy";
  const scope = { executionId, contract, scenario };
  const observed = observation(executionId);
  const replaced = {
    version: 2,
    executionId,
    contract,
    scenario: { ...scenario, expectation: "unchanged" },
    observation: { ...observed, window: { ...observed.window, after: 0, effects: [] } },
  };
  expect(verifyObservation(replaced).verdict).toBe("PASS");
  expect(verifyObservation(replaced, scope)).toMatchObject({
    verdict: "INCONCLUSIVE",
    reason: "wrong-scope",
  });
});

it("rejects foreign scenario IDs separately from attempt IDs", () => {
  const executionId = "run-1";
  const current = observation(executionId);
  const input: BoundVerificationInput = {
    version: 2,
    executionId,
    contract,
    scenario,
    observation: current,
  };
  const old = observation(executionId, "another-scenario");
  expect(
    verifyObservation({ ...input, observation: { ...current, dispatch: old.dispatch } }).reason,
  ).toBe("wrong-execution");
  expect(
    verifyObservation({ ...input, observation: { ...current, window: old.window } }).reason,
  ).toBe("wrong-execution");
  expect(
    verifyObservation({
      ...input,
      observation: { ...current, window: { ...current.window, effects: old.window.effects } },
    }).reason,
  ).toBe("wrong-execution");
  expect(
    verifyObservation({ ...input, observation: { ...current, window: undefined } }).reason,
  ).toBe("missing-window");
});

it("checks duplicate revisions, genuine missing effects, and incomplete cleanup", () => {
  const executionId = "run-2";
  const observed = observation(executionId);
  const input = { version: 2, executionId, contract, scenario, observation: observed };
  const window = {
    ...observed.window,
    after: 2,
    effects: [...observed.window.effects, ...observed.window.effects],
  };
  expect(verifyObservation({ ...input, observation: { ...observed, window } }).reason).toBe(
    "invalid-journal",
  );
  expect(
    verifyObservation({ ...input, scenario: { ...scenario, expectation: "unchanged" } }).reason,
  ).toBe("forbidden-effect");
  expect(
    verifyObservation({ ...input, observation: { ...observed, cleanup: "incomplete" } }),
  ).toMatchObject({
    verdict: "ERROR",
    reason: "incomplete-cleanup",
  });
});

it("handles invalid bound requests and observer failure", async () => {
  const result = await runBoundContract({ contract, scenario, timeoutMs: 0 }, async () => ({
    status: "unsupported",
  }));
  expect(result.evidence).toBeNull();
  const valid = { contract, scenario, timeoutMs: 1000 };
  expect(
    (
      await runBoundContract(valid, async () => {
        throw new Error("private diagnostic");
      })
    ).result.verdict,
  ).toBe("ERROR");
  expect(
    (await runBoundContract(valid, async () => ({ status: "unsupported" }))).result.verdict,
  ).toBe("UNSUPPORTED");
});
