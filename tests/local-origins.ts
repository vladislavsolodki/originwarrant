import { execFile } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:https";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import type { Browser, BrowserContext, Page } from "playwright";

const names = { app: "app.warrant.test", peer: "peer.warrant.test", other: "app.separate.test" };
type Host = keyof typeof names;
export type FixturePolicy =
  | "standard"
  | "scripts-denied"
  | "peer-read-denied"
  | "image-retired"
  | "frames-same-origin"
  | "trusted-types-denied"
  | "cookie-path-narrowed";
const run = promisify(execFile);
const empty = "<!doctype html><meta charset=utf-8><title>OriginWarrant local fixture</title>";
const image = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=",
  "base64",
);

export type RequestReceipt = Readonly<{
  path: string;
  site: string | null;
  origin: string | null;
  hasLabCookie: boolean;
}>;

export type CounterRequest = Readonly<{
  origin: string | null;
  site: string | null;
  cookie: string;
  csrf: string | null;
}>;

type CounterReceipt = Readonly<{
  phase: "preflight" | "post";
  site: string | null;
  origin: string | null;
  requestedMethod: string | null;
  hasCredentials: boolean;
}>;

async function certificate() {
  const directory = await mkdtemp(join(tmpdir(), "originwarrant-tls-"));
  const keyName = join(directory, "fixture.key");
  const certName = join(directory, "fixture.crt");
  try {
    await run(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "ec",
        "-pkeyopt",
        "ec_paramgen_curve:prime256v1",
        "-noenc",
        "-days",
        "1",
        "-subj",
        "/CN=OriginWarrant local fixture",
        "-addext",
        `subjectAltName=${Object.values(names)
          .map((name) => "DNS:" + name)
          .join(",")}`,
        "-keyout",
        keyName,
        "-out",
        certName,
      ],
      { timeout: 5000 },
    );
    const [key, cert] = await Promise.all([readFile(keyName), readFile(certName)]);
    const spki = new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" });
    return { key, cert, pin: createHash("sha256").update(spki).digest("base64") };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function framePage(peer: string): string {
  return (
    empty +
    '<iframe id="own" src="/nested" title="Same origin"></iframe>' +
    `<iframe id="peer" src="${peer}/nested" title="Peer origin"></iframe>` +
    '<iframe id="opaque" sandbox src="/blank" title="Opaque origin"></iframe>'
  );
}

function html(response: ServerResponse, body: string): void {
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(body);
}

function serve(
  request: IncomingMessage,
  response: ServerResponse,
  origin: (host: Host) => string,
  policy: FixturePolicy,
): void {
  const app = origin("app");
  const peer = origin("peer");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; base-uri 'none'; script-src 'self'; frame-src 'self' ${peer}; img-src 'self' ${app}; connect-src 'self' ${app}`,
  );
  switch (request.url) {
    case "/frames":
      if (policy === "frames-same-origin") {
        response.setHeader(
          "Content-Security-Policy",
          "default-src 'self'; frame-src 'self'; base-uri 'none'",
        );
      }
      return html(response, framePage(peer));
    case "/nested":
      return html(response, empty + '<iframe src="/blank" title="Nested frame"></iframe>');
    case "/content":
      if (policy === "scripts-denied")
        response.setHeader("Content-Security-Policy", "script-src 'none'; base-uri 'none'");
      return html(
        response,
        empty +
          '<script src="/marker.js"></script><script>window.inlineMarker = true</script><div id="output"></div>',
      );
    case "/marker.js":
      response.setHeader("Content-Type", "text/javascript; charset=utf-8");
      response.end("window.externalMarker = true;");
      return;
    case "/types":
      response.setHeader(
        "Content-Security-Policy",
        policy === "trusted-types-denied"
          ? "script-src 'self'; require-trusted-types-for 'script'; trusted-types 'none'"
          : "script-src 'self'; require-trusted-types-for 'script'; trusted-types originwarrant-lab",
      );
      return html(response, empty);
    case "/session":
      response.setHeader(
        "Set-Cookie",
        `lab-session=synthetic; Secure; HttpOnly; SameSite=Strict; Path=${policy === "cookie-path-narrowed" ? "/session" : "/"}`,
      );
      return html(response, empty);
    case "/public":
      if (policy !== "peer-read-denied") {
        response.setHeader("Access-Control-Allow-Origin", peer);
        response.setHeader("Access-Control-Allow-Credentials", "true");
      }
      response.setHeader("Content-Type", "text/plain; charset=utf-8");
      response.end("public-marker");
      return;
    case "/protected-image":
      if (policy === "image-retired") {
        response.writeHead(410).end();
        return;
      }
      response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      response.setHeader("Content-Type", "image/png");
      response.end(image);
      return;
    case "/redirect":
      response.writeHead(302, { Location: app + "/landing" }).end();
      return;
    case "/cross-site-redirect":
      response.writeHead(302, { Location: origin("other") + "/landing" }).end();
      return;
    case "/request-eligibility":
      response.setHeader("Access-Control-Allow-Origin", origin("other"));
      response.setHeader("Content-Type", "text/plain; charset=utf-8");
      response.end(request.headers["sec-fetch-site"] === "same-origin" ? "eligible" : "denied");
      return;
    default:
      return html(response, empty);
  }
}

export type LocalOrigins = Awaited<ReturnType<typeof openLocalOrigins>>;

/** Observe a rendered fixture image through Chromium's load state. An unsettled load fails the test. */
export async function fixtureImageLoaded(page: Page, url: string): Promise<boolean> {
  await page.evaluate((source) => {
    const image = document.createElement("img");
    image.id = "warrant-fixture-image";
    image.alt = "Synthetic fixture";
    document.body.append(image);
    image.src = source;
  }, url);
  await page.waitForFunction(
    () => document.querySelector<HTMLImageElement>("#warrant-fixture-image")?.complete === true,
    undefined,
    { timeout: 5000 },
  );
  return page
    .locator("#warrant-fixture-image")
    .evaluate((image: HTMLImageElement) => image.naturalWidth > 0);
}

async function observePage<T>(
  context: BrowserContext,
  signal: AbortSignal,
  capture: (page: Page) => Promise<T>,
): Promise<T> {
  let closing: Promise<void> | undefined;
  const close = () => (closing ??= context.close());
  const stop = () => {
    void close().catch(() => undefined);
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    signal.throwIfAborted();
    return await capture(await context.newPage());
  } finally {
    signal.removeEventListener("abort", stop);
    await close();
  }
}

/** Start private HTTPS with fixed host mappings, routes, and redirect destinations. */
export async function openLocalOrigins(
  counter?: (request: CounterRequest) => void | Promise<void>,
) {
  const tls = await certificate();
  const journal: RequestReceipt[] = [];
  const counterTraffic: CounterReceipt[] = [];
  let policy: FixturePolicy = "standard";
  const server = createServer(tls, (request, response) => {
    const host = request.headers.host;
    if (!host || !allowedAuthorities.has(host)) {
      response.writeHead(404).end();
      return;
    }
    const counterHost = host === new URL(origin("app")).host && request.url === "/counter";
    if (counterHost && counter && (request.method === "OPTIONS" || request.method === "POST")) {
      const preflight = request.method === "OPTIONS";
      const observed = {
        site: request.headers["sec-fetch-site"]?.toString() ?? null,
        origin: request.headers.origin ?? null,
        cookie: request.headers.cookie ?? "",
        csrf: request.headers["x-warrant-request"]?.toString() ?? null,
      };
      counterTraffic.push({
        phase: preflight ? "preflight" : "post",
        site: observed.site,
        origin: observed.origin,
        requestedMethod: request.headers["access-control-request-method"]?.toString() ?? null,
        hasCredentials: observed.cookie !== "" || request.headers.authorization !== undefined,
      });
      if (preflight) {
        response.writeHead(403, { "Cache-Control": "no-store" }).end();
        return;
      }
      void Promise.resolve()
        .then(() => counter(observed))
        .then(() => response.writeHead(204).end())
        .catch(() => response.destroy());
      return;
    }
    if (request.method !== "GET") {
      response.writeHead(404).end();
      return;
    }
    journal.push({
      path: request.url ?? "",
      site: request.headers["sec-fetch-site"]?.toString() ?? null,
      origin: request.headers.origin ?? null,
      hasLabCookie:
        request.headers.cookie?.split(/;\s*/u).includes("lab-session=synthetic") ?? false,
    });
    serve(request, response, origin, policy);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing HTTPS fixture address");
  const { port } = address;
  const origin = (host: Host) => `https://${names[host]}:${port}`;
  const allowedOrigins = new Set((Object.keys(names) as Host[]).map(origin));
  const allowedAuthorities = new Set([...allowedOrigins].map((url) => new URL(url).host));
  const closeServer = async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  };
  let browser: Browser;
  try {
    browser = await chromium.launch({
      chromiumSandbox: true,
      timeout: 10000,
      args: [
        "--no-proxy-server",
        `--host-resolver-rules=${Object.values(names)
          .map((name) => `MAP ${name} 127.0.0.1`)
          .join(", ")}, MAP * ~NOTFOUND`,
        `--ignore-certificate-errors-spki-list=${tls.pin}`,
      ],
    });
  } catch (error) {
    await closeServer();
    throw error;
  }
  async function context(network: "routed" | "native-cors" = "routed") {
    const isolated = await browser.newContext({ serviceWorkers: "block" });
    try {
      if (network === "routed") {
        await isolated.route("**/*", (route) =>
          allowedOrigins.has(new URL(route.request().url()).origin)
            ? route.continue()
            : route.abort(),
        );
      }
      await isolated.routeWebSocket("**/*", (route) =>
        route.close({ code: 1008, reason: "Local fixture only" }),
      );
      return isolated;
    } catch (error) {
      await isolated.close();
      throw error;
    }
  }
  return {
    origin,
    browser,
    journal,
    counterTraffic,
    setPolicy: (value: FixturePolicy) => {
      policy = value;
    },
    context,
    observePage: async <T>(
      signal: AbortSignal,
      capture: (page: Page) => Promise<T>,
      network?: "native-cors",
    ) => observePage(await context(network), signal, capture),
    close: async () => {
      try {
        await browser.close();
      } finally {
        await closeServer();
      }
    },
  };
}
