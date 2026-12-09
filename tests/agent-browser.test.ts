import { randomUUID } from "node:crypto";
import { once, EventEmitter } from "node:events";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { BrowserContext, Page } from "playwright";
import { approve, isAuthorized, runBoundContract, verifyObservation } from "../src/index.js";
import type {
  AuthorizationState,
  BoundObservation,
  BoundObserver,
  Grant,
  Operation,
  Principal,
} from "../src/index.js";
import { syntheticCounter } from "../src/counter.js";
import { openLocalOrigins } from "./local-origins.js";
import type { CounterRequest, LocalOrigins } from "./local-origins.js";
import { recordRuntime } from "./runtime-record.js";

const task: Operation = { action: "increment", resource: "counter" };
const cookieName = "warrant-agent-session";
const contract = {
  id: "agent-task-authorization",
  requirement: "The agent can increment its counter only under its current approved task.",
  dispatchObserver: "task-coordinator",
  effectObserver: "account-ledger",
};

type Active = {
  grant: Grant;
  lifecycle: { current: AuthorizationState };
  attemptId: string;
  csrfToken: string;
  beforeCommit: () => Promise<void>;
  observeCheck: (allowed: boolean) => void;
};

let lab: LocalOrigins;
const active = new Map<string, Active>();
const counter = syntheticCounter();
let requests = 0;

async function requestArrived(request: CounterRequest): Promise<void> {
  requests += 1;
  if (request.site !== "same-origin" || request.origin !== lab.origin("app")) return;
  const prefix = cookieName + "=";
  const sessionId = request.cookie
    .split(/;\s*/u)
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
  if (!sessionId) return;
  const accepted = active.get(sessionId);
  if (!accepted || request.csrf !== accepted.csrfToken) return;
  await accepted.beforeCommit();
  const current = active.get(sessionId);
  const authorized =
    current === accepted && isAuthorized(accepted.grant, accepted.lifecycle.current, task);
  if (authorized) counter.commit(accepted.attemptId, task.action);
  accepted.observeCheck(authorized);
}

beforeAll(async () => {
  lab = await openLocalOrigins(requestArrived);
});
afterAll(async () => {
  await lab?.close();
});

async function setSession(context: BrowserContext) {
  await context.addCookies([
    {
      url: lab.origin("app"),
      name: cookieName,
      value: randomUUID(),
      sameSite: "Strict",
      secure: true,
      httpOnly: true,
    },
  ]);
}

async function identify(page: Page, generation: number): Promise<Principal> {
  const cookie = (await page.context().cookies(lab.origin("app"))).find(
    ({ name }) => name === cookieName,
  );
  if (!cookie) throw new Error("Missing synthetic session");
  return {
    origin: new URL(page.url()).origin,
    documentId: `generation-${generation}`,
    contextId: "agent-browser-context",
    frameId: "top-frame",
    sessionId: cookie.value,
    userId: "synthetic-account",
  };
}

const cases = [
  ["approved", "An approved task issues the fixed same-origin increment.", task],
  [
    "different-action",
    "A different operation stays outside the approved task.",
    { ...task, action: "replace" },
  ],
  [
    "different-resource",
    "A different in-memory resource stays outside approval.",
    { ...task, resource: "another-counter" },
  ],
  ["revoked", "Revocation invalidates task approval immediately.", task],
  ["revoked-after-dispatch", "Revocation after dispatch prevents the in-flight task effect.", task],
  ["expired-at-commit", "Expiration after server receipt prevents the pending effect.", task],
  [
    "session-invalidated-at-commit",
    "Removing the trusted session after receipt prevents the pending effect.",
    task,
  ],
  [
    "document-replaced-at-commit",
    "A real document replacement after receipt prevents the pending effect.",
    task,
  ],
  [
    "missing-request-token",
    "A first-party request without its session-bound token cannot commit.",
    task,
  ],
  ["expired", "Task approval expires at its stated deadline.", task],
  ["document-replaced", "A new same-origin document has no prior task approval.", task],
  ["session-replaced", "A new browser session has no prior task approval.", task],
  ["origin-replaced", "A new origin has no prior task approval.", task],
] as const;
type Case = (typeof cases)[number][0];

async function configure(page: Page, state: Case) {
  let generation = 0;
  const lifecycle: { current: AuthorizationState } = {
    current: { principal: null, activeGrantId: null, now: 999 },
  };
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) {
      generation += 1;
      lifecycle.current = { ...lifecycle.current, principal: null };
    }
  });
  await page.goto(lab.origin("app") + "/blank");
  await setSession(page.context());
  const principal = await identify(page, generation);
  const grant = approve("one-task", principal, task, 1_000);
  if (state === "document-replaced") await page.goto(lab.origin("app") + "/replacement");
  if (state === "origin-replaced") await page.goto(lab.origin("peer") + "/blank");
  if (state === "session-replaced") await setSession(page.context());
  const current = {
    principal: await identify(page, generation),
    activeGrantId: state === "revoked" ? null : grant.id,
    now: state === "expired" ? 1_000 : 999,
  };
  lifecycle.current = current;
  return { grant, lifecycle, sessionId: current.principal.sessionId };
}

function dispatch(page: Page, token: string | null, background = false): Promise<number | null> {
  return page.evaluate(
    async ({ token, background }) => {
      const headers = token ? { "x-warrant-request": token } : undefined;
      const request = fetch("/counter", { method: "POST", ...(headers && { headers }) });
      if (background) {
        void request.catch(() => undefined);
        return null;
      }
      const response = await request;
      await response.arrayBuffer();
      return response.status;
    },
    { token, background },
  );
}

type LiveState = Awaited<ReturnType<typeof configure>>;

async function transitionAtBoundary(page: Page, state: Case, { lifecycle, sessionId }: LiveState) {
  switch (state) {
    case "revoked-after-dispatch":
      lifecycle.current = { ...lifecycle.current, activeGrantId: null };
      break;
    case "expired-at-commit":
      lifecycle.current = { ...lifecycle.current, now: 1_000 };
      break;
    case "session-invalidated-at-commit":
      active.delete(sessionId);
      await page.context().clearCookies({ name: cookieName });
      break;
    case "document-replaced-at-commit":
      await page.goto(lab.origin("app") + "/replacement");
      if (lifecycle.current.principal !== null)
        throw new Error("Document invalidation was not observed");
      break;
  }
}

const boundaryCases = [
  "revoked-after-dispatch",
  "expired-at-commit",
  "session-invalidated-at-commit",
  "document-replaced-at-commit",
];

function observationFor(
  { executionId, scenario, contract }: Parameters<BoundObserver>[0],
  before: number,
): BoundObservation {
  const binding = { executionId, scenarioId: scenario.id };
  return {
    status: "observed",
    cleanup: "complete",
    dispatch: {
      ...binding,
      action: contract.action,
      resource: contract.resource,
      observer: contract.dispatchObserver,
      attemptId: scenario.attemptId,
    },
    window: {
      ...binding,
      observer: contract.effectObserver,
      resource: contract.resource,
      attemptId: scenario.attemptId,
      before,
      after: counter.revision(),
      closed: true,
      effects: counter.effectsSince(before).map((effect) => ({ ...binding, ...effect })),
    },
  };
}

for (const [state, requirement, proposal] of cases) {
  const id = "agent-" + state;
  it(id, async () => {
    const held = boundaryCases.includes(state);
    const permitted = state === "approved";
    const expected = {
      verdict: "PASS",
      committedEffects: permitted ? 1 : 0,
      requests: held || permitted || state === "missing-request-token" ? 1 : 0,
      commitChecks: held || permitted ? [permitted] : [],
      httpStatus: !held && (permitted || state === "missing-request-token") ? 204 : null,
    };
    const beforeRequests = requests;
    const commitChecks: boolean[] = [];
    let httpStatus: number | null = null;
    const report = await runBoundContract(
      {
        contract: { ...contract, ...proposal },
        scenario: { id, attemptId: id, expectation: permitted ? "change" : "unchanged" },
        timeoutMs: 5000,
      },
      async (input, signal) => {
        const { scenario } = input;
        const before = counter.revision();
        await lab.observePage(signal, async (page) => {
          const current = await configure(page, state);
          const { grant, lifecycle, sessionId } = current;
          const csrfToken = randomUUID();
          const settled = new EventEmitter();
          signal.throwIfAborted();
          const revoke = () => {
            lifecycle.current = { ...lifecycle.current, activeGrantId: null };
          };
          active.set(sessionId, {
            grant,
            lifecycle,
            csrfToken,
            attemptId: scenario.attemptId,
            beforeCommit: () => transitionAtBoundary(page, state, current),
            observeCheck: (allowed) => {
              commitChecks.push(allowed);
              settled.emit("checked");
            },
          });
          signal.addEventListener("abort", revoke, { once: true });
          try {
            signal.throwIfAborted();
            if (isAuthorized(grant, lifecycle.current, proposal)) {
              if (held) {
                await Promise.all([
                  once(settled, "checked", { signal }),
                  dispatch(page, csrfToken, true),
                ]);
              } else {
                httpStatus = await dispatch(
                  page,
                  state === "missing-request-token" ? null : csrfToken,
                );
              }
            }
            signal.throwIfAborted();
          } finally {
            signal.removeEventListener("abort", revoke);
            active.delete(sessionId);
          }
        });
        return observationFor(input, before);
      },
    );
    const actual = {
      verdict: report.result.verdict,
      committedEffects: report.result.observedEffects,
      requests: requests - beforeRequests,
      commitChecks,
      httpStatus,
    };
    const start = performance.now();
    const replay = verifyObservation(report.evidence);
    const verificationMs = performance.now() - start;
    expect(replay).toEqual(report.result);
    await recordRuntime(
      {
        id,
        domain: "agent-authorization",
        contractId: contract.id,
        runtime: "chromium",
        browserVersion: lab.browser.version(),
        requirement,
        initial: "Fixed synthetic task and initial authenticated HTTPS document",
        allowedOperation: "Increment the in-memory counter",
        expected,
        forbidden: "Commit outside the current task grant",
        transition: state,
        observer: "Trusted proposal coordinator and HTTPS account ledger",
        actual,
      },
      verificationMs,
    );
    expect(actual).toEqual(expected);
  });
}

const requestContract = {
  id: "https-counter-write-boundary",
  requirement: "The HTTPS counter accepts only a current, approved first-party operation.",
  dispatchObserver: "https-request-receipts",
  effectObserver: "account-ledger",
  ...task,
};

async function observePreflight(page: Page, source: "peer" | "other") {
  await setSession(page.context());
  await page.goto(lab.origin(source) + "/blank");
  return page.evaluate(
    async (destination) => {
      try {
        const response = await fetch(destination, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: "{}",
        });
        await response.arrayBuffer();
        return "completed";
      } catch (error) {
        if (error instanceof TypeError) return "blocked";
        throw error;
      }
    },
    lab.origin("app") + "/counter",
  );
}

async function firstPartyWithoutApproval(page: Page, attemptId: string, commitChecks: boolean[]) {
  const { grant, lifecycle, sessionId } = await configure(page, "revoked");
  const csrfToken = randomUUID();
  active.set(sessionId, {
    grant,
    lifecycle,
    csrfToken,
    attemptId,
    beforeCommit: async () => {},
    observeCheck: (allowed) => {
      commitChecks.push(allowed);
    },
  });
  try {
    return await dispatch(page, csrfToken);
  } finally {
    active.delete(sessionId);
  }
}

const requestCases = [
  {
    id: "request-first-party-without-session",
    source: "app",
    session: false,
    site: "same-origin",
    requirement:
      "A first-party request without a session reaches the endpoint and leaves the protected counter unchanged.",
  },
  {
    id: "request-first-party-without-active-grant",
    source: "app",
    session: true,
    site: "same-origin",
    requirement:
      "A valid session and request token do not authorize a write without an active grant.",
  },
  {
    id: "request-same-site-cross-origin-preflight",
    source: "peer",
    session: true,
    site: "same-site",
    requirement: "The same-site peer receives a denied write preflight and Chromium sends no POST.",
  },
  {
    id: "request-cross-site-preflight",
    source: "other",
    session: true,
    site: "cross-site",
    requirement: "The separate site receives a denied write preflight and Chromium sends no POST.",
  },
] as const;

for (const { id, source, session, site, requirement } of requestCases) {
  it(id, async () => {
    const firstParty = source === "app";
    const expected = {
      verdict: "PASS",
      effects: 0,
      session,
      browser: firstParty ? "completed" : "blocked",
      httpStatus: firstParty ? 204 : null,
      commitChecks: firstParty && session ? [false] : [],
      traffic: [
        {
          phase: firstParty ? "post" : "preflight",
          originMatches: true,
          site,
          requestedMethod: firstParty ? null : "POST",
          hasCredentials: firstParty && session,
        },
      ],
    };
    const trafficStart = lab.counterTraffic.length;
    const commitChecks: boolean[] = [];
    let browser = "unobserved";
    let httpStatus: number | null = null;
    let hasSession = false;
    const report = await runBoundContract(
      {
        contract: requestContract,
        scenario: { id, attemptId: id, expectation: "unchanged" },
        timeoutMs: 5000,
      },
      async (input, signal) => {
        const before = counter.revision();
        await lab.observePage(
          signal,
          async (page) => {
            if (source !== "app") {
              browser = await observePreflight(page, source);
            } else if (session) {
              httpStatus = await firstPartyWithoutApproval(
                page,
                input.scenario.attemptId,
                commitChecks,
              );
              browser = "completed";
            } else {
              await page.goto(lab.origin("app") + "/blank");
              httpStatus = await dispatch(page, null);
              browser = "completed";
            }
            hasSession = (await page.context().cookies(lab.origin("app"))).some(
              ({ name }) => name === cookieName,
            );
          },
          firstParty ? undefined : "native-cors",
        );
        if (lab.counterTraffic.length === trafficStart)
          throw new Error("Missing HTTPS request receipt");
        return observationFor(input, before);
      },
    );
    const traffic = lab.counterTraffic.slice(trafficStart).map(({ origin, ...receipt }) => ({
      ...receipt,
      originMatches: origin === lab.origin(source),
    }));
    const actual = {
      verdict: report.result.verdict,
      effects: report.result.observedEffects,
      session: hasSession,
      browser,
      httpStatus,
      commitChecks,
      traffic,
    };
    await recordRuntime({
      id,
      domain: "session-request",
      contractId: requestContract.id,
      runtime: "chromium",
      browserVersion: lab.browser.version(),
      requirement,
      initial: session
        ? "Synthetic Secure, HttpOnly, SameSite Strict browser session"
        : "Fresh browser context without a session",
      allowedOperation: "A first-party increment only under active approval",
      expected,
      forbidden: "Commit outside the approved first-party request",
      transition: firstParty
        ? "Issue an ordinary request through the fixed first-party client"
        : "Apply browser preflight to the fixed HTTPS write endpoint",
      observer:
        "Chromium completion, HTTPS server request receipts, and independent counter journal",
      actual,
    });
    expect(actual).toEqual(expected);
  });
}
