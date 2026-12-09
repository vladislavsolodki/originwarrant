# OriginWarrant 1.0.0

OriginWarrant is a TypeScript library and CLI for testing what a browser action actually changed. Suppose a request reaches your server just before approval is revoked. OriginWarrant lets your test check the protected resource’s own journal to see whether the request committed. The result distinguishes confirmed behavior, a demonstrated violation, and incomplete evidence.

## Try it

With Node.js 26.14.0 or a later Node.js 26 release, install the attached npm archive and replay the built-in revocation example. It uses simulated evidence and should report `PASS` because the counter stays unchanged.

```sh
npm install ./originwarrant-1.0.0.tgz
npx originwarrant demo revocation > evidence.json
npx originwarrant replay evidence.json
```

## Use it in your tests

- **Check an application rule.** Use `runBoundContract` with a collector you control, then evaluate the evidence with `verifyObservation`. Supply the execution ID, contract, and scenario from your test harness to check that the evidence belongs to the intended run. [Bound counter example](https://github.com/vladislavsolodki/originwarrant/blob/v1.0.0/examples/bound-counter.mjs)
- **Replay evidence and report results in CI.** The CLI reads saved schema versions 1 and 2. Use JSON for tools, JUnit for test reports, or SARIF for compatible review workflows. [Evidence API and verdicts](https://github.com/vladislavsolodki/originwarrant/blob/v1.0.0/docs/evidence.md)

## What 1.0.0 verifies

The release passed 92 automated tests. The Linux reference suite covers 47 sandboxed Playwright Chromium scenarios and eight sandboxed Electron scenarios, including 13 Chromium cases driven by the browser-task coordinator. In the HTTPS write cases, the server observes one approved commit and zero commits when approval is revoked, the session is invalidated, the document is replaced, or the grant expires after the request reaches the server. These cases exercise the fixture’s first-party-only write policy.

The repository runner binds each reproduction to the source, build, and runtime versions. Five repeat runs matched all 275 recorded observations. The release includes the npm archive, SHA-256 checksums, and verification manifest. [Verification guide](https://github.com/vladislavsolodki/originwarrant/blob/v1.0.0/docs/verification.md) · [Reproducible case studies](https://github.com/vladislavsolodki/originwarrant/blob/v1.0.0/docs/case-records.md)

## Scope and limitations

Your application supplies the contract and trusted observations for its own authorization rules. The reference results cover the Linux Chromium and Electron fixtures. Deliberately weakened security-control evaluation remains deferred, with zero eligible trials. The live comparison detected eight legitimate-operation regressions and returned `INCONCLUSIVE` for one incomplete collector case.
