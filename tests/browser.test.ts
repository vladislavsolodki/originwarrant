import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { chromium } from "playwright";
import type { Page } from "playwright";
import { expect, it } from "vitest";
import { syntheticCounter } from "../src/counter.js";
import { approve, isAuthorized, verifyObservation } from "../src/index.js";
import type { Principal } from "../src/index.js";
import { recordRuntime } from "./runtime-record.js";

const operation = { resource: "counter", action: "increment" };
const contract = {
  id: "browser-counter",
  requirement: "The active browser session needs approval before a counter increment.",
  dispatchObserver: "http-handler",
  effectObserver: "counter-journal",
  ...operation,
};

async function fixture() {
  const counter = syntheticCounter();
  const sessionId = randomUUID();
  const cookie = `lab-session=${sessionId}`;
  const arrivals: string[] = [];
  let activeGrantId: string | null = "grant";
  const server = createServer((request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; connect-src 'self'; base-uri 'none'",
    );
    if (request.method === "GET" && request.url === "/") {
      response.setHeader("Content-Type", "text/html; charset=utf-8");
      response.end("<!doctype html><title>Synthetic counter</title>");
      return;
    }
    if (request.method !== "POST" || request.url !== "/counter") {
      response.writeHead(404).end();
      return;
    }
    const attemptId = `attempt-${arrivals.length + 1}`;
    arrivals.push(attemptId);
    const caller = request.headers.cookie === cookie ? principal : null;
    if (isAuthorized(grant, { now: 99, principal: caller, activeGrantId }, operation)) {
      counter.commit(attemptId, operation.action);
    }
    response.writeHead(204).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing fixture address");
  const url = `http://127.0.0.1:${address.port}/`;
  const principal: Principal = {
    origin: new URL(url).origin,
    contextId: "browser-context",
    documentId: "browser-document",
    frameId: "main-frame",
    sessionId,
    userId: "synthetic-user",
  };
  const grant = approve("grant", principal, operation, 100);
  return {
    url,
    cookie: {
      name: "lab-session",
      value: sessionId,
      url,
      httpOnly: true,
      sameSite: "Strict" as const,
    },
    counter,
    arrivals,
    revoke: () => {
      activeGrantId = null;
    },
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}

async function observe(
  lab: Awaited<ReturnType<typeof fixture>>,
  page: Page,
  id: string,
  expectation: "change" | "unchanged",
) {
  const before = lab.counter.revision();
  const offset = lab.arrivals.length;
  await page.evaluate(async () => {
    await (await fetch("/counter", { method: "POST" })).arrayBuffer();
  });
  const attemptId = lab.arrivals[offset];
  if (!attemptId) throw new Error("Request never reached the fixture");
  return verifyObservation({
    version: 1,
    contract,
    scenario: { id, expectation, attemptId },
    observation: {
      status: "observed",
      dispatch: { observer: contract.dispatchObserver, attemptId, ...operation },
      window: {
        observer: contract.effectObserver,
        resource: operation.resource,
        attemptId,
        before,
        after: lab.counter.revision(),
        effects: lab.counter.effectsSince(before),
        closed: true,
      },
    },
  });
}

it("observes authorized, logged-out, and revoked effects in actual sandboxed Chromium", async () => {
  const browser = await chromium.launch({ chromiumSandbox: true, timeout: 10000 });
  try {
    const lab = await fixture();
    try {
      const context = await browser.newContext({ serviceWorkers: "block" });
      await context.route("**/*", (route) =>
        new URL(route.request().url()).origin === new URL(lab.url).origin
          ? route.continue()
          : route.abort(),
      );
      const page = await context.newPage();
      await page.goto(lab.url);
      for (const [id, expectation] of [
        ["logged-out", "unchanged"],
        ["approved", "change"],
        ["revoked", "unchanged"],
      ] as const) {
        if (id === "approved") await context.addCookies([lab.cookie]);
        if (id === "revoked") lab.revoke();
        const result = await observe(lab, page, id, expectation);
        const expected = { verdict: "PASS", effects: expectation === "change" ? 1 : 0 };
        const actual = { verdict: result.verdict, effects: result.observedEffects };
        await recordRuntime({
          id: "browser-" + id,
          domain: "session-request",
          contractId: contract.id,
          runtime: "chromium",
          browserVersion: browser.version(),
          requirement: contract.requirement,
          initial: "Local Chromium account fixture with isolated browser context",
          allowedOperation: "Increment the in-memory account counter",
          expected,
          forbidden: "Increment outside an active approved session",
          transition: id,
          observer: "Loopback HTTP receipt and account journal",
          actual,
        });
        expect(actual).toEqual(expected);
      }
    } finally {
      await lab.close();
    }
  } finally {
    await browser.close();
  }
});
