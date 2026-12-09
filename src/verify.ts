import { evidenceSchema, evidenceScopeSchema } from "./schema.js";
import type { BoundObservation, Contract, EvidenceScope, Scenario } from "./schema.js";
import type { z } from "zod";

export const verdicts = ["PASS", "FAIL", "INCONCLUSIVE", "ERROR", "UNSUPPORTED"] as const;
export type Verdict = (typeof verdicts)[number];
export type Reason =
  | "contract-satisfied"
  | "forbidden-effect"
  | "required-effect-absent"
  | "unexpected-effect"
  | "missing-dispatch"
  | "unmatched-dispatch"
  | "missing-window"
  | "unmatched-window"
  | "open-window"
  | "invalid-journal"
  | "wrong-execution"
  | "wrong-scope"
  | "incomplete-cleanup"
  | "invalid-input"
  | "invalid-scope"
  | "environment-error"
  | "unsupported-observation";

export type Result = Readonly<{
  version: 1;
  contractId: string | null;
  scenarioId: string | null;
  verdict: Verdict;
  reason: Reason;
  observedEffects: number | null;
}>;

type Input = z.output<typeof evidenceSchema>;
type Observed = Extract<Input["observation"], { status: "observed" }>;
type Window = NonNullable<Observed["window"]>;

function belongs(
  identity: { executionId: string; scenarioId: string },
  executionId: string,
  scenarioId: string,
): boolean {
  return identity.executionId === executionId && identity.scenarioId === scenarioId;
}

function executionProblem(
  executionId: string,
  scenarioId: string,
  observation: Extract<BoundObservation, { status: "observed" }>,
): Reason | undefined {
  const { dispatch, window } = observation;
  if (dispatch && !belongs(dispatch, executionId, scenarioId)) return "wrong-execution";
  if (!window) return undefined;
  if (
    !belongs(window, executionId, scenarioId) ||
    window.effects.some((entry) => !belongs(entry, executionId, scenarioId))
  ) {
    return "wrong-execution";
  }
}

function result(
  input: Input | null,
  verdict: Verdict,
  reason: Reason,
  observedEffects: number | null = null,
): Result {
  return {
    version: 1,
    contractId: input?.contract.id ?? null,
    scenarioId: input?.scenario.id ?? null,
    verdict,
    reason,
    observedEffects,
  };
}

function dispatchProblem(
  contract: Contract,
  scenario: Scenario,
  dispatch: Observed["dispatch"],
): Reason | undefined {
  if (!dispatch) return "missing-dispatch";
  if (
    dispatch.observer !== contract.dispatchObserver ||
    dispatch.attemptId !== scenario.attemptId ||
    dispatch.resource !== contract.resource ||
    dispatch.action !== contract.action
  ) {
    return "unmatched-dispatch";
  }
}

function windowProblem(
  contract: Contract,
  scenario: Scenario,
  window: Observed["window"],
): Reason | undefined {
  if (!window) return "missing-window";
  if (
    window.observer !== contract.effectObserver ||
    window.resource !== contract.resource ||
    window.attemptId !== scenario.attemptId
  ) {
    return "unmatched-window";
  }
  if (!window.closed) return "open-window";
  if (
    window.after - window.before !== window.effects.length ||
    !window.effects.every((event, index) => event.revision === window.before + index + 1)
  ) {
    return "invalid-journal";
  }
}

function evaluate(input: Input, window: Window): Result {
  const { contract, scenario } = input;
  const count = window.effects.length;
  if (scenario.expectation === "unchanged") {
    return count === 0
      ? result(input, "PASS", "contract-satisfied", count)
      : result(input, "FAIL", "forbidden-effect", count);
  }
  const effect = window.effects[0];
  if (!effect) return result(input, "FAIL", "required-effect-absent", 0);
  if (count !== 1 || effect.attemptId !== scenario.attemptId || effect.action !== contract.action) {
    return result(input, "FAIL", "unexpected-effect", count);
  }
  return result(input, "PASS", "contract-satisfied", count);
}

function verifyRecord(input: Input): Result {
  const { contract, scenario, observation } = input;
  if (observation.status === "error") return result(input, "ERROR", "environment-error");
  if (observation.status === "unsupported") {
    return result(input, "UNSUPPORTED", "unsupported-observation");
  }
  if (input.version === 2 && input.observation.status === "observed") {
    const binding = executionProblem(input.executionId, scenario.id, input.observation);
    if (binding) return result(input, "INCONCLUSIVE", binding);
    if (input.observation.cleanup === "incomplete") {
      return result(input, "ERROR", "incomplete-cleanup");
    }
  }
  const problem =
    dispatchProblem(contract, scenario, observation.dispatch) ??
    windowProblem(contract, scenario, observation.window);
  if (problem || !observation.window) {
    return result(input, "INCONCLUSIVE", problem ?? "missing-window");
  }
  return evaluate(input, observation.window);
}

function matchesScope(input: Input, scope: EvidenceScope): boolean {
  const { contract, scenario } = input;
  return (
    input.version === 2 &&
    input.executionId === scope.executionId &&
    contract.id === scope.contract.id &&
    contract.requirement === scope.contract.requirement &&
    contract.resource === scope.contract.resource &&
    contract.action === scope.contract.action &&
    contract.dispatchObserver === scope.contract.dispatchObserver &&
    contract.effectObserver === scope.contract.effectObserver &&
    scenario.id === scope.scenario.id &&
    scenario.attemptId === scope.scenario.attemptId &&
    scenario.expectation === scope.scenario.expectation
  );
}

/**
 * Evaluate the evidence from a trusted harness. Supply the expected scope to
 * verify one specific execution. The caller authenticates collectors and isolates the resource.
 */
export function verifyObservation(value: unknown, expected?: EvidenceScope): Result {
  const parsed = evidenceSchema.safeParse(value);
  if (!parsed.success) return result(null, "ERROR", "invalid-input");
  if (expected !== undefined) {
    const scope = evidenceScopeSchema.safeParse(expected);
    if (!scope.success) return result(parsed.data, "ERROR", "invalid-scope");
    if (!matchesScope(parsed.data, scope.data))
      return result(parsed.data, "INCONCLUSIVE", "wrong-scope");
  }
  return verifyRecord(parsed.data);
}
