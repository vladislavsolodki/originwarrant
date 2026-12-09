# Changelog

## 1.0.0-rc.1

- Prepare the verified Chromium, Electron, and agent-driven contract workflows for maintainer review.
- Preserve the HTTPS authorization boundary cases, scoped evidence, saved-evidence replay, and runtime reproduction.
- Defer the original 20 deliberately weakened security-control trials by maintainer decision. The live comparison records eight detected legitimate-operation regressions and one correctly inconclusive collector fault. Eligible weakened-control trials total zero.

## 0.3.1 development preview

- Added HTTPS checks for first-party requests without a session or current approval and for native Chromium write preflights from two separate origins.
- Kept a single independent synthetic account journal for the protected write and agent lifecycle cases.

## 0.3.0 development preview

- Added optional trusted scope validation for the complete contract and scenario in a live verification. Version 1 and version 2 saved evidence still replay through the existing API and CLI.
- Added server-receipt lifecycle cases covering revocation, expiration, session invalidation, and document replacement at the protected commit boundary.
- Verified Chromium's native Sanitizer with inert structural markup, browser Fetch Metadata policy decisions, and Strict cookie behavior through a cross-site-initiated redirect.
- Expanded offline classification, live Chromium and Electron regression measurement, runtime reproducibility, and the case-study index.

## 0.2.0 development preview

- Added execution-bound evidence, cleanup checks, and replay for both evidence versions.
- Added sandboxed Chromium HTTPS tests across three local origins and two sites, with fixed browser-task authorization and server-side effect verification.
- Added Electron session, navigation, permission, and per-instance native journal verification.
- Added working-tree runtime capture and reproduction, restrictive live control comparisons, and an independent defensive source review.

## 0.1.0 development preview

- Typed contracts, versioned observation records, and explicit verification verdicts.
- In-memory grant lifecycle, deterministic reference scenarios, and replayable evidence.
- Chromium session regression checks and sandboxed Electron WebContentsView reference lab.
- Command-line evaluation with JSON, JUnit, and SARIF output.
