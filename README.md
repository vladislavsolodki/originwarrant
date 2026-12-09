# OriginWarrant

Executable security contracts for browser trust boundaries.

An application response can say an operation was denied while a protected resource changes. OriginWarrant evaluates the attempt, a bounded observation window, and a journal collected from the protected resource. It reports whether the expected effect occurred and distinguishes demonstrated violations from missing evidence.

## Try it locally

The release candidate requires Node.js 26.14.0 or a later Node.js 26 release. In a checkout, build and run the fixed examples:

```sh
npm exec --yes --package=pnpm@12.28.0 -- pnpm install --frozen-lockfile
npm exec --yes --package=pnpm@12.28.0 -- pnpm build
node dist/cli.js demo approved > evidence.json
node dist/cli.js verify evidence.json
node dist/cli.js demo revocation > evidence.json
node dist/cli.js replay evidence.json
```

The first scenario requires one committed increment. The second requires zero committed increments after approval is revoked. Each reports `PASS` when its expectation is established. Run `node dist/cli.js demo` to evaluate all model scenarios.

## Define a contract

Use `runBoundContract` with a trusted collector to obtain execution-bound evidence, or evaluate a previously collected record with `verifyObservation`. For current verification, pass the independently held execution, contract, and scenario as an expected scope. The `originwarrant/report` export provides JUnit and SARIF renderers. The [bound counter example](examples/bound-counter.mjs) shows the required dispatch and resource observations.

After installing the release archive, save the output of the bound counter example as `bound.json`. This TypeScript example evaluates that saved evidence via the public package:

```ts
import { readFileSync } from "node:fs";
import { boundInputSchema, verifyObservation } from "originwarrant";

const evidence = boundInputSchema.parse(JSON.parse(readFileSync("bound.json", "utf8")));
const result = verifyObservation(evidence);
console.log(result.verdict);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
```

- Chromium integrations observe real frame, DOM, content, cookie, and resource boundaries across a local HTTPS origin matrix.
- The Electron lab uses sandboxed WebContentsView instances with isolated sessions and narrow, approval-gated IPC.
- A fixed browser-task coordinator checks proposals and observes actual server-side effects, including revocation, session invalidation, document replacement, and expiration after the request reaches the server.
- The runtime runner captures and reproduces the fixed lab inventory. The package CLI replays saved evidence for integration with consumer-owned harnesses.

Evidence comes from the caller’s trusted collection boundary. Verification is about an isolated resource and the recorded completion window. Review the [architecture and threat model](docs/architecture.md), [evidence API](docs/evidence.md), and [verification guide](docs/verification.md) before integrating it.

## Release candidate

Version `1.0.0-rc.1` targets Linux with sandboxed Playwright Chromium and Electron. The release suite covers 55 live browser scenarios across six security domains, including 13 agent-driven Chromium scenarios, and 92 automated tests. The HTTPS write-boundary case verifies one approved commit and zero commits after revocation, session invalidation, document replacement, or expiration following server receipt. The two cross-origin cases cover preflight rejection for the fixture's first-party-only write policy. [HTTPS case studies](docs/case-records.md)

The live comparison detects eight legitimate-operation regressions and returns `INCONCLUSIVE` for one incomplete collector case. The maintainer deferred deliberate security-control mutation evaluation. Zero eligible trials have run. Verification claims depend on the trusted observers and bounded completion windows of each fixture. [Eight reproducible case studies](docs/case-records.md) · [Verification and release guide](docs/verification.md) · [Requirements matrix](docs/traceability.md)

The [research notes](docs/research.md) explain overlap with existing tools. See the [security policy](SECURITY.md) for reporting issues and the [contribution guide](CONTRIBUTING.md) for local setup.

## License

OriginWarrant is distributed under the [Apache License 2.0](LICENSE).
