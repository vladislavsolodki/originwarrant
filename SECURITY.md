# Security policy

Report suspected vulnerabilities through GitHub’s private vulnerability reporting form. Include the affected version or commit, the trust boundary, the expected and observed effects, and sanitized reproduction evidence. Keep credentials, customer data, and private recordings out of the report. [Report a vulnerability privately](https://github.com/vladislavsolodki/originwarrant/security/advisories/new)

## Security model

OriginWarrant 1.0.0 assumes a trusted harness, authenticated provenance, an isolated resource, and a defined completion window. Obtain grant state from the trusted application. Use synthetic accounts, resources, and effects in the reference lab.

Use version 2 for new evidence producers. Correlation IDs bind the evidence to an execution and scenario. For a live check, supply the independently held execution ID, contract, and scenario. Collector authenticity depends on how the harness obtains the records. The HTTPS fixture uses fixed loopback hosts, an isolated browser context per scenario, and a temporary certificate’s public key pinned in the test Chromium process. [Architecture and threat model](docs/architecture.md)
