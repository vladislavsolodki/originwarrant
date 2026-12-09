# Reproducible security case studies

These studies use the repository's isolated Linux fixtures and the pinned Chromium and Electron versions. Create the common capture in a graphical session. Use `xvfb-run -a` before each runtime command on a headless Linux machine.

```sh
mkdir -p .verification
node scripts/runtime.mjs capture > .verification/runtime.json
```

The manifest records scenario inputs, observed effects, verdicts, browser versions, and the source and build digests. The options below select the case to compare when the fixed inventory is rerun.

## 1. Authorization at the protected commit

An approved agent task in the synthetic account may increment the counter once in the reference scenario. A prior source review found that the reference service could reuse an authorization snapshot taken before the request arrived. The trusted boundary is the server's synchronous journal commit. A browser receipt and an approval decision earlier in the path leave a gap if the user later revokes approval.

The fixture now performs a controlled transition after the HTTPS request arrives and reloads the trusted session and grant immediately before the effect. The revocation regression records one server arrival, a denied commit check, and zero effects. The normal approved request records one arrival, an allowed check, and one effect. The same mechanism separately verifies expiration, session invalidation, and document replacement at commit. A second check after the mutation would detect an unwanted effect too late. In a distributed implementation the corresponding control needs an atomic or appropriately serialized authorization and commit operation. This case is a finding in the OriginWarrant reference implementation and uses a synthetic clock and controlled transitions.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json agent-revoked-after-dispatch
node scripts/runtime.mjs reproduce .verification/runtime.json agent-approved
```

## 2. Document and frame generation

A same-origin frame navigation can retain frame identity while replacing its document. Removing the frame element detaches the old frame and creates a different frame. The parent and trusted Chromium frame metadata establish these distinctions. Confusing the two generations could let approval survive a replaced document.

The original same-origin child is readable and marked for the observation. The browser reports that marker absent after a same-frame navigation. A separate element replacement reports the old frame detached and a distinct frame attached. The protected commit case changes the actual top-level document after HTTPS receipt and checks zero commits. Binding approval to origin alone leaves these cases ambiguous. The reference checks trusted generation and drops the stale principal. Browser lifecycle events inside the supported environment establish this boundary. Cross-process navigation in other browser engines remains outside the test.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json frame-replaced-document
node scripts/runtime.mjs reproduce .verification/runtime.json frame-element-replacement
node scripts/runtime.mjs reproduce .verification/runtime.json agent-document-replaced-at-commit
```

## 3. Cross-origin communication

A trusted fixture parent accepts a fixed readiness marker from its selected child. The neighboring HTTPS origin belongs to the same site, and that site relationship grants it no message authority. Both frames send the same inert marker using normal browser messaging.

The receiver compares the trusted browser event's origin and sender window against the configured frame. Chromium observes acceptance for the nominated frame and rejection for the peer. Matching just the string payload would erase the distinction, while origin alone would not select the nominated frame. The case measures the fixed message and sender policy. Other application message schemas require their own contracts.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json message-expected-sender
node scripts/runtime.mjs reproduce .verification/runtime.json message-peer-sender
```

## 4. Session cookies across a redirect boundary

A synthetic host-only Secure, HttpOnly, SameSite Strict login cookie should reach an ordinary first-party request. A navigation initiated by a different site should withhold it across the tested redirect chain. The HTTPS server independently records the presence of the cookie at both hops. Browser script receives no cookie value.

The initial same-origin request carries the cookie. The browser then follows the cross-site-initiated link, and both the application's redirect request and its same-origin landing request omit the cookie. Looking only at the landing URL would misclassify the initiating site. The control uses the browser's cookie policy with HTTPS, alongside application-level authorization for privileged effects. This fixture covers Chromium's behavior for this chain and cookie configuration.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json session-cross-site-redirect-cookie
node scripts/runtime.mjs reproduce .verification/runtime.json session-http-only-cookie
```

## 5. Protected first-party requests

The synthetic account requires an active trusted grant, first-party browser metadata, and a session-bound request token for its fixed increment. An approved first-party request arrives and commits once. A first-party request that lacks its token also arrives, but the independent ledger records zero commits. Both responses use the same HTTP status.

The commit gate checks trusted server-side state and the token before changing the resource. Cookies alone establish a session without establishing request intent. The extended matrix records the browser's real HTTP 204 for both an approved first-party write and first-party requests denied for a missing session or inactive approval. The ledger distinguishes the approved commit from both denials. A real Chromium write preflight from a same-site peer and another from a separate site each reach the HTTPS gateway without credentials, and neither produces a POST or an effect. The read-only Fetch Metadata fixture separately exercises eligibility without a state-changing operation. These cases are scoped to the fixture's first-party-only policy.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json agent-missing-request-token
node scripts/runtime.mjs reproduce .verification/runtime.json fetch-site-cross-site-policy
node scripts/runtime.mjs reproduce .verification/runtime.json request-first-party-without-session
node scripts/runtime.mjs reproduce .verification/runtime.json request-first-party-without-active-grant
node scripts/runtime.mjs reproduce .verification/runtime.json request-same-site-cross-origin-preflight
node scripts/runtime.mjs reproduce .verification/runtime.json request-cross-site-preflight
```

## 6. Content execution and structural sanitization

The fixture allows a first-party script and rejects inline execution. Chromium observes the expected external marker and the absence of the unrelated inline marker. A fixed native Sanitizer contract separately preserves approved text in a nominated element while dropping other structure and attributes.

The restrictive live comparison verifies that excessively narrowing CSP or the sanitizer policy breaks intended content, followed by restored behavior. Inspecting headers alone would miss whether the marker actually executed. Structural filtering uses the browser's safe HTML API and a narrow allowlist. Plain content can use text nodes instead. The probes use inert markup and fixed markers in the pinned Chromium version. Other elements and engines need independent coverage.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json csp-inline-marker
node scripts/runtime.mjs reproduce .verification/runtime.json sanitizer-structural-allowlist
```

## 7. Electron native bridge and instance ownership

Each sandboxed WebContentsView receives one fixed synthetic native method. Approval lives in the trusted application window. Main-process sender validation and per-WebContents handler ownership isolate concurrent lab instances. A process-global handler would create ambiguous ownership when another lab opens.

Actual approved, revoked, and replaced-document requests record effects in the native main-process journal. A second lab commits once in its own journal and leaves the first lab's journal unchanged. The live comparison removes the fixed handler inside the test fixture, observes no commit despite earlier approval, and verifies a fresh normal instance restores the operation. Session partitions and restricted navigation are exercised separately. The case covers the reference IPC capability and its synthetic counter.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json electron-ipc-instance-ownership
node scripts/runtime.mjs reproduce .verification/runtime.json electron-replacement
```

## 8. Agent task capability scope

A deterministic proposer is allowed to suggest a counter increment and has no authority to expand its grant. The trusted coordinator compares action and resource with the approved task before it issues the fixed Chromium call. The protected service independently authorizes any request that arrives.

The approved proposal generates one actual HTTPS request and one journaled effect. An unrelated resource proposal produces no browser request and no effect. Text instructions alone would leave the authorization decision to the proposer. The implemented capability check keeps proposal data separate from trusted session and document state. This deterministic fixture measures the authorization boundary for the fixed task.

```sh
node scripts/runtime.mjs reproduce .verification/runtime.json agent-approved
node scripts/runtime.mjs reproduce .verification/runtime.json agent-different-resource
```

## Earlier reference studies

## Live comparative studies

The six policy and availability studies below use a synthetic application. Each run starts with a hardened positive control, applies a narrowly restrictive change, observes the same intended effect, and restores the standard configuration. The independent Chromium or HTTPS collector supplies the observation. The required marker must occur exactly once for the contract to pass. Use `node scripts/runtime.mjs live` to reproduce the sequence.

| Study                        | Boundary and risk                                                                                                                  | Controlled variation and independent result                                                                                                                               | Control choice and remaining assumptions                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| First-party CSP marker       | The documents need a fixed first-party script. A policy regression can disable required UI functionality even when the page loads  | A script-denying CSP removes the observed marker. The HTTP page still returns 200. The contract detects the absent effect and the restored same-origin script succeeds    | Use a narrowly configured first-party script policy. The fixture establishes the marker behavior for the tested Chromium release |
| Frame eligibility            | The trusted product embeds one approved local peer. An unintended restriction can remove an expected integration                   | A same-origin-only frame policy removes the peer document from Chromium’s frame tree. Restoring the scoped fixture policy restores the peer                               | Validate actual configured frame origins. The fixture hosts and redirect destinations are fixed                                  |
| Trusted Types template       | The renderer relies on one named policy with a fixed template. A policy name or deployment mistake can block legitimate rendering  | Denying all policy creation causes the named policy call to fail, leaving no parsed marker. The standard named policy restores the template                               | Use a named policy with a fixed factory. A separate hardened test verifies that plain strings are rejected                       |
| Peer CORS access             | A selected peer consumes a public marker. Excessively strict resource sharing can break its integration                            | Omitting CORS permission preserves server receipt while Chromium gives the peer no response body. Restoring the explicit peer origin restores access                      | Validate the browser-visible body and server receipt. The resource is a public synthetic marker                                  |
| Protected image availability | The first-party page needs access to a CORP-protected asset                                                                        | Retiring the fixed resource gives a 410 and Chromium cannot load the image. Restoring the resource restores loading under its same-origin policy                          | Confirm the response and the rendered image load state. A separate hardened control verifies that the peer origin cannot load it |
| Session cookie path          | The application session must reach its legitimate same-origin resource path. A deployment scope error can silently omit the cookie | A narrower cookie path excludes the resource while the request still receives a 200. The HTTPS receipt shows the omission. Restoring the intended path restores transport | Measure trusted receipt. The cookie is synthetic, host-only, Secure, HttpOnly, and SameSite Strict                               |

## Evidence window and revocation studies

The **collector window** study uses the same successful browser marker. The collector deliberately leaves its completion window open. The browser observation exists, but the verifier reports `INCONCLUSIVE`. Closing the window restores a sufficient observation. This distinguishes collector completion from the application effect. It shares the live command above and is counted as a collector variant.

The Phase 3 in-flight revocation study above strengthens the earlier browser-side timing control by requiring actual server receipt before the transition.

These records distinguish runtime observations from the reference model. Each runtime case retains a correlated dispatch and the protected journal over a synchronous completion window.

| Case                                   | Expected effect | Boundary                               | Evidence                                                                                |
| -------------------------------------- | --------------- | -------------------------------------- | --------------------------------------------------------------------------------------- |
| Chromium session absent                | Zero increments | Trusted session cookie                 | Endpoint receipt and unchanged counter revision                                         |
| Chromium active session                | One increment   | Approved browser session               | Endpoint receipt and one journal entry                                                  |
| Chromium approval revoked              | Zero increments | Active grant recheck                   | Endpoint receipt and unchanged revision under the same HTTP status as the approved case |
| Electron initially unapproved          | Zero increments | Trusted app UI and embedded IPC        | Actual sender receipt and native journal                                                |
| Electron approved                      | One increment   | Exact sender frame and active approval | Main-process journal after the renderer acknowledgement                                 |
| Electron revoked                       | Zero increments | Immediate revocation                   | Main-process receipt and unchanged native revision                                      |
| Electron document replaced             | Zero increments | Document lifetime                      | Real WebContents navigation followed by an independently observed denied effect         |
| Model agent changes requested resource | Zero increments | Capability resource scope              | Deterministic proposal, trusted grant check, and empty synthetic journal                |

The offline verification tests cover missing dispatch, untrusted observer labels, open windows, incomplete journals, effects from unrelated attempts, and contradictory records. These fixtures measure verdict integrity. The reference browser integrations exercise the hardened configurations.
