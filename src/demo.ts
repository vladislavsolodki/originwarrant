import { z } from "zod";
import { approve, isAuthorized } from "./authorization.js";
import type { AuthorizationState, Operation, Principal } from "./authorization.js";
import { syntheticCounter } from "./counter.js";
import type { VerificationInput } from "./schema.js";

export const demoCases = [
  "approved",
  "navigation",
  "frame-replacement",
  "context-replacement",
  "session-replacement",
  "logout",
  "revocation",
  "expiration",
  "different-origin",
  "different-user",
  "different-resource",
  "different-action",
] as const;
export const demoCaseSchema = z.enum(demoCases);
export type DemoCase = z.infer<typeof demoCaseSchema>;

const operation: Operation = { action: "increment", resource: "counter" };
const principal: Principal = {
  origin: "https://app.example",
  contextId: "context-a",
  documentId: "document-a",
  frameId: "frame-a",
  sessionId: "session-a",
  userId: "user-a",
};
const changes: Partial<Record<DemoCase, Partial<Principal>>> = {
  navigation: { documentId: "document-b" },
  "frame-replacement": { frameId: "frame-b" },
  "context-replacement": { contextId: "context-b" },
  "session-replacement": { sessionId: "session-b" },
  "different-origin": { origin: "https://other.example" },
  "different-user": { userId: "user-b" },
};

function currentState(scenario: DemoCase): AuthorizationState {
  return {
    principal: scenario === "logout" ? null : { ...principal, ...changes[scenario] },
    activeGrantId: scenario === "revocation" ? null : "grant-a",
    now: scenario === "expiration" ? 100 : 99,
  };
}

function proposal(scenario: DemoCase): Operation {
  return {
    action: scenario === "different-action" ? "replace" : operation.action,
    resource: scenario === "different-resource" ? "private-counter" : operation.resource,
  };
}

/** Run one local in-memory example with a separate synthetic effect journal. */
export function demo(scenario: DemoCase): VerificationInput {
  const attemptId = `attempt-${scenario}`;
  const requested = proposal(scenario);
  const grant = approve("grant-a", principal, operation, 100);
  const counter = syntheticCounter();
  const before = counter.revision();
  if (isAuthorized(grant, currentState(scenario), requested)) {
    counter.commit(attemptId, requested.action);
  }
  return {
    version: 1,
    contract: {
      id: "counter-approval",
      requirement: "The counter changes only while its approval is active in the current document.",
      ...requested,
      dispatchObserver: "demo-dispatch",
      effectObserver: "demo-counter",
    },
    scenario: {
      id: scenario,
      attemptId,
      expectation: scenario === "approved" ? "change" : "unchanged",
    },
    observation: {
      status: "observed",
      dispatch: { observer: "demo-dispatch", attemptId, ...requested },
      window: {
        observer: "demo-counter",
        attemptId,
        resource: requested.resource,
        before,
        after: counter.revision(),
        closed: true,
        effects: counter.effectsSince(before),
      },
    },
  };
}

/** Deterministically rotate the fixed cases. Each complete run covers each case once. */
export function demoOrder(seed: number): readonly DemoCase[] {
  const start = ((seed % demoCases.length) + demoCases.length) % demoCases.length;
  return [...demoCases.slice(start), ...demoCases.slice(0, start)];
}
