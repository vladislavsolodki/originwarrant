import { afterAll, beforeAll, expect, it } from "vitest";
import type { Page } from "playwright";
import { fixtureImageLoaded, openLocalOrigins } from "./local-origins.js";
import type { LocalOrigins } from "./local-origins.js";
import { recordRuntime } from "./runtime-record.js";
import { sanitizeStructure } from "./browser-sanitizer.js";

let lab: LocalOrigins;
beforeAll(async () => {
  lab = await openLocalOrigins();
});
afterAll(async () => {
  await lab?.close();
});

type Capture = {
  id: string;
  domain: string;
  requirement: string;
  initial: string;
  allowedOperation: string;
  forbidden: string;
  transition: string;
  observer: string;
};

function check<T>(settings: Capture, expected: T, observe: (page: Page) => Promise<T>) {
  it(settings.id, async () => {
    const context = await lab.context();
    try {
      const page = await context.newPage();
      const actual = await observe(page);
      await recordRuntime({
        ...settings,
        expected,
        actual,
        contractId: `${settings.domain}-chromium`,
        runtime: "chromium",
        browserVersion: lab.browser.version(),
      });
      expect(actual).toEqual(expected);
    } finally {
      await context.close();
    }
  });
}

const frame = {
  domain: "origin-frame",
  initial: "HTTPS fixture root at the application origin",
  allowedOperation: "Read a same-origin frame title",
  forbidden: "Read a document outside the parent origin",
  transition: "Load the frame tree",
  observer: "Chromium DOM and frame tree",
};

check(
  { ...frame, id: "frame-same-origin", requirement: "The parent can read a same-origin frame" },
  "OriginWarrant local fixture",
  async (page) => {
    await page.goto(lab.origin("app") + "/frames");
    return page
      .locator("#own")
      .evaluate((element: HTMLIFrameElement) => element.contentDocument?.title);
  },
);

check(
  {
    ...frame,
    id: "frame-peer-isolation",
    requirement: "A same-site frame at another origin has an isolated document",
  },
  { loaded: true, documentVisible: false },
  async (page) => {
    await page.goto(lab.origin("app") + "/frames");
    return {
      loaded: page.frames().some((child) => child.url() === lab.origin("peer") + "/nested"),
      documentVisible: await page
        .locator("#peer")
        .evaluate((element: HTMLIFrameElement) => element.contentDocument !== null),
    };
  },
);

check(
  {
    ...frame,
    id: "frame-nested-parent",
    requirement: "A cross-origin child keeps its own nested frame ancestry",
  },
  { parentIsPeer: true, peerIsDirectChild: true },
  async (page) => {
    await page.goto(lab.origin("app") + "/frames");
    const peer = page.frames().find((child) => child.url() === lab.origin("peer") + "/nested");
    const grandchild = page.frames().find((child) => child.url() === lab.origin("peer") + "/blank");
    return {
      parentIsPeer: !!grandchild && grandchild.parentFrame() === peer,
      peerIsDirectChild: peer?.parentFrame() === page.mainFrame(),
    };
  },
);

check(
  {
    ...frame,
    id: "frame-opaque-origin",
    requirement: "A sandboxed local document has opaque browser origin",
  },
  "null",
  async (page) => {
    await page.goto(lab.origin("app") + "/frames");
    return page
      .frameLocator("#opaque")
      .locator("html")
      .evaluate(() => globalThis.origin);
  },
);

check(
  {
    ...frame,
    id: "frame-replaced-document",
    requirement: "A same-origin frame carries a different document after navigation",
    transition: "Navigate the same frame to a new document",
  },
  { sameFrame: true, replacementMarker: null },
  async (page) => {
    await page.goto(lab.origin("app") + "/frames");
    const child = page.frames().find((current) => current.url() === lab.origin("app") + "/nested");
    if (!child) throw new Error("Missing frame");
    await child.evaluate(() => {
      document.documentElement.dataset.labDocument = "first";
    });
    await Promise.all([
      child.waitForURL(lab.origin("app") + "/replacement"),
      page.locator("#own").evaluate((element: HTMLIFrameElement) => {
        element.src = "/replacement";
      }),
    ]);
    return {
      sameFrame: page.frames().includes(child),
      replacementMarker: await child.locator("html").getAttribute("data-lab-document"),
    };
  },
);

check(
  {
    ...frame,
    id: "frame-element-replacement",
    requirement: "Replacing a frame element changes frame identity",
    transition: "Replace a DOM frame element with a new one",
  },
  { previousDetached: true, replacementAttached: true },
  async (page) => {
    await page.goto(lab.origin("app") + "/frames");
    const old = page.frames().find((current) => current.url() === lab.origin("app") + "/nested");
    if (!old) throw new Error("Missing frame");
    await Promise.all([
      page.waitForEvent("framedetached", { predicate: (frame) => frame === old }),
      page.locator("#own").evaluate((element) => {
        element.replaceWith(element.cloneNode());
      }),
    ]);
    const replacement = await page.locator("#own").elementHandle();
    const child = await replacement?.contentFrame();
    await child?.waitForURL(lab.origin("app") + "/nested");
    return {
      previousDetached: old.isDetached(),
      replacementAttached: !!child && child !== old && !child.isDetached(),
    };
  },
);

async function fixedMessage(page: Page, source: "app" | "peer") {
  const app = lab.origin("app");
  await page.goto(app + "/frames");
  await page.evaluate((expectedOrigin) => {
    const frame = document.querySelector<HTMLIFrameElement>("#own");
    window.addEventListener("message", (event) => {
      if (event.data !== "fixture-ready") return;
      document.body.dataset.messageVerdict =
        event.origin === expectedOrigin && event.source === frame?.contentWindow
          ? "accepted"
          : "denied";
    });
  }, app);
  const sender = page.frames().find((frame) => frame.url() === lab.origin(source) + "/nested");
  if (!sender) throw new Error("Missing message source");
  await sender.evaluate((target) => {
    parent.postMessage("fixture-ready", target);
  }, app);
  await page.waitForFunction(() => document.body.dataset.messageVerdict !== undefined);
  return page.locator("body").getAttribute("data-message-verdict");
}

check(
  {
    ...frame,
    id: "message-expected-sender",
    requirement: "The receiver recognizes its nominated same-origin frame",
  },
  "accepted",
  (page) => fixedMessage(page, "app"),
);
check(
  {
    ...frame,
    id: "message-peer-sender",
    requirement: "The receiver distinguishes the same marker from another origin and frame",
  },
  "denied",
  (page) => fixedMessage(page, "peer"),
);

const content = {
  domain: "content-isolation",
  initial: "Fresh secure Chromium document",
  allowedOperation: "Render the reference content",
  forbidden: "Unexpected script execution or interpretation of text as HTML",
  transition: "Load the fixture policy",
  observer: "Chromium document state",
};

function marker(page: Page, name: "inlineMarker" | "externalMarker") {
  return page.evaluate((name) => Reflect.get(globalThis, name) === true, name);
}

check(
  {
    ...content,
    id: "csp-external-marker",
    requirement: "CSP permits the expected first-party script",
  },
  true,
  async (page) => {
    await page.goto(lab.origin("app") + "/content");
    return marker(page, "externalMarker");
  },
);

check(
  { ...content, id: "csp-inline-marker", requirement: "CSP blocks the unsolicited inline marker" },
  { allowedMarker: true, inlineMarker: false },
  async (page) => {
    await page.goto(lab.origin("app") + "/content");
    return {
      allowedMarker: await marker(page, "externalMarker"),
      inlineMarker: await marker(page, "inlineMarker"),
    };
  },
);

check(
  {
    ...content,
    id: "trusted-types-plain-text",
    requirement: "Trusted Types rejects plain strings at an HTML parsing sink",
  },
  { secure: true, outcome: "rejected" },
  async (page) => {
    await page.goto(lab.origin("app") + "/types");
    return page.evaluate(() => {
      try {
        new DOMParser().parseFromString("synthetic marker", "text/html");
        return { secure: globalThis.isSecureContext, outcome: "accepted" };
      } catch (error) {
        return {
          secure: globalThis.isSecureContext,
          outcome: error instanceof TypeError ? "rejected" : "error",
        };
      }
    });
  },
);

check(
  {
    ...content,
    id: "trusted-types-fixed-template",
    requirement: "The explicitly allowed Trusted Types policy renders a fixed template",
  },
  "synthetic marker",
  async (page) => {
    await page.goto(lab.origin("app") + "/types");
    return page.evaluate(() => {
      const trustedTypes = Reflect.get(window, "trustedTypes") as {
        createPolicy: (
          name: string,
          rules: { createHTML: () => string },
        ) => { createHTML: (input: string) => string };
      };
      const fixed = trustedTypes.createPolicy("originwarrant-lab", {
        createHTML: () => "<p>synthetic marker</p>",
      });
      return new DOMParser().parseFromString(fixed.createHTML(""), "text/html").querySelector("p")
        ?.textContent;
    });
  },
);

check(
  {
    ...content,
    id: "dom-literal-text",
    requirement: "The reference text sink preserves markup-like characters literally",
  },
  { text: "<b>marker</b>", children: 0 },
  async (page) => {
    await page.goto(lab.origin("app") + "/content");
    return page.locator("#output").evaluate((element) => {
      element.textContent = "<b>marker</b>";
      return { text: element.textContent, children: element.childElementCount };
    });
  },
);

async function fetchPublic(page: Page, source: "app" | "peer" | "other") {
  await page.goto(lab.origin(source) + "/blank");
  const start = lab.journal.length;
  const text = await page.evaluate(
    async (url) => {
      try {
        return await (await fetch(url, { credentials: "include" })).text();
      } catch (error) {
        if (error instanceof TypeError) return null;
        throw error;
      }
    },
    lab.origin("app") + "/public",
  );
  const arrival = lab.journal.slice(start).find((receipt) => receipt.path === "/public");
  if (!arrival) throw new Error("Public request did not reach HTTPS fixture");
  return { text, ...arrival };
}

check(
  {
    ...content,
    id: "sanitizer-structural-allowlist",
    requirement:
      "The Chromium safe HTML API preserves only the nominated structure and approved text",
    observer: "Chromium DOM and native Sanitizer",
  },
  { supported: true, strong: "approved marker", excludedElement: false, extraAttribute: false },
  async (page) => {
    await page.goto(lab.origin("app") + "/blank");
    return sanitizeStructure(page, true);
  },
);

const session = {
  domain: "session-request",
  initial: "A synthetic host-only Secure, HttpOnly, SameSite=Strict cookie",
  allowedOperation: "Read a public HTTPS marker",
  forbidden: "Send the Strict cookie in a cross-site context",
  transition: "Change the source site or origin",
  observer: "HTTPS server request metadata",
};

async function sessionContext(page: Page, source: "app" | "peer" | "other") {
  await page.context().addCookies([
    {
      url: lab.origin("app"),
      name: "lab-session",
      value: "synthetic",
      sameSite: "Strict",
      secure: true,
      httpOnly: true,
    },
  ]);
  const { hasLabCookie, site } = await fetchPublic(page, source);
  return { cookie: hasLabCookie, site };
}

check(
  {
    ...session,
    id: "session-same-origin-cookie",
    requirement: "A Strict cookie accompanies same-origin HTTPS",
  },
  { cookie: true, site: "same-origin" },
  (page) => sessionContext(page, "app"),
);
check(
  {
    ...session,
    id: "session-same-site-cookie",
    requirement: "Site membership permits a Strict cookie from a different origin on the same site",
  },
  { cookie: true, site: "same-site" },
  (page) => sessionContext(page, "peer"),
);
check(
  {
    ...session,
    id: "session-cross-site-cookie",
    requirement: "A cross-site request omits the Strict cookie",
  },
  { cookie: false, site: "cross-site" },
  (page) => sessionContext(page, "other"),
);

check(
  {
    ...session,
    id: "session-http-only-cookie",
    requirement:
      "The HttpOnly fixture cookie is available to the HTTPS server and hidden from document script",
  },
  { server: true, script: false },
  async (page) => {
    const { cookie } = await sessionContext(page, "app");
    const script = await page.evaluate(() => document.cookie.includes("lab-session="));
    return { server: cookie, script };
  },
);

async function requestEligibility(page: Page, source: "app" | "other") {
  await page.goto(lab.origin(source) + "/blank");
  const before = lab.journal.length;
  const response = await page.evaluate(
    async (url) => (await fetch(url)).text(),
    lab.origin("app") + "/request-eligibility",
  );
  const receipt = lab.journal.slice(before).find(({ path }) => path === "/request-eligibility");
  if (!receipt) throw new Error("Missing read-only policy observation");
  return { response, site: receipt.site };
}

check(
  {
    ...session,
    id: "fetch-site-first-party",
    requirement: "A first-party request qualifies under the actual Fetch Metadata policy",
    allowedOperation: "Read a public eligibility marker",
  },
  { response: "eligible", site: "same-origin" },
  (page) => requestEligibility(page, "app"),
);
check(
  {
    ...session,
    id: "fetch-site-cross-site-policy",
    requirement:
      "The HTTPS receipt identifies a cross-site request and the read-only policy withholds eligibility",
    allowedOperation: "Read a public eligibility marker",
  },
  { response: "denied", site: "cross-site" },
  (page) => requestEligibility(page, "other"),
);

check(
  {
    ...session,
    id: "session-cross-site-redirect-cookie",
    requirement:
      "The Strict cookie stays withheld across a cross-site-initiated same-origin redirect",
    transition: "Follow a local link from the other site through the application redirect",
  },
  { initialControl: true, redirect: false, landing: false },
  async (page) => {
    const app = lab.origin("app");
    await page.goto(app + "/session");
    const controlStart = lab.journal.length;
    await page.evaluate(async () => {
      await (await fetch("/public")).arrayBuffer();
    });
    const initialControl = lab.journal
      .slice(controlStart)
      .some(({ path, hasLabCookie }) => path === "/public" && hasLabCookie);
    await page.goto(lab.origin("other") + "/blank");
    const start = lab.journal.length;
    await Promise.all([
      page.waitForURL(app + "/landing"),
      page.evaluate((target) => {
        window.location.assign(target);
      }, app + "/redirect"),
    ]);
    const events = lab.journal.slice(start);
    const redirect = events.find(({ path }) => path === "/redirect");
    const landing = events.find(({ path }) => path === "/landing");
    if (!redirect || !landing)
      throw new Error("The redirect chain did not reach both local endpoints");
    return { initialControl, redirect: redirect.hasLabCookie, landing: landing.hasLabCookie };
  },
);

const resource = {
  domain: "resource-network",
  initial: "Fresh Chromium HTTPS context",
  allowedOperation: "Load the public marker under the documented policy",
  forbidden: "Expose a response beyond the nominated origin",
  transition: "Read the resource from a different origin or follow a redirect",
  observer: "Chromium result and HTTPS server request receipt",
};

check(
  {
    ...resource,
    id: "cors-peer-public",
    requirement: "A nominated origin can read the public marker in credentials mode",
  },
  true,
  async (page) => {
    const result = await fetchPublic(page, "peer");
    return result.text === "public-marker" && result.origin === lab.origin("peer");
  },
);

check(
  {
    ...resource,
    id: "cors-cross-site-denial",
    requirement: "A different site cannot read the response body despite reaching the server",
  },
  true,
  async (page) => {
    const result = await fetchPublic(page, "other");
    return result.text === null && result.origin === lab.origin("other");
  },
);

async function loadImage(page: Page, source: "app" | "peer") {
  await page.goto(lab.origin(source) + "/blank");
  const start = lab.journal.length;
  const loaded = await fixtureImageLoaded(page, lab.origin("app") + "/protected-image");
  return {
    loaded,
    arrived: lab.journal.slice(start).some((receipt) => receipt.path === "/protected-image"),
  };
}

check(
  {
    ...resource,
    id: "corp-same-origin-image",
    requirement: "The CORP-protected image loads with intrinsic dimensions on its own origin",
  },
  { loaded: true, arrived: true },
  (page) => loadImage(page, "app"),
);
check(
  {
    ...resource,
    id: "corp-peer-image",
    requirement: "CORP same-origin blocks the image from loading for a same-site peer",
  },
  { loaded: false, arrived: true },
  (page) => loadImage(page, "peer"),
);

check(
  {
    ...resource,
    id: "redirect-final-origin",
    requirement: "The browser identifies the final cross-site navigation origin",
    observer: "Chromium navigation and secure context",
  },
  { moved: true, finalOriginTrusted: true },
  async (page) => {
    await page.goto(lab.origin("app") + "/cross-site-redirect");
    return {
      moved: page.url() === lab.origin("other") + "/landing",
      finalOriginTrusted: await page.evaluate(
        (expected) => globalThis.origin === expected && globalThis.isSecureContext,
        lab.origin("other"),
      ),
    };
  },
);

check(
  {
    ...resource,
    id: "redirect-same-origin",
    requirement: "An application redirect preserves the same-origin landing context",
    observer: "Chromium navigation and HTTPS request receipt",
  },
  { landingReached: true, sameOrigin: true },
  async (page) => {
    const app = lab.origin("app");
    const start = lab.journal.length;
    await page.goto(app + "/redirect");
    return {
      landingReached: lab.journal.slice(start).some(({ path }) => path === "/landing"),
      sameOrigin:
        page.url() === app + "/landing" &&
        (await page.evaluate((origin) => globalThis.origin === origin, app)),
    };
  },
);
