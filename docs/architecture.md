# Architecture and threat model

The verifier consumes three inputs, a contract, a scenario, and an observation. A collector acquires dispatch and resource evidence. The verifier checks correlation and completeness before considering the outcome. The CLI and output renderers depend on the result model.

```mermaid
flowchart LR
    C[Contract and scenario] --> V[Verifier]
    H[Trusted harness] --> D[Dispatch receipt]
    O[Resource observer] --> J[Effect journal]
    D --> V
    J --> V
    V --> R[JSON, JUnit, or SARIF]
```

## Trust boundaries

| Asset or boundary                                    | Authority                                  | Verification consequence                                                                             |
| ---------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Contract expectation and synthetic resource identity | Test author                                | A valid record requires the same resource and action in the trusted dispatch receipt                 |
| Browser principal                                    | Trusted browser or application integration | Reference grants bind a serialized HTTP(S) origin, context, document, frame, session, and user       |
| Grant ID and expiration                              | Trusted authorization service              | The active grant ID and clock are checked immediately before the synchronous effect                  |
| Protected mutation                                   | Owner of the synthetic journal             | Revision counters and journal entries establish effects independently of response codes              |
| Electron IPC                                         | Main process sender and frame identity     | The embedded document has one counter method. Approval lives in the trusted window                   |
| Agent proposal                                       | Deterministic reference proposer           | The proposal carries an action and resource. It has no authority to alter identity or grants         |
| Report input and output                              | Caller and schema validator                | Identifiers are bounded. Input errors preserve a non-passing verdict. XML metacharacters are escaped |

A browser origin combines scheme, host, and port. Browser site classification and opaque origin identity need a browser-aware collector. The reference grant model accepts canonical HTTP(S) origins and denies opaque origin strings.

## Principal threats and assumptions

- **Stale approval.** Authorization is checked against current principal, active grant, and deadline. Asynchronous operations require a fresh check at the eventual effect boundary.
- **Dispatch races.** The deterministic Chromium task coordinator derives frame generation from trusted Playwright navigation events and session identity from the isolated context. The HTTPS server matches the current session, browser-provided origin and site metadata, and the live task grant immediately before the synthetic commit. Controlled post-arrival transitions establish revocation, document replacement, session invalidation, and expiration before the server check. The final state check and commit are synchronous. An application with an asynchronous or distributed commit needs its own serialization or transaction boundary.
- **Confused native sender.** Electron checks the exact sending WebContents, its main frame, and the expected document URL before processing a message. The two windows use dedicated in-memory partitions. Navigation clears approval. Browser sandboxing, context isolation, and web security remain enabled.
- **Misleading application status.** The Chromium reference returns the same HTTP status in both authorization outcomes. A dispatch receipt establishes arrival, and a separate counter journal records commits.
- **Incomplete or fabricated evidence.** Missing receipts, open windows, sequence gaps, and mismatched identities prevent a passing verdict. Collector names identify roles within a trusted harness. A party that controls the entire record can construct arbitrary observations.
- **Cross-run contamination.** Version 2 binds the dispatch receipt, observation window, and every effect to the expected execution and scenario. It rejects duplicate or out-of-sequence revisions and reports incomplete cleanup separately. Callers with an independently held expected scope can also pin the complete contract and scenario. The version 1 format remains available for earlier records.
- **Effects after the observation window.** The synchronous reference effect completes before the HTTP response or IPC acknowledgement. An asynchronous integration needs an application-specific quiescence or completion condition and cancellation support.
- **Resource saturation.** The CLI bounds input to 1 MiB and three seconds. The schema bounds effect count and identifier length. `runContract` bounds observation time and signals cancellation. Callers own resource isolation and must cooperate with cancellation.

The Electron lab uses file-backed local documents and a synthetic counter. IPC handlers belong to their WebContents, so separate lab instances own separate approval state and journals. The npm package ships the verification engine and CLI for trusted harness use.

The Chromium test infrastructure runs a loopback HTTPS service with separate origins and separate registrable sites. It pins the generated certificate's public key in the test browser process, restricts DNS to the fixture hosts, rejects WebSocket routes, and permits HTTP requests to the explicit fixture origins. Redirect destinations are hardcoded inside the service. This supports deterministic fixture checks and assumes the checked-in fixture pages and test driver are trusted. The browser cases collect DOM and frame observations using Playwright and request observations at the HTTPS server. The task ledger lives outside the browser process.

## Design decisions

The core accepts ordinary TypeScript objects, validates them at runtime, and exposes verification separately from collection. This supports application-owned observation and replay without coupling the core to a browser.

The journal checks revisions and provenance instead of comparing final state alone. A reversal can restore the final value while leaving a prohibited operation in the journal. Both allowed and denied behavior require an established initial revision and a completion boundary.

The Node.js model, Chromium integration, and Electron integration have separate proof boundaries. Node exercises variations in authorization inputs. Chromium exercises the real session and transport path. Electron exercises a separate approval control and actual IPC through a sandboxed renderer.
