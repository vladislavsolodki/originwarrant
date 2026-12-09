# Verification and release

## Local commands

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm verify
node scripts/complexity.mjs
mkdir -p .verification
node scripts/benchmark.mjs > .verification/evidence-benchmark.json
xvfb-run -a node scripts/runtime.mjs capture > .verification/runtime.json
xvfb-run -a node scripts/runtime.mjs reproduce .verification/runtime.json agent-revoked-after-dispatch
xvfb-run -a node scripts/runtime.mjs live > .verification/live.json
xvfb-run -a node scripts/runtime.mjs benchmark .verification/runtime.json
```

Run the Electron suite with a graphical session on Linux or use `xvfb-run -a pnpm verify`. To start the reference lab after building, use `env -u ELECTRON_RUN_AS_NODE pnpm exec electron lab/open.mjs` on Linux. Click **Approve** in the trusted window and **Increment counter** in the embedded document. Clicking **Revoke** clears approval. The Electron integration observes main-process effects independently of the visible status.

The quality command checks formatting, TypeScript, ESLint, production build, tests, coverage, and dependency advisories. The coverage runner audits the runtime inventory, collects actual Node and Chromium profiler observations, maps the CLI through its source map, and merges only the runtime paths that have a dedicated subprocess measurement. Coverage measures executable statements. The HTML and CSS carry no embedded application logic.

The evaluation has three separate commands. `scripts/benchmark.mjs` classifies intact, incomplete, invalid, contradictory, and stale saved records. `scripts/runtime.mjs live` evaluates normal Chromium and Electron behavior, restrictive runtime variations, and restored behavior. It records incomplete collector evidence separately. The HTTP-status baseline includes only cases in which the matched response status was visible in both phases. Application-reported availability is sufficient for the withheld Electron handler case, while the independent native journal establishes whether any effect occurred.

`scripts/runtime.mjs benchmark` executes the Chromium and Electron inventory five times and compares each run with the captured scenario observations. It reports verdict and observation matches separately. Suite time includes browser launch and observation. The separate verification timing distribution covers agent and native-bridge record evaluation. Timings are excluded from equality checks.

Runtime capture requires a local checkout, OpenSSL, installed Playwright Chromium, and Electron on a graphical Linux session. The runner compiles the Electron counter module before the run, checks for source or runtime artifact changes, and records the browser versions, toolchain, test seed, and timeout. Reproduction requires the same source hash, build hash, platform, and runtime versions. It compares unique scenario IDs, inputs, verdicts, and relevant observations. Supplying an optional scenario ID selects the comparison result after the fixed suites execute. Keep output under an ignored directory to preserve the source fingerprint. The npm CLI's `replay` command evaluates saved evidence, while this repository's runner reproduces live state.

## Capability matrix

Phase 3 adds native Sanitizer structure and attribute filtering using inert markup, a read-only Fetch Metadata eligibility decision, cookie withholding across a cross-site-initiated redirect, and four post-arrival authorization transitions at the account commit. Each behavior uses the Chromium or server observation appropriate to the protected effect. [Reproducible case studies](case-records.md)

The targeted HTTPS matrix records ordinary first-party writes with and without a session and active approval. It also records Chromium's native write preflight from a same-site peer origin and a separate site. Both preflights arrive without credentials, advertise the pending POST, and receive a denial. No POST follows either preflight. The account journal reports zero effects for those rows. The preflight tests use browser-native networking without Playwright HTTP interception so the request sequence comes from Chromium. The fixtures use owned HTTPS pages, fixed loopback host mappings, and restrictive content policies.

The protected endpoint separately checks Origin, Fetch Metadata, the session, the request token, and the active grant before a commit. The tests cover the fixture's first-party-only write policy. Cross-origin integrations that intentionally authorize state changes require their own contracts.

| Environment                                                                                 | Exercised behavior                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js 26                                                                                  | Canonical-origin checking, authorization lifecycle model, deterministic proposals, evidence validation, deadlines, cancellation, reporting                                                                   |
| Playwright Chromium on Linux                                                                | Same-origin, same-site, cross-site, nested, replaced, and opaque document behavior. Fixed message authorizations, CSP, Trusted Types, cookie policies, Fetch Metadata, CORS, CORP, and redirect destinations |
| Browser task fixture on Chromium                                                            | Actual approved HTTPS increment and independently observed denials, including revocation after dispatch and before server commit                                                                             |
| Electron on Linux                                                                           | Sandbox, partition cookie isolation, blocked navigation and permissions, validated native IPC, document replacement, simultaneous lab instances, and startup failure                                         |
| Additional browser engines and operating systems                                            | Verification pending                                                                                                                                                                                         |
| End-to-end CSRF policy, full sanitization, and evolving network isolation mechanisms        | Dedicated behavioral coverage pending                                                                                                                                                                        |
| Arbitrary browser automation, provider-driven browsing, and intentionally weakened controls | Outside the preview capability set                                                                                                                                                                           |

## SonarQube

Set `SONAR_HOST_URL` and `SONAR_TOKEN` through the authorized local secret mechanism. Generate coverage first, then run:

```sh
sonar-scanner -Dsonar.qualitygate.wait=true
python3 scripts/verify-sonar.py .scannerwork/report-task.txt
```

The verifier binds measures to the exact submitted analysis, checks explicit association with PublicProjects, checks outstanding hotspots, and evaluates the strict thresholds independently. New-code metrics may be absent on the first revision. Retain the scanner result, server evidence, source hash manifest, runtime inventory, test result, coverage report, and benchmark together.

## Package and publication

Run `npm pack --ignore-scripts` after a successful build. Inspect the archive for the CLI, declarations, library exports, documentation, and license. Install the archive in an empty consumer directory, run the CLI examples, and compile a TypeScript import using both public entry points.

Version `1.0.0-rc.1` follows the revised acceptance scope. The maintainer deferred the original minimum of 20 deliberately weakened controls. Zero eligible trials have run. The live comparison records eight detected legitimate-operation regressions and one correctly inconclusive collector fault. The runtime, case-study, security review, reproducibility, and quality requirements remain applicable. [Requirements traceability](traceability.md)

### Maintainer release sequence

1. Review the working-tree inventory, case records, and package contents. Stage only reviewed source files, commit them on the candidate branch, push that branch, and open a PR to `main`.
2. Require the GitHub Actions check runs `verify` and `analysis` on `main`. Their workflow and job pairs are **Verify / verify** and **CodeQL / analysis**. Confirm the two checks pass on the candidate revision and inspect the six allowlisted verification artifacts.
3. After merge, confirm both workflows pass on the release revision. Compare its source manifest, security review, and exact SonarQube analysis. Verify the archive checksum before publishing.
4. To publish the candidate, tag that verified revision and use the npm `next` dist-tag. The checkout must contain the reviewed notes and the verified release archive must be available locally:

   ```sh
   git tag -a v1.0.0-rc.1 -m "OriginWarrant 1.0.0-rc.1"
   git push origin refs/tags/v1.0.0-rc.1
   npm publish .verification/release/package/originwarrant-1.0.0-rc.1.tgz --tag next --access public
   gh release create v1.0.0-rc.1 --verify-tag --prerelease --title "OriginWarrant 1.0.0-rc.1" --notes-file docs/release-notes-1.0.0-rc.1.md
   ```

5. In a clean consumer directory, run `npm install --save-exact originwarrant@1.0.0-rc.1` and verify both public exports, CLI replay, and the bound evidence example.
6. To promote the candidate, synchronize npm and SonarQube metadata for `1.0.0`, regenerate all local and hosted evidence on the final revision, and build and verify that revision's archive. Tag the verified revision `v1.0.0`, publish that archive to `latest`, create its GitHub release, then repeat the clean install using `originwarrant@1.0.0`.

All Git, npm registry, and GitHub release writes in this sequence are maintainer actions.
