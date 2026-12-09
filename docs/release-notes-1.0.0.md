# OriginWarrant 1.0.0

OriginWarrant helps application teams test whether a protected effect actually occurred. A contract binds an authorized operation to a bounded observation window and a journal collected from the protected resource. This lets a test distinguish an established policy violation from an incomplete observation.

## Integrate with your tests

- Use `runBoundContract` to collect execution-bound evidence and `verifyObservation` to evaluate it. Supply the independently held execution, contract, and scenario when checking the current scope.
- Replay saved version 1 and version 2 evidence with the CLI. Use JSON for tooling, JUnit for test reports, or SARIF for compatible review workflows.
- Start with the bound counter example and use the Linux Chromium and Electron labs as references for collecting browser, server, and native observations.

## Reproduce the reference results

The Linux lab exercises 47 sandboxed Chromium scenarios and eight sandboxed Electron scenarios. Thirteen Chromium cases use the fixed browser-task coordinator. The HTTPS reference case observes one approved commit and zero commits when approval is revoked, the session is invalidated, the document is replaced, or the grant expires after the request reaches the server.

The repository runner binds the fixed reproduction inventory to the source, build, and runtime versions. The package requires Node.js 26.14.0 or a later Node.js 26 release. The release archive and SHA-256 checksums accompany the release. [Verification guide](https://github.com/vladislavsolodki/originwarrant/blob/v1.0.0/docs/verification.md) · [Case studies](https://github.com/vladislavsolodki/originwarrant/blob/v1.0.0/docs/case-records.md)

## Scope and limitations

The reference coverage is for Linux, sandboxed Playwright Chromium, and Electron. The HTTPS request cases cover the reference fixture's first-party-only write policy. Applications need trusted collectors and contracts that describe their own authorization boundaries.

Deliberately weakened security-control evaluation remains deferred, with zero eligible trials. The live comparison detected eight legitimate-operation regressions and returned `INCONCLUSIVE` for one incomplete collector case.
