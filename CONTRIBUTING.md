# Contributing

Use Node.js 26.15.0, npm 12.2.3, pnpm 12.28.0, and OpenSSL 3 to match the verification toolchain. Install dependencies with `pnpm install --frozen-lockfile`, and install the pinned Playwright Chromium with `pnpm exec playwright install chromium`. On Linux, run Electron in a desktop session or use `xvfb-run -a`.

Run `pnpm build` before integration tests. Run `pnpm verify` for the local quality suite. The [verification guide](docs/verification.md) covers coverage collection, the local analysis server, and package validation.

Use focused tests with observable outcomes. For contract changes, verify legitimate behavior, denied behavior, and incomplete evidence. Preserve provenance and bounded observation windows when adding observers. For lifecycle changes, document what invalidates a grant and how the effect boundary rechecks it.

Record and reproduce fixed browser scenarios with `scripts/runtime.mjs`. Write records to `.verification/` so they stay outside the source fingerprint. Use the same source and toolchain for reproduction. [Runtime verification guide](docs/verification.md)
