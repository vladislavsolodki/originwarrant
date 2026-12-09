import { expect, it } from "vitest";
import fc from "fast-check";
import { approve, isAuthorized } from "../src/index.js";
import type { Principal } from "../src/index.js";

const principal: Principal = {
  contextId: "context",
  documentId: "document",
  frameId: "frame",
  userId: "user",
  origin: "https://local.example",
  sessionId: "session",
};
const operation = { resource: "counter", action: "increment" };

it("binds grants to immutable approved identity and effects", () => {
  const initial = { ...principal };
  const change = { ...operation };
  const grant = approve("grant", initial, change, 5);
  initial.origin = "https://other.example";
  change.action = "reset";
  expect(isAuthorized(grant, { now: 4, activeGrantId: "grant", principal }, operation)).toBe(true);
  expect(isAuthorized(grant, { now: 4, activeGrantId: "grant", principal: initial }, change)).toBe(
    false,
  );
  expect(
    isAuthorized(grant, { now: Number.NaN, activeGrantId: "grant", principal }, operation),
  ).toBe(false);
  expect(
    isAuthorized(
      approve("grant", principal, operation, Number.POSITIVE_INFINITY),
      { now: 4, activeGrantId: "grant", principal },
      operation,
    ),
  ).toBe(false);
});

it("never authorizes an opaque origin by serialized name", () => {
  const opaque = { ...principal, origin: "null" };
  const grant = approve("grant", opaque, operation, 5);
  expect(
    isAuthorized(grant, { now: 4, activeGrantId: "grant", principal: opaque }, operation),
  ).toBe(false);
});

it("invalidates approval once the deadline is reached", () => {
  fc.assert(
    fc.property(fc.nat(), fc.nat(), (deadline, delay) => {
      const grant = approve("grant", principal, operation, deadline);
      const current = { activeGrantId: "grant", principal, now: deadline + delay };
      expect(isAuthorized(grant, current, operation)).toBe(false);
      expect(isAuthorized(grant, { ...current, now: deadline - 1 }, operation)).toBe(true);
    }),
    { seed: 7591 },
  );
});
