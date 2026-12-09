# OriginWarrant 1.0.0-rc.1

OriginWarrant verifies application-specific browser security contracts by comparing an authorized operation with independently observed effects. The TypeScript API supports execution-bound evidence and scoped evaluation. The CLI validates and replays saved evidence with JSON, JUnit, or SARIF output.

The verified Linux lab covers 47 Chromium scenarios and eight Electron WebContentsView scenarios. The Chromium count includes 13 deterministic agent scenarios. The HTTPS reference contract observes one approved commit and no commit when revocation, session invalidation, document replacement, or expiration occurs after server receipt.

The controlled live comparison records eight legitimate-operation regressions and one correctly inconclusive collector fault. The maintainer deferred the original requirement for deliberately weakened controls. Zero eligible weakened-control trials have run. The verified request policy is the reference fixture's first-party-only write policy.

The package requires Node.js 26.14.0 or a later Node.js 26 release. Runtime reproduction uses the repository checkout and pinned Linux browser fixtures.
