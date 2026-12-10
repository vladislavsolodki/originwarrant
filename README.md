# OriginWarrant

**Executable security contracts for browser trust boundaries.**

[![npm package version](https://img.shields.io/npm/v/originwarrant)](https://registry.npmjs.org/originwarrant/latest)
[![Apache 2.0 license](https://img.shields.io/github/license/vladislavsolodki/originwarrant)](LICENSE)
[![Verify workflow status on main](https://github.com/vladislavsolodki/originwarrant/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/vladislavsolodki/originwarrant/actions/workflows/verify.yml)
[![CodeQL workflow status on main](https://github.com/vladislavsolodki/originwarrant/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/vladislavsolodki/originwarrant/actions/workflows/codeql.yml)
[![Supported Node.js version](https://img.shields.io/node/v/originwarrant)](https://nodejs.org/en/download)

OriginWarrant helps you test whether a browser action had the effect your application allows. An HTTP response can say a request completed while leaving the outcome of the protected write ambiguous. A test using OriginWarrant records the request, checks a journal observed at the protected resource, and verifies the expected effect within a defined observation window.

For example, an approved request might need to increment an account counter once. A request after revocation should leave it unchanged. The verifier distinguishes an established result from incomplete evidence.

## Quickstart

Use Node.js 26.14.0 or a later Node.js 26 release. These demos use simulated evidence and run with Node.js alone.

```sh
npm install originwarrant

npx originwarrant demo approved > approved.json
npx originwarrant verify approved.json

npx originwarrant demo revocation > revoked.json
npx originwarrant replay revoked.json
```

Both checks report `PASS`. The approved operation records one increment. The revoked operation records zero. `demo` generates evidence, `verify` evaluates it, and `replay` evaluates the saved record offline.

## Use it in your tests

Define the resource, operation, and expected effect. Use `runBoundContract` with a collector that records the dispatch and observes effects at the resource. Close the observation window after the operation settles. For a live check, pass the execution ID, contract, and scenario held by your test harness to `verifyObservation` so the verdict applies to the run you intended to test.

Copy the bound counter example into your project and run `node bound-counter.mjs > bound.json`. Save the following as `verify-bound.ts` and run `node verify-bound.ts` to evaluate the saved record. [Bound counter example](examples/bound-counter.mjs)

```ts
import { readFileSync } from "node:fs";
import { boundInputSchema, verifyObservation } from "originwarrant";

const evidence = boundInputSchema.parse(JSON.parse(readFileSync("bound.json", "utf8")));
const result = verifyObservation(evidence);
console.log(result.verdict);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
```

### CLI commands

| Command                              | Use                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| `demo [case]`                        | Generate simulated evidence for a named case or show verdicts for all built-in cases. |
| `validate <file>`                    | Check whether a JSON record matches a supported evidence schema.                      |
| `verify <file> [json\|junit\|sarif]` | Evaluate a record and produce a report.                                               |
| `replay <file>`                      | Re-evaluate a saved record and return a JSON verdict.                                 |
| `doctor`                             | Show the current Node.js version, platform, and architecture.                         |

The TypeScript API and CLI accept version 1 and version 2 saved evidence. Version 2 binds records to a particular execution. The `originwarrant/report` entry point provides JUnit and SARIF renderers. [Evidence schemas, verdicts, and exit codes](docs/evidence.md)

## Case study · Authorization at the HTTPS write boundary

In the Linux Chromium fixture, all three first-party requests returned HTTP 204. The protected account journal recorded a commit only for the approved request.

| Request context                    | HTTP status | Protected commits |
| ---------------------------------- | ----------: | ----------------: |
| Approved first-party request       |         204 |                 1 |
| Missing valid session              |         204 |                 0 |
| Missing active authorization grant |         204 |                 0 |

The status establishes that the request completed. The separate journal establishes whether it changed the account. The server rechecks current authorization immediately before the synthetic write. Separate cases observed zero commits when the grant was revoked, the session was invalidated, the document was replaced, or authorization expired after the request reached the server. [Protected first-party requests and reproduction commands](docs/case-records.md#5-protected-first-party-requests) · [Commit-boundary design](docs/architecture.md#principal-threats-and-assumptions)

## Version 1.0.0 validation

| Check                        | Release result                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Automated tests              | 92 passed                                                                                                               |
| Live reference scenarios     | 55 across six domains · 47 Chromium, including 13 deterministic agent-driven cases, and 8 Electron                      |
| Reproduction                 | 275/275 observation matches across five runs, eight case studies, and 20 verified case commands                         |
| Local coverage               | 98.17% statements · 98.03% lines · 97.78% branches · 100% functions                                                     |
| SonarQube                    | 98.0% coverage · 0% duplication · A ratings for reliability, security, and maintainability · PublicProjects gate passed |
| Maximum cognitive complexity | 9                                                                                                                       |
| Package                      | Byte-identical builds. The npm, GitHub, and verified local archives match.                                              |

These measurements describe version 1.0.0. The workflow badges report the current state of `main`. [Release assets and verification manifest](https://github.com/vladislavsolodki/originwarrant/releases/tag/v1.0.0)

## Supported environments and scope

The published library and CLI use Node.js. The repository’s Linux labs exercise real sandboxed Playwright Chromium and Electron, with isolated browser sessions, a local HTTPS service, and an approval-gated native bridge. Agent-driven cases use a deterministic proposer. Saved evidence can be replayed offline. Live reproduction uses the repository’s scenario inventory, pinned runtimes, and a matching source fingerprint.

Verification depends on trusted collectors, an isolated resource, and a defined completion window. The HTTPS case covers the fixture’s first-party-only write policy. Deliberate security-control mutation evaluation remains deferred with zero eligible trials. The live comparison detected eight legitimate-operation regressions and returned `INCONCLUSIVE` for one collector fault. [Architecture and threat model](docs/architecture.md) · [Requirements and limitations](docs/traceability.md)

## Documentation and contributing

- [Verification and runtime reproduction](docs/verification.md)
- [Security policy and private reporting](SECURITY.md)
- [Development setup and contribution guide](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## License

[Apache License 2.0](LICENSE).
