/** Identity assembled by the trusted application at the effect boundary. */
export type Principal = Readonly<{
  origin: string;
  contextId: string;
  documentId: string;
  frameId: string;
  sessionId: string;
  userId: string;
}>;

export type Operation = Readonly<{ action: string; resource: string }>;

export type Grant = Readonly<{
  id: string;
  principal: Principal;
  operation: Operation;
  expiresAt: number;
}>;

export type AuthorizationState = Readonly<{
  principal: Principal | null;
  activeGrantId: string | null;
  now: number;
}>;

function sameOrigin(expected: string, actual: string): boolean {
  // The trusted application supplies serialized HTTP(S) origins. "null" is opaque.
  return (
    expected === actual &&
    /^https?:\/\//u.test(expected) &&
    URL.parse(expected)?.origin === expected
  );
}

function samePrincipal(expected: Principal, actual: Principal): boolean {
  return (
    sameOrigin(expected.origin, actual.origin) &&
    expected.contextId === actual.contextId &&
    expected.documentId === actual.documentId &&
    expected.frameId === actual.frameId &&
    expected.sessionId === actual.sessionId &&
    expected.userId === actual.userId
  );
}

/** Issue from an explicit approval in trusted UI or application code. */
export function approve(
  id: string,
  principal: Principal,
  operation: Operation,
  expiresAt: number,
): Grant {
  return Object.freeze({
    id,
    principal: Object.freeze({ ...principal }),
    operation: Object.freeze({ ...operation }),
    expiresAt,
  });
}

/**
 * Evaluate the current state immediately before a synchronous effect. Any asynchronous
 * work between this decision and the effect requires reevaluation against current state.
 */
export function isAuthorized(
  grant: Grant,
  current: AuthorizationState,
  operation: Operation,
): boolean {
  return (
    current.principal !== null &&
    current.activeGrantId === grant.id &&
    Number.isFinite(current.now) &&
    Number.isFinite(grant.expiresAt) &&
    current.now < grant.expiresAt &&
    samePrincipal(grant.principal, current.principal) &&
    grant.operation.action === operation.action &&
    grant.operation.resource === operation.resource
  );
}
