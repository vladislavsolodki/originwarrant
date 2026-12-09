# Engineering security review

## Release candidate review

The candidate review checked the maintained authorization and evidence paths alongside distribution and CI changes. The fixed HTTPS service reevaluates session and approval at commit. Scoped evaluation compares the independently held contract and scenario. The Electron handlers remain owned by their WebContents, and the final reproduction suite checks source identity and fresh build evidence. The package uses the explicit distribution allowlist. CI has read-only checkout permissions and an explicit verification artifact list.

The earlier independent source reviews and their regression checks remain part of the evidence. The candidate review is an internal source and artifact review. The verified rate and scope are bounded to the reference runtime and observed fixtures.

## Targeted HTTPS matrix review

A separate reviewer checked the fixed HTTPS gateway, the first-party denial controls, the browser-native preflight cases, and the independent synthetic journal. Requests are recorded before the policy decision. The OPTIONS branch returns before the write handler. The server rechecks the live session and grant before its synchronous commit. The reference ledger is shared by the approved and denied cases so all cases observe the same protected effect.

The reviewer identified a measurement gap. A completed response alone did not establish its HTTP status. The first-party tests now capture Chromium's actual response status and the independent journal, so the status-only comparison uses the same measured request. The no-interception preflight contexts trust the repository-owned fixture pages and rely on fixed loopback mapping and content policies. The review was a read-only source review.

The extended reproduction sweep exposed a stall in the earlier detached-image probe. The CORP control now observes completion and positive intrinsic dimensions of a rendered image, alongside the same independent HTTPS receipt. A load that never settles fails the test.

## Phase 3 independent source review

A separate review examined the final defensive changes and the earlier commit, IPC, and reproduction fixes. The reference server checks trusted session and task state after a post-arrival transition, and it performs the final check and ledger mutation synchronously. An approved Chromium request and the post-arrival negative cases verify the same effect boundary.

| Finding                                                                                                 | Remediation and evidence                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A working-tree edit between reproduction's preflight and capture could change the source being compared | Reproduction requires the capture's source digest to match the reference after running, along with its freshly compiled Electron artifact and runtime observation set                  |
| Hidden-directory artifacts were outside the upload action's default inclusion                           | CI enables hidden files on the explicit public-safe list of runtime, reproduction, and live evaluation records                                                                         |
| Identifiers alone could pin a record while leaving its verdict policy supplied by that record           | Expected-scope validation compares the trusted contract and scenario, including expectation and observer identities. The regression checks a coherent record with a replacement policy |

This was a separate source review. The runtime suites verify the affected paths locally. Collector trust, fixture-controlled timing, and the synchronous commit guarantee remain explicit assumptions.

The first review covered the core verifier, CLI boundaries, synthetic effect journals, Chromium fixture, and Electron reference app. Phase 2 received an independent defensive source review in a separate agent context. The reviewer focused on authorization at the effect boundary, runtime manifest integrity, cancellation, fixture isolation, and Electron IPC ownership. The review was scoped to the local repository.

| Phase 2 finding                                                                           | Remediation and regression evidence                                                                                                                                    |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser authorization sampled before dispatch could be stale at effect time               | The trusted HTTPS commit handler rechecks the current lifecycle for the matching session. The held-request case verifies one arrival and zero commits after revocation |
| Repeated manifest rows could substitute for a missing scenario                            | Runtime reproduction rejects duplicate IDs and checks the exact set for complete reproduction. The command regression verifies rejection before browser launch         |
| An ignored Electron build could differ from current source                                | Runtime commands rebuild the counter module and bind its digest alongside the source fingerprint. They detect changes during capture                                   |
| Linux manifest reads could block on a FIFO or exceed their size limit                     | The runner opens non-blocking, accepts regular files, and uses a bounded read                                                                                          |
| Collector cancellation could leave fixture browser work running until its next checkpoint | The browser collector closes its owned context on abort. Agent authorization is invalidated on abort and cleanup removes only the matching session                     |
| Process-wide IPC handler names collide when two Electron labs are open                    | Each WebContents owns its handlers. A real Electron test opens two instances and checks separate journals                                                              |
| HTTP route filtering provides limited redirect and connection coverage                    | The fixture rejects WebSockets, uses fixed loopback DNS mappings and fixed redirects, and documents the role of trusted fixture code                                   |

## Initial review

The independent follow-up confirmed the live lifecycle check, exact scenario set comparison, freshly built Electron artifact, and per-WebContents handler ownership. Runtime capture also creates each record exclusively, so a duplicate generated ID fails before comparison.

| Finding                                                                                  | Disposition                                                                                                             | Verification                                                                  |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| An observer can complete after the deadline if its synchronous work delays the timer     | The runner checks monotonic time again before accepting the observation                                                 | Deadline and cancellation integration tests                                   |
| Renderer document replacement could leave a stale approval                               | The lab clears approval on navigation start, restricts navigation, and accepts approval only outside main-frame loading | The real WebContentsView replacement case expects an unchanged native journal |
| A missing receipt or journal entry could hide a prohibited effect in a status-only check | The verifier requires correlations, closures, contiguous revisions, and the expected effect count                       | Property-based gap checks and malformed or contradictory evidence cases       |
| Grant objects could otherwise share mutable input references                             | Approval copies and freezes the principal, operation, and grant                                                         | An authorization regression test mutates the caller’s originals               |
| HTML or XML control characters in report identifiers could alter report structure        | Versioned record identifiers are restricted. JUnit output escapes reserved characters                                   | Report escaping test                                                          |
| The host forced Electron into Node mode, which invalidated the intended runtime check    | The test launcher removes the inherited mode flag and asserts sandboxed renderer state                                  | Real Electron probe                                                           |

Residual dependencies include authenticated collectors, a server and browser within the stated test environment, and cooperating adapters that honor cancellation. The public verification routine evaluates the supplied record. A valid-looking record from an untrusted source carries no provenance guarantee.
