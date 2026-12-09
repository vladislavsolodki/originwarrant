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

Version `1.0.0` follows the revised acceptance scope. The maintainer deferred the original minimum of 20 deliberately weakened controls. Zero eligible trials have run. The live comparison records eight detected legitimate-operation regressions and one correctly inconclusive collector fault. The runtime, case-study, security review, reproducibility, and quality requirements remain applicable. [Requirements traceability](traceability.md)

### Maintainer release sequence

1. Review the final verification manifest and the source changes, then commit the reviewed files and open a PR to `main`:

   ```sh
   git switch -c release/1.0.0
   git add -A -- CHANGELOG.md README.md package.json sonar-project.properties \
     docs/release-notes-1.0.0.md \
     docs/research.md docs/traceability.md docs/verification.md
   git diff --cached --check
   git commit -m "chore(release): promote OriginWarrant to 1.0.0"
   git push -u origin release/1.0.0
   gh pr create --base main --head release/1.0.0 --title "Release OriginWarrant 1.0.0" \
     --body-file docs/release-notes-1.0.0.md
   ```

2. After merge, wait for **Verify / verify** and **CodeQL / analysis** on the exact final commit on `main`. Inspect the verification artifacts. Run the following in a fresh shell from the repository root. The source and check comparisons must pass before signing or publishing:

   ```sh
   set -eu
   git switch main
   git pull --ff-only origin main
   release_sha=$(git rev-parse HEAD)
   artifacts="$PWD/.verification/stable-1.0.0"
   test -z "$(git status --porcelain)"

   for check in verify analysis; do
     result=$(gh api --method GET "repos/vladislavsolodki/originwarrant/commits/$release_sha/check-runs" \
       -f check_name="$check" --jq '.check_runs[0].conclusion')
     test "$result" = success
   done

   python3 - "$release_sha" "$artifacts/final-verification-manifest.json" <<'PY'
   import hashlib
   import json
   import subprocess
   import sys
   from pathlib import Path

   revision, manifest = sys.argv[1:]
   expected = {row["path"]: row["sha256"] for row in json.loads(Path(manifest).read_text())["source"]["files"]}
   paths = subprocess.check_output(["git", "ls-tree", "-rz", "--name-only", revision]).decode().split("\0")
   actual = {
       path: hashlib.sha256(subprocess.check_output(["git", "show", f"{revision}:{path}"])).hexdigest()
       for path in paths if path
   }
   if actual != expected:
       raise SystemExit("Release commit differs from the verified source inventory")
   PY

   (cd "$artifacts" && sha256sum --check SHA256SUMS)
   git tag -s v1.0.0 "$release_sha" -m "OriginWarrant 1.0.0"
   git verify-tag v1.0.0
   git push origin refs/tags/v1.0.0
   npm publish "$artifacts/originwarrant-1.0.0.tgz" --tag latest --access public
   gh release create v1.0.0 "$artifacts/originwarrant-1.0.0.tgz" "$artifacts/SHA256SUMS" \
     "$artifacts/final-verification-manifest.json" --verify-tag --latest \
     --title "OriginWarrant 1.0.0" --notes-file docs/release-notes-1.0.0.md
   ```

3. Verify the registry integrity, dist-tag, GitHub release, and clean install:

   ```sh
   set -eu
   artifacts="$PWD/.verification/stable-1.0.0"
   expected_integrity="sha512-$(openssl dgst -sha512 -binary "$artifacts/originwarrant-1.0.0.tgz" | openssl base64 -A)"
   test "$(npm view originwarrant@1.0.0 dist.integrity)" = "$expected_integrity"
   test "$(npm view originwarrant dist-tags.latest)" = 1.0.0
   gh release view v1.0.0 --json tagName,isDraft,isPrerelease,assets
   consumer=$(mktemp -d)
   cp examples/bound-counter.mjs "$consumer/"
   cd "$consumer"
   npm install --ignore-scripts --save-exact originwarrant@1.0.0
   node --input-type=module -e 'await import("originwarrant"); await import("originwarrant/report")'
   node_modules/.bin/originwarrant demo revocation > evidence.json
   node_modules/.bin/originwarrant replay evidence.json
   node bound-counter.mjs > bound.json
   node_modules/.bin/originwarrant verify bound.json
   ```

All Git, npm registry, and GitHub release writes in this sequence are maintainer actions.
