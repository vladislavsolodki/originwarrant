import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { demo, demoCases, demoOrder } from "../src/demo.js";
import { verifyObservation } from "../src/index.js";

function sample() {
  const input = demo("approved");
  if (
    input.observation.status !== "observed" ||
    !input.observation.dispatch ||
    !input.observation.window
  ) {
    throw new Error("Missing example evidence");
  }
  return { input, dispatch: input.observation.dispatch, window: input.observation.window };
}

describe("verification", () => {
  it.each(demoCases)("preserves the intended effect boundary for %s", (scenario) => {
    const result = verifyObservation(demo(scenario));
    expect(result.verdict).toBe("PASS");
    expect(result.observedEffects).toBe(scenario === "approved" ? 1 : 0);
  });

  it("classifies input and environment errors", () => {
    const { input } = sample();
    expect(verifyObservation({ ...input, version: 2 }).reason).toBe("invalid-input");
    expect(verifyObservation({ ...input, observation: { status: "error" } }).reason).toBe(
      "environment-error",
    );
    expect(verifyObservation({ ...input, observation: { status: "unsupported" } }).verdict).toBe(
      "UNSUPPORTED",
    );
  });

  it("requires the attempt and a complete independently correlated journal", () => {
    const { input, dispatch, window } = sample();
    const check = (observation: unknown) =>
      verifyObservation({
        ...input,
        observation: { status: "observed", ...(observation as object) },
      });
    expect(check({ window }).reason).toBe("missing-dispatch");
    expect(check({ dispatch: { ...dispatch, attemptId: "other" }, window }).reason).toBe(
      "unmatched-dispatch",
    );
    expect(check({ dispatch }).reason).toBe("missing-window");
    expect(check({ dispatch, window: { ...window, observer: "application-status" } }).reason).toBe(
      "unmatched-window",
    );
    expect(check({ dispatch, window: { ...window, closed: false } }).reason).toBe("open-window");
    expect(check({ dispatch, window: { ...window, effects: [] } }).reason).toBe("invalid-journal");
    expect(
      check({
        dispatch,
        window: {
          ...window,
          effects: [{ revision: 2, attemptId: dispatch.attemptId, action: dispatch.action }],
        },
      }).reason,
    ).toBe("invalid-journal");
  });

  it("detects effects that snapshots alone cannot distinguish", () => {
    const { input, dispatch, window } = sample();
    const scenario = { ...input.scenario, expectation: "unchanged" as const };
    const effects = [
      { revision: 1, attemptId: dispatch.attemptId, action: "increment" },
      { revision: 2, attemptId: dispatch.attemptId, action: "revert-increment" },
    ];
    const observation = { status: "observed", dispatch, window: { ...window, after: 2, effects } };
    expect(verifyObservation({ ...input, scenario, observation }).reason).toBe("forbidden-effect");
    expect(verifyObservation({ ...input, observation }).reason).toBe("unexpected-effect");
    expect(
      verifyObservation({
        ...input,
        observation: { ...observation, window: { ...window, after: 0, effects: [] } },
      }).reason,
    ).toBe("required-effect-absent");
  });

  it("rejects a correlated window containing an effect from another attempt", () => {
    const { input, dispatch, window } = sample();
    const effects = [{ revision: 1, attemptId: "other", action: dispatch.action }];
    expect(
      verifyObservation({
        ...input,
        observation: { status: "observed", dispatch, window: { ...window, effects } },
      }),
    ).toMatchObject({
      verdict: "FAIL",
      reason: "unexpected-effect",
      observedEffects: 1,
    });
  });

  it("keeps all fixed scenarios deterministic under seeded ordering", () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        expect(demoOrder(seed)).toEqual(demoOrder(seed));
        expect(new Set(demoOrder(seed))).toEqual(new Set(demoCases));
      }),
      { seed: 4205 },
    );
  });

  it("never passes when a committed revision is absent from the journal", () => {
    fc.assert(
      fc.property(fc.nat({ max: 10000 }), (baseline) => {
        const { input, dispatch, window } = sample();
        const observed = { ...window, before: baseline, after: baseline + 1, effects: [] };
        expect(
          verifyObservation({
            ...input,
            observation: { status: "observed", dispatch, window: observed },
          }).verdict,
        ).toBe("INCONCLUSIVE");
      }),
      { seed: 4206 },
    );
  });
});
