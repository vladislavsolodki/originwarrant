# OriginWarrant engineering instructions

OriginWarrant verifies application-specific browser trust boundaries through trusted observation of bounded synthetic effects. Keep the domain, evidence schemas, and verifier independent of browsers, Electron, CLI, and AI providers.

- Build runtime identities from trusted application, browser, or server state. Check current authorization at the actual effect boundary. Keep dispatch receipts, protected resource journals, and application responses distinct.
- Require verified baseline, correlated dispatch, complete journal, and a closed window before passing. Add a regression test when changing these conditions or a verdict.
- Require execution and scenario binding on new collectors. Use an independently held contract and scenario when verifying current scope. Confirm cleanup independently of the effect window. Preserve replay of earlier evidence.
- Keep reference fixtures local, hardened, synthetic, and isolated. Use only bounded native effects. Preserve browser sandboxing and narrow Electron IPC.
- Keep runtime reproduction restricted to the repository's fixed test inventory. Bind records to the current source, build, and runtime. Keep offline evidence changes and live restrictive controls distinct.
- Pin current stable compatible dependencies and the package manager. Document relevant version, license, and security decisions.
- Run `pnpm verify` and `node scripts/complexity.mjs` before release verification. Collect real runtime coverage from the CLI, browser-side files, and Electron main, renderer, and preload processes. Keep the intended source inventory intact.
- Coverage must exceed 90% overall and per production file for applicable lines. Duplication must be below 1%. Cognitive complexity must be at most 15 per function. Keep findings and hotspots resolved through demonstrated fixes or documented review. Analyzer suppression and artificial coverage are prohibited.
- Use the existing OriginWarrant SonarQube project and confirm its explicit PublicProjects gate association. Verify the submitted server analysis and independently check the final metrics. Keep credentials and machine-specific records outside tracked content.
- Document API, scenario, and evidence changes beside the relevant behavior. Verify packaged files and a clean consumer install. Commits, pushes, tags, and publication require explicit authorization.
