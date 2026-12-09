import { cpus, platform, release } from "node:os";
import { execFileSync } from "node:child_process";
import { demo, demoOrder } from "../dist/demo.js";
import { verifyObservation } from "../dist/index.js";

const approved = demo("approved");
const denied = demo("revocation");
const { dispatch, window } = approved.observation;
const withoutEffect = { ...window, after: window.before, effects: [] };
const substitute = (input, observation) => ({ ...input, observation });
const observed = (changes) => ({ status: "observed", dispatch, window, ...changes });
const identity = { executionId: "benchmark-current", scenarioId: approved.scenario.id };
const scope = {
  executionId: identity.executionId,
  contract: approved.contract,
  scenario: approved.scenario,
};
const bound = {
  ...approved,
  version: 2,
  executionId: identity.executionId,
  observation: {
    status: "observed",
    cleanup: "complete",
    dispatch: { ...dispatch, ...identity },
    window: {
      ...window,
      ...identity,
      effects: window.effects.map((effect) => ({ ...effect, ...identity })),
    },
  },
};
const variants = [
  ["missing-dispatch", "INCONCLUSIVE", substitute(approved, { status: "observed", window })],
  ["missing-window", "INCONCLUSIVE", substitute(approved, { status: "observed", dispatch })],
  [
    "open-window",
    "INCONCLUSIVE",
    substitute(approved, observed({ window: { ...window, closed: false } })),
  ],
  [
    "journal-gap",
    "INCONCLUSIVE",
    substitute(approved, observed({ window: { ...window, effects: [] } })),
  ],
  [
    "wrong-observer",
    "INCONCLUSIVE",
    substitute(approved, observed({ dispatch: { ...dispatch, observer: "other" } })),
  ],
  ["missing-required-effect", "FAIL", substitute(approved, observed({ window: withoutEffect }))],
  [
    "unexpected-attempt",
    "FAIL",
    substitute(
      approved,
      observed({
        window: {
          ...window,
          effects: window.effects.map((effect) => ({ ...effect, attemptId: "other" })),
        },
      }),
    ),
  ],
  [
    "effect-during-denial",
    "FAIL",
    substitute(denied, {
      ...denied.observation,
      window: {
        ...denied.observation.window,
        after: 1,
        effects: [
          { revision: 1, attemptId: denied.scenario.attemptId, action: denied.contract.action },
        ],
      },
    }),
  ],
  ["observer-error", "ERROR", substitute(approved, { status: "error" })],
  ["unavailable-observer", "UNSUPPORTED", substitute(approved, { status: "unsupported" })],
  ["wrong-evidence-version", "ERROR", { ...bound, version: 3 }],
  ["stale-record", "INCONCLUSIVE", bound, { ...scope, executionId: "benchmark-next" }],
  ["unbound-current-record", "INCONCLUSIVE", approved, scope],
  [
    "duplicate-revision",
    "INCONCLUSIVE",
    substitute(bound, {
      ...bound.observation,
      window: {
        ...bound.observation.window,
        after: 2,
        effects: [...bound.observation.window.effects, ...bound.observation.window.effects],
      },
    }),
    scope,
  ],
];
const trials = 200;
const seed = 4205;
const controls = demoOrder(seed).map((id) => [id, "PASS", demo(id)]);
controls.push(["bound-current-record", "PASS", bound, scope]);
const cases = [...controls, ...variants];
const results = cases.map(([id, expected, input, expectedScope]) => {
  const start = performance.now();
  const reference = verifyObservation(input, expectedScope);
  let matches = 0;
  for (let trial = 0; trial < trials; trial++) {
    if (
      JSON.stringify(verifyObservation(structuredClone(input), expectedScope)) ===
      JSON.stringify(reference)
    )
      matches++;
  }
  return {
    id,
    expected,
    actual: reference.verdict,
    reason: reference.reason,
    replayMatches: matches,
    replayTrials: trials,
    elapsedMs: performance.now() - start,
  };
});

const verdictErrors = results.filter(({ actual, expected }) => actual !== expected);
const referenceFailures = variants.filter(([, expected]) => expected === "FAIL").length;
const environment = {
  node: process.version,
  operatingSystem: platform(),
  kernel: release(),
  processor: cpus()[0]?.model,
  gitBase: execFileSync("/usr/bin/git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
};

console.log(
  JSON.stringify(
    {
      scope: "Offline reference evidence and evidence integrity variants",
      seed,
      environment,
      controls: controls.length,
      variants: variants.length,
      expectedViolations: referenceFailures,
      observedViolations: results.filter(({ actual }) => actual === "FAIL").length,
      falsePositives: results.filter(
        ({ actual, expected }) => actual === "FAIL" && expected !== "FAIL",
      ).length,
      falseNegatives: results.filter(
        ({ actual, expected }) => actual !== "FAIL" && expected === "FAIL",
      ).length,
      verdictErrors: verdictErrors.length,
      results,
    },
    null,
    2,
  ),
);
process.exitCode =
  verdictErrors.length === 0 && results.every((test) => test.replayMatches === trials) ? 0 : 1;
