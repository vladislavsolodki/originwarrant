import { runBoundContract, verifyObservation } from "originwarrant";

const request = {
  contract: {
    id: "consumer-counter",
    requirement: "The approved synthetic operation commits one increment.",
    resource: "local-counter",
    action: "increment",
    dispatchObserver: "consumer-dispatch",
    effectObserver: "consumer-ledger",
  },
  scenario: { id: "approved-increment", attemptId: "attempt-1", expectation: "change" },
  timeoutMs: 1000,
};

const ledger = [];
let currentExecution;
const report = await runBoundContract(
  request,
  async ({ executionId, contract, scenario }, signal) => {
    const identity = { executionId, scenarioId: scenario.id, attemptId: scenario.attemptId };
    currentExecution = executionId;
    const before = ledger.length;
    signal.throwIfAborted();
    const dispatch = {
      ...identity,
      observer: contract.dispatchObserver,
      resource: contract.resource,
      action: contract.action,
    };
    ledger.push({ ...identity, revision: before + 1, action: contract.action });
    return {
      status: "observed",
      cleanup: "complete",
      dispatch,
      window: {
        ...identity,
        observer: contract.effectObserver,
        resource: contract.resource,
        before,
        after: ledger.length,
        closed: true,
        effects: ledger.slice(before),
      },
    };
  },
);

console.log(JSON.stringify(report.evidence, null, 2));
const current = verifyObservation(report.evidence, {
  executionId: currentExecution,
  contract: request.contract,
  scenario: request.scenario,
});
process.exitCode = current.verdict === "PASS" ? 0 : 1;
