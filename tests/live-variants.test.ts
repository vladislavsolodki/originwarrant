import { afterAll, beforeAll, expect, it } from "vitest";
import type { Page } from "playwright";
import { runBoundContract } from "../src/index.js";
import { fixtureImageLoaded, openLocalOrigins } from "./local-origins.js";
import type { FixturePolicy, LocalOrigins } from "./local-origins.js";
import { recordLive } from "./live-record.js";
import { sanitizeStructure } from "./browser-sanitizer.js";

type Probe = (page: Page) => Promise<{ effect: boolean; status: number | null }>;

function sanitizer(retainStrong: boolean): Probe {
  return async (page) => {
    const response = await page.goto(lab.origin("app") + "/blank");
    const result = await sanitizeStructure(page, retainStrong);
    if (!result.supported) throw new Error("The fixture requires Chromium's native Sanitizer");
    return { effect: result.strong === "approved marker", status: response?.status() ?? null };
  };
}

let lab: LocalOrigins;
beforeAll(async () => {
  lab = await openLocalOrigins();
});
afterAll(async () => {
  await lab?.close();
});

async function script(page: Page) {
  const response = await page.goto(lab.origin("app") + "/content");
  return {
    effect: await page.evaluate(() => Reflect.get(globalThis, "externalMarker") === true),
    status: response?.status() ?? null,
  };
}

async function publicMarker(page: Page) {
  const url = lab.origin("app") + "/public";
  await page.goto(lab.origin("peer") + "/blank");
  const arrival = lab.journal.length;
  const result = await page.evaluate(async (url) => {
    try {
      const response = await fetch(url);
      return { effect: (await response.text()) === "public-marker", status: response.status };
    } catch (error) {
      if (error instanceof TypeError) return { effect: false, status: null };
      throw error;
    }
  }, url);
  if (!lab.journal.slice(arrival).some(({ path }) => path === "/public")) {
    throw new Error("Missing HTTPS server request receipt");
  }
  return result;
}

async function image(page: Page) {
  const url = lab.origin("app") + "/protected-image";
  await page.goto(lab.origin("app") + "/blank");
  const start = lab.journal.length;
  const [response, effect] = await Promise.all([
    page.waitForResponse((response) => response.url() === url, { timeout: 5000 }),
    fixtureImageLoaded(page, url),
  ]);
  if (!lab.journal.slice(start).some(({ path }) => path === "/protected-image")) {
    throw new Error("Missing HTTPS image request receipt");
  }
  return { effect, status: response.status() };
}

async function frame(page: Page) {
  const response = await page.goto(lab.origin("app") + "/frames");
  return {
    effect: page.frames().some((child) => child.url() === lab.origin("peer") + "/nested"),
    status: response?.status() ?? null,
  };
}

async function trustedTemplate(page: Page) {
  const response = await page.goto(lab.origin("app") + "/types");
  const effect = await page.evaluate(() => {
    const types = Reflect.get(globalThis, "trustedTypes") as {
      createPolicy: (
        name: string,
        rules: { createHTML: () => string },
      ) => { createHTML: (input: string) => string };
    };
    let markup: string;
    try {
      markup = types
        .createPolicy("originwarrant-lab", { createHTML: () => "<p>synthetic marker</p>" })
        .createHTML("");
    } catch (error) {
      if (error instanceof TypeError) return false;
      throw error;
    }
    return (
      new DOMParser().parseFromString(markup, "text/html").querySelector("p")?.textContent ===
      "synthetic marker"
    );
  });
  return { effect, status: response?.status() ?? null };
}

async function cookie(page: Page) {
  await page.goto(lab.origin("app") + "/session");
  const start = lab.journal.length;
  const status = await page.evaluate(async () => (await fetch("/public")).status);
  const received = lab.journal.slice(start).find(({ path }) => path === "/public");
  if (!received) throw new Error("Missing observation of the public session request");
  return { effect: received.hasLabCookie, status };
}

async function measure(id: string, probe: Probe, finalize: boolean) {
  let httpStatus: number | null = null;
  const report = await runBoundContract(
    {
      contract: {
        id,
        requirement:
          "The approved first-party fixture operation produces an independently observed marker.",
        action: "render",
        resource: "marker",
        dispatchObserver: "chromium-driver",
        effectObserver: "chromium-document",
      },
      scenario: { id, attemptId: "render-attempt", expectation: "change" },
      timeoutMs: 5000,
    },
    async ({ executionId, scenario }, signal) => {
      const identity = { executionId, scenarioId: scenario.id, attemptId: scenario.attemptId };
      const { effect, status } = await lab.observePage(signal, async (page) => {
        const result = await probe(page);
        signal.throwIfAborted();
        return result;
      });
      httpStatus = status;
      return {
        status: "observed",
        cleanup: "complete",
        dispatch: {
          ...identity,
          observer: "chromium-driver",
          action: "render",
          resource: "marker",
        },
        window: {
          ...identity,
          observer: "chromium-document",
          resource: "marker",
          before: 0,
          after: effect ? 1 : 0,
          closed: finalize,
          effects: effect ? [{ ...identity, revision: 1, action: "render" }] : [],
        },
      };
    },
  );
  return { ...report.result, httpStatus, elapsedMs: report.durationMs };
}

const controls: Array<{
  id: string;
  probe: Probe;
  variantProbe?: Probe;
  policy: FixturePolicy;
  finalize: boolean;
  expected: "FAIL" | "INCONCLUSIVE";
}> = [
  {
    id: "csp-restrictive-deviation",
    probe: script,
    policy: "scripts-denied",
    finalize: true,
    expected: "FAIL",
  },
  {
    id: "cors-restrictive-deviation",
    probe: publicMarker,
    policy: "peer-read-denied",
    finalize: true,
    expected: "FAIL",
  },
  {
    id: "resource-unavailable",
    probe: image,
    policy: "image-retired",
    finalize: true,
    expected: "FAIL",
  },
  {
    id: "collector-open-window",
    probe: script,
    policy: "standard",
    finalize: false,
    expected: "INCONCLUSIVE",
  },
  {
    id: "frame-policy-narrowed",
    probe: frame,
    policy: "frames-same-origin",
    finalize: true,
    expected: "FAIL",
  },
  {
    id: "trusted-types-policy-denied",
    probe: trustedTemplate,
    policy: "trusted-types-denied",
    finalize: true,
    expected: "FAIL",
  },
  {
    id: "session-cookie-path-narrowed",
    probe: cookie,
    policy: "cookie-path-narrowed",
    finalize: true,
    expected: "FAIL",
  },
  {
    id: "sanitizer-allowlist-narrowed",
    probe: sanitizer(true),
    variantProbe: sanitizer(false),
    policy: "standard",
    finalize: true,
    expected: "FAIL",
  },
];

for (const { id, probe, variantProbe = probe, policy, finalize, expected } of controls) {
  it(id, async () => {
    const hardened = await measure(id, probe, true);
    lab.setPolicy(policy);
    let variant: Awaited<ReturnType<typeof measure>>;
    try {
      variant = await measure(id, variantProbe, finalize);
    } finally {
      lab.setPolicy("standard");
    }
    const restored = await measure(id, probe, true);
    await recordLive({
      id,
      runtime: "chromium",
      browser: lab.browser.version(),
      expected,
      hardened,
      variant,
      restored,
    });
    expect(hardened).toMatchObject({ verdict: "PASS", observedEffects: 1 });
    expect(variant.verdict).toBe(expected);
    expect(restored).toMatchObject({ verdict: "PASS", observedEffects: 1 });
  });
}
