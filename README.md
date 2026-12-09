# OriginWarrant

OriginWarrant is a TypeScript library and command-line tool for testing whether a browser-based operation had the effect your application allows.

Suppose your app lets a user increment a counter while they have approval. Your test should establish that an approved request changes the counter once and that a request after revocation leaves it unchanged. An HTTP response saying “denied” does not establish what happened to the counter. OriginWarrant checks a record of the attempted operation and changes observed at the counter itself.

## Run your first check

Use Node.js 26.14.0 or a later Node.js 26 release. The built-in demos use simulated evidence, so you can run them without setting up a browser or an application.

```sh
git clone https://github.com/vladislavsolodki/originwarrant.git
cd originwarrant
npm exec --yes --package=pnpm@12.28.0 -- pnpm install --frozen-lockfile
npm exec --yes --package=pnpm@12.28.0 -- pnpm build

mkdir -p .verification/quickstart
node dist/cli.js demo approved > .verification/quickstart/approved.json
node dist/cli.js verify .verification/quickstart/approved.json
node dist/cli.js demo revocation > .verification/quickstart/revoked.json
node dist/cli.js replay .verification/quickstart/revoked.json
```

Both evaluations print a result with `"verdict": "PASS"`. The approval example records one increment. The revocation example records zero. `demo` writes evidence, `verify` evaluates it, and `replay` re-evaluates it later without contacting an application. Run `node dist/cli.js demo` by itself for a summary of all built-in scenarios.

To use a packaged release, download the npm archive into your project directory and run the installed command. [GitHub releases](https://github.com/vladislavsolodki/originwarrant/releases)

```sh
npm install ./originwarrant-1.0.0.tgz
npx originwarrant demo approved > approved.json
npx originwarrant verify approved.json
```

## Use OriginWarrant in your own test

1. **Define the rule and scenario.** Name the resource and operation, then say whether the operation should change the resource. One counter rule can have separate scenarios for approval and revocation.
2. **Collect the evidence.** Use `runBoundContract` with a collector you control. Record that the operation was sent and observe changes from a trusted source, such as a test database journal. Close the observation window after the operation has settled so the verifier can distinguish zero changes from an incomplete record.
3. **Evaluate the result.** Call `verifyObservation`. For a live run, supply the execution ID, contract, and scenario from your test harness so the result applies to the operation you intended to test.

A `PASS` establishes the expected effect within the observed window. A `FAIL` establishes that the effect differed from the expectation. `INCONCLUSIVE` means a required part of the evidence was missing or incomplete. Use `originwarrant validate <file>` to check the shape of an evidence file. The CLI and the `originwarrant/report` export can produce JUnit and SARIF for CI. [Evidence API and verdicts](docs/evidence.md)

With the package installed, save the [bound counter example](examples/bound-counter.mjs) in your project and run `node bound-counter.mjs > bound.json`. This TypeScript snippet reads and evaluates the saved record:

```ts
import { readFileSync } from "node:fs";
import { boundInputSchema, verifyObservation } from "originwarrant";

const evidence = boundInputSchema.parse(JSON.parse(readFileSync("bound.json", "utf8")));
const result = verifyObservation(evidence);
console.log(result.verdict);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
```

## Explore the reference labs

The repository includes real browser and Electron tests you can use as examples for your own collectors. On Linux, the 1.0.0 suite exercises 47 sandboxed Chromium scenarios and eight sandboxed Electron scenarios. It covers browser origin and session boundaries, HTTPS writes authorized at the point of commit, and approval-gated Electron IPC. The repository runner captures and reproduces these scenarios in the lab. [Setup and verification commands](docs/verification.md) · [Case studies](docs/case-records.md)

Results depend on your collectors and the observation windows they record. The reference labs cover Linux Chromium and Electron. Deliberate security-control mutation evaluation remains deferred with zero eligible trials. The live comparison measured eight legitimate-operation regressions and one inconclusive collector fault. [Architecture and threat model](docs/architecture.md) · [Requirements matrix](docs/traceability.md)

See the [1.0.0 release notes](docs/release-notes-1.0.0.md), [research notes](docs/research.md), [security policy](SECURITY.md), and [contribution guide](CONTRIBUTING.md).

## License

OriginWarrant is distributed under the [Apache License 2.0](LICENSE).
