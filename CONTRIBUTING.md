# Contributing

## Set up the repository

Use Node.js 26.15.0, npm 12.2.3, pnpm 12.28.0, and OpenSSL 3 to match the verification toolchain.

```sh
git clone https://github.com/vladislavsolodki/originwarrant.git
cd originwarrant
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm exec install-electron
pnpm build
```

Run Electron in a graphical Linux session or prefix the test command with `xvfb-run -a`. The CLI examples in the README use the published package and need only Node.js. [Verification guide](docs/verification.md)

## Verify a change

Run `pnpm verify` and `node scripts/complexity.mjs`. For contract changes, check legitimate behavior, denied behavior, and incomplete evidence. Preserve provenance and bounded observation windows when adding observers. For lifecycle changes, document what invalidates a grant and how the effect boundary rechecks it.

Write runtime captures to `.verification/` so they stay outside the source fingerprint. Use the same source and toolchain for reproduction. [Runtime verification guide](docs/verification.md)
