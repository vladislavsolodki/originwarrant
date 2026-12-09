# Security policy

Report vulnerabilities privately through the repository’s GitHub security reporting form when available. Include the affected revision, trust boundary, expected and actual effects, and sanitized reproduction evidence. Avoid including real credentials or customer data.

The development preview assumes a trusted harness, authenticated provenance, an isolated resource, and a defined completion window. Grant state must come from the trusted application. Use only synthetic accounts, resources, and effects in the reference lab. Keep private evidence outside tracked files and publishing artifacts.

Use version 2 for new evidence producers. Correlation IDs bind records to an expected run and scenario. Supply an independently held contract and scenario for current verification. Collector authenticity depends on the system that supplies the records. The HTTPS fixture uses a temporary key pinned only in its test Chromium process, fixed loopback hosts, and an isolated browser context for each scenario.
