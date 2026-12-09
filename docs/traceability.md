# OriginWarrant requirements traceability

## 1.0.0-rc.1 release scope

On December 9, 2026, the maintainer deferred the original minimum of 20 deliberately weakened security-control trials to a future release. The candidate focuses on verified behavior of hardened reference controls and independent effect observation. Other applicable acceptance criteria continue to apply.

| Requirement                                   | Release status            | Evidence                                                                                                                                     |
| --------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| OW-10, 20 deliberately weakened live controls | Deferred, unimplemented   | Zero eligible trials. Eight detected legitimate-operation regressions and one correctly inconclusive collector fault are measured separately |
| Runtime and case-study requirements           | Applicable                | The final manifest records the Chromium, Electron, and agent scenarios, the repeat runs, and the eight case studies                          |
| Package, quality, and security verification   | Applicable                | The candidate manifest links the exact-source local and SonarQube results, source review, archive, and consumer checks                       |
| Hosted checks and publication                 | Pending maintainer action | The repository verification guide identifies the workflows and publication commands                                                          |

The sections below preserve the pre-revision acceptance decisions and their evidence.

## Targeted completion

| Requirement                                     | Status   | Final evidence                                                                                                                                                                                                                            |
| ----------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fixed HTTPS write boundary                      | VERIFIED | Runtime records include actual POST receipts for first-party approved, unauthenticated, inactive, token-missing, and revoked cases. Same-site peer and cross-site preflight cases establish browser rejection and zero POSTs and effects  |
| Flagship dispatch-to-commit regression          | VERIFIED | Each current lifecycle case records a real HTTPS arrival and the server commit decision. Revocation, session invalidation, document replacement, and expiration each leave the shared account journal unchanged                           |
| Deliberately weakened security-control variants | BLOCKED  | No authorization-bypass variant qualified. The machine-readable inventory maps the twenty candidate properties to hardened browser or model evidence and limitations. Restrictive control regressions and observer faults remain separate |
| Release candidate                               | BLOCKED  | The 20-variant requirement remains open. The 0.3.1 preview archive is prepared for local review                                                                                                                                           |

Targeted machine-readable results are under `.verification/targeted/`.

## Phase 3 baseline and release criteria

The Phase 3 preflight independently matched the 66-file Phase 2 working tree and the recorded artifact hashes. The local verification pipeline reran all 77 tests, including Chromium and Electron. The server requery matched the Phase 2 analysis. [Verification guide](verification.md)

| Requirement  | Original acceptance criterion                                          | Phase 3 baseline | Evidence and remaining work                                                                                                                                       |
| ------------ | ---------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OW-01, OW-02 | Fail-closed evidence and authorization throughout the effect lifecycle | PARTIAL          | Version 2 correlates components within a record. Add caller-pinned identity for current verification and exercise transitions after actual server arrival         |
| OW-03, OW-04 | Browser-verified origin, frame, message, and content policies          | PARTIAL          | Chromium frame, message, CSP, and Trusted Types observations. Verify supported structural sanitization and explicit negative behavior                             |
| OW-05, OW-06 | Protected request, session, and resource boundaries                    | PARTIAL          | HTTPS cookie, request-token, CORS, and CORP observations. Verify session invalidation at commit, Fetch Metadata selection, and credential behavior after redirect |
| OW-07, OW-08 | Real Electron and agent browser lifecycle verification                 | VERIFIED         | Eight Electron and ten agent scenarios. The agent scenarios are a subset of the 36 Chromium scenarios                                                             |
| OW-09        | Isolated synthetic, multi-origin HTTPS fixture                         | VERIFIED         | Three fixed loopback origins with two sites, ephemeral TLS key, fixed destinations, and context cleanup                                                           |
| OW-10        | Twenty meaningful deliberate security-control mutations                | BLOCKED          | The live study has six restrictive functional regressions and one collector case. Exploit-enabling weakened controls are outside the defensive evaluation         |
| OW-11        | Runtime reproduction and evidence replay                               | VERIFIED         | Phase 2 matched 220 runtime observations across five executions. The package replays both evidence schemas                                                        |
| OW-12        | Forty distinct scenarios, six domains, eight complete studies          | PARTIAL          | Forty-four verified runtime scenarios across six domains. Complete the detailed case studies and scenario reconciliation                                          |
| OW-13, OW-14 | Independent review and locally verified thresholds                     | VERIFIED         | Phase 2 separate review, local verification, exact SonarQube analysis, and gate assignment. Repeat these checks for the final Phase 3 source                      |
| OW-15        | Clean distribution, naming review, and maintainer handoff              | PARTIAL          | Phase 2 clean consumer. Repeat registry and public naming checks and verify the final package, workflows, and preparation instructions                            |

## Phase 3 final scope

| Requirement         | Status   | Final acceptance evidence and remaining work                                                                                                                                                                                         |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| OW-01, OW-02        | VERIFIED | Current scope pins the execution, contract, and scenario. Bound-evidence regressions and the live account commit cases cover forged expectations and stale authorization                                                             |
| OW-03, OW-04        | VERIFIED | The supported Chromium scenarios observe origin, frame, message, CSP, Trusted Types, and native Sanitizer behavior. Full sanitization across engines is outside the validated scope                                                  |
| OW-05, OW-06        | PARTIAL  | The scenario inventory covers Strict cookie redirects, first-party token-based requests, a read-only Fetch Metadata policy, CORS, and CORP. The full cross-site state-changing request matrix remains open                           |
| OW-07, OW-08, OW-09 | VERIFIED | Live Chromium and Electron records cover trusted task scope, post-arrival lifecycle checks, native ownership, and the fixed HTTPS fixture topology                                                                                   |
| OW-10               | BLOCKED  | The public acceptance target calls for 20 deliberate weakened security-control variants. The defensive benchmark measures restrictive functional regressions separately from observer faults and excludes exploit-enabling weakening |
| OW-11, OW-12        | VERIFIED | The runtime manifest distinguishes Chromium, Electron, and agent subsets, and the runtime reproduction benchmark and eight case studies refer to verified fixed cases                                                                |
| OW-13, OW-14        | VERIFIED | Final defensive review and follow-up, exact local quality and SonarQube results in the working-tree manifest                                                                                                                         |
| OW-15               | PARTIAL  | The preview tarball and clean consumer are verified. Initial naming results are documented. Hosted workflows and publication await the maintainer                                                                                    |

Phase 3 evidence is stored beside the source inventory under `.verification/phase3/`.

## Phase 2 implementation and evidence

The measured Phase 2 records are under `.verification/phase2/`.

| Requirement  | Status                   | Source, tests, and evidence                                                                               | Remaining gap                                                                                                |
| ------------ | ------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| OW-01, OW-02 | IMPLEMENTED AND VERIFIED | `src/schema.ts`, `src/run.ts`, `src/verify.ts`, `tests/bound-evidence.test.ts`, and the bound consumer    | External collectors own authenticity and cooperative cleanup                                                 |
| OW-03, OW-04 | PARTIALLY IMPLEMENTED    | `tests/multi-origin.test.ts` and `runtime.json`                                                           | Full sanitization and additional browser engines remain open                                                 |
| OW-05, OW-06 | PARTIALLY IMPLEMENTED    | `tests/browser.test.ts`, `tests/multi-origin.test.ts`, `tests/agent-browser.test.ts`, and `runtime.json`  | The full cross-site request and network policy matrix remains open                                           |
| OW-07, OW-08 | PARTIALLY IMPLEMENTED    | `lab/`, `tests/electron.test.ts`, `tests/agent-browser.test.ts`, and `runtime.json`                       | Additional native lifecycle cases and optional provider integrations remain open                             |
| OW-09        | IMPLEMENTED AND VERIFIED | `tests/local-origins.ts` and secure-context and Fetch Metadata observations in `runtime.json`             | Tested loopback Linux environment                                                                            |
| OW-10        | PARTIALLY IMPLEMENTED    | `tests/live-variants.test.ts` and `live.json`                                                             | Full 20-variant target remains open. Exploit-enabling weakened controls are outside the defensive evaluation |
| OW-11        | IMPLEMENTED AND VERIFIED | `scripts/runtime.mjs`, `tests/runtime-command.test.ts`, `runtime.json`, and `reproduction-benchmark.json` | Reproduction supports the fixed reference suites                                                             |
| OW-12        | PARTIALLY IMPLEMENTED    | `runtime.json` and `docs/case-records.md`                                                                 | The eight case records include one hardened lifecycle study and one observation-completeness study           |
| OW-13, OW-14 | IMPLEMENTED AND VERIFIED | `docs/security-review.md`, `coverage/quality.json`, `sonar.json`, and `quality.log`                       | Require fresh analysis after source changes                                                                  |
| OW-15        | PARTIALLY IMPLEMENTED    | `examples/bound-counter.mjs`, `.github/workflows/verify.yml`, and the clean consumer result               | Hosted CI and naming clearance remain open                                                                   |

## Baseline

The baseline is the local 0.1.0 working tree. Its 56-file inventory matched the previous verification manifest before rerunning local checks, requerying SonarQube, and installing the tarball in a clean consumer. Baseline records are under `.verification/phase2-baseline/`.

| Requirement                                   | Baseline status          | Source and tests                                               | Runtime or release evidence                             | Gap and completion criteria                                                                                     |
| --------------------------------------------- | ------------------------ | -------------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| OW-01 Contract model and fail-closed verdicts | PARTIALLY IMPLEMENTED    | `src/schema.ts`, `src/verify.ts`, `tests/verification.test.ts` | CLI consumer and original journal benchmark             | Bind dispatch and effects to run and scenario. Require finalization and exercise false-pass paths               |
| OW-02 Deterministic lifecycle and limits      | PARTIALLY IMPLEMENTED    | `src/authorization.ts`, `src/run.ts`, `tests/run.test.ts`      | Bounded observer tests and twelve model cases           | Real browser lifecycle cases and replay manifests with stable inputs                                            |
| OW-03 Origin and frame isolation              | PARTIALLY IMPLEMENTED    | `src/authorization.ts`, `tests/electron.test.ts`               | Embedded document replacement                           | Verify real same-origin, cross-origin, nested, and opaque relationships using fixed local fixtures              |
| OW-04 Content execution and DOM security      | NOT IMPLEMENTED          | Lab HTML declares a CSP                                        | No observed behavioral evidence                         | Observe intended and blocked harmless markers, Trusted Types, and text rendering                                |
| OW-05 Session and request security            | PARTIALLY IMPLEMENTED    | `tests/browser.test.ts`                                        | Three Chromium session and grant cases                  | Real cookie site rules, request metadata, and session lifecycle observations                                    |
| OW-06 Resource and network isolation          | NOT IMPLEMENTED          | None                                                           | None                                                    | Verify resource visibility and redirect boundaries with local synthetic resources                               |
| OW-07 Embedded Chromium and IPC               | PARTIALLY IMPLEMENTED    | `lab/`, `tests/electron.test.ts`                               | Four IPC cases and a startup failure test               | Expand partition and navigation behavior and verify narrow sender boundaries                                    |
| OW-08 Agentic authorization                   | PARTIALLY IMPLEMENTED    | `src/demo.ts`, `tests/verification.test.ts`                    | Deterministic Node model                                | Dispatch fixed proposals through a real browser boundary and observe authorized and denied effects              |
| OW-09 Local isolated multi-origin fixture     | NOT IMPLEMENTED          | `tests/browser.test.ts` uses one loopback origin               | Single HTTP origin                                      | Isolated HTTPS, unrelated registrable domains, verified site relationships, and cleanup                         |
| OW-10 Live control effectiveness              | NOT IMPLEMENTED          | `scripts/benchmark.mjs` changes stored records                 | Ten offline variants                                    | Twenty meaningful controlled live variants and measured hardened, variant, and restored runs                    |
| OW-11 Replay and runtime reproduction         | PARTIALLY IMPLEMENTED    | `src/command.ts`, `tests/command.test.ts`                      | Saved evidence replay                                   | Re-run fixed live scenarios with environment and source fingerprints and compare verdict and observable effects |
| OW-12 Scenario inventory and case studies     | PARTIALLY IMPLEMENTED    | `docs/case-records.md`                                         | Nineteen baseline cases                                 | Forty distinct executable scenarios across six domains and eight complete studies with reproducible evidence    |
| OW-13 Independent review and tooling          | PARTIALLY IMPLEMENTED    | `docs/security-review.md`, `eslint.config.mjs`                 | Implementation-side review, compiler and SonarJS checks | Separate review of Phase 2 changes and remediation of confirmed findings                                        |
| OW-14 Quality and SonarQube                   | IMPLEMENTED AND VERIFIED | `scripts/coverage.mjs`, `scripts/verify-sonar.py`              | Baseline quality and server requery                     | Maintain all strict thresholds against the final source inventory                                               |
| OW-15 Consumer, hosted CI and release         | PARTIALLY IMPLEMENTED    | `package.json`, `.github/workflows/`                           | Clean baseline archive install and actionlint           | Validate final archive, public examples, hosted CI and naming before 1.0.0                                      |
