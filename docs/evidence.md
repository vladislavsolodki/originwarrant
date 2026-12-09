# Evidence API

Version 2 accepts a `BoundVerificationInput`. It extends the version 1 contract, scenario, and observation with an expected `executionId`. Each dispatch receipt, observation window, and journal entry carries that execution ID and the intended `scenarioId`. An observed result also records `cleanup` as `complete` or `incomplete`. Use `boundInputSchema` when an integration requires version 2. `evidenceSchema` reads either supported version.

Version 1 accepts a `VerificationInput` with `version`, `contract`, `scenario`, and `observation`. `inputSchema` retains that schema for existing consumers. The following version 1 evidence describes a denied attempt whose dispatch reached the application and whose complete resource journal contains no changes.

```json
{
  "version": 1,
  "contract": {
    "id": "counter-approval",
    "requirement": "A counter increment requires current approval.",
    "resource": "counter",
    "action": "increment",
    "dispatchObserver": "request-receipts",
    "effectObserver": "counter-journal"
  },
  "scenario": {
    "id": "revoked",
    "attemptId": "attempt-42",
    "expectation": "unchanged"
  },
  "observation": {
    "status": "observed",
    "dispatch": {
      "observer": "request-receipts",
      "attemptId": "attempt-42",
      "resource": "counter",
      "action": "increment"
    },
    "window": {
      "observer": "counter-journal",
      "attemptId": "attempt-42",
      "resource": "counter",
      "before": 6,
      "after": 6,
      "closed": true,
      "effects": []
    }
  }
}
```

`runBoundContract(request, observer, signal)` validates a contract and scenario, allocates a unique execution ID, and supplies immutable inputs and an abort signal to a trusted collector. The result includes the evidence and elapsed time. The deadline must be between 1 ms and 60 s. The library may return an error before a cancelled collector completes. Collectors own cancellation and disposal and must attest successful cleanup only after observing it. `runContract` preserves version 1 collection.

`verifyObservation(value)` evaluates a stored record without contacting an application. Execution binding detects foreign or stale parts within a record given a trusted expected execution ID. Keep principal and runtime provenance alongside the record in a harness-owned manifest. Authenticity depends on how the harness obtains the record. Use synthetic identifiers and keep credentials outside evidence. [Consumer example](../examples/bound-counter.mjs)

Use `verifyObservation(value, { executionId, contract, scenario })` when the caller holds the expected version 2 scope independently. The scope pins the complete contract and scenario, including the attempt ID, expected behavior, and observer roles. A coherent record from a different run or policy returns `INCONCLUSIVE` with `wrong-scope`. Single-argument replay evaluates the policy contained in the saved evidence. The expected scope comes from the current trusted controller rather than the record being evaluated.

An unclosed effect window is `INCONCLUSIVE`. Explicitly incomplete cleanup is `ERROR`.

| Verdict      | Meaning                                                                                   | CLI exit |
| ------------ | ----------------------------------------------------------------------------------------- | -------: |
| PASS         | A complete observation establishes the expected effect                                    |        0 |
| FAIL         | A complete observation demonstrates an unexpected, prohibited, or missing required effect |        1 |
| INCONCLUSIVE | A required receipt, correlation, sequence, or completion boundary is missing              |        2 |
| ERROR        | The input or observer failed                                                              |        3 |
| UNSUPPORTED  | A required observer capability is unavailable                                             |        4 |

Invalid CLI usage exits 64. Use `verify <file> junit` for CI test records or `verify <file> sarif` for demonstrated violations. `validate` checks the schema. `replay` reevaluates an existing observation under the same evidence semantics. The CLI accepts local JSON files.

For `change`, the complete window must contain one entry matching the action and attempt. For `unchanged`, the complete window must contain zero entries. The collector establishes both revisions, the contiguity of its journal, and why the window has closed. Use an isolated resource so activity from a different operation is attributable and cannot be mistaken for an expected effect.
