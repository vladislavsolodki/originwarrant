import { z } from "zod";
import {
  boundObservationSchema,
  contractSchema,
  observationSchema,
  scenarioSchema,
} from "./schema.js";
import type {
  BoundObservation,
  BoundVerificationInput,
  Contract,
  EvidenceScope,
  Observation,
  Scenario,
  VerificationInput,
} from "./schema.js";
import { verifyObservation } from "./verify.js";
import type { Result } from "./verify.js";

const requestSchema = z.strictObject({
  contract: contractSchema,
  scenario: scenarioSchema,
  timeoutMs: z.number().int().min(1).max(60_000),
});

export type RunRequest = z.input<typeof requestSchema>;
type CollectionRequest = Readonly<{ contract: Readonly<Contract>; scenario: Readonly<Scenario> }>;
export type Observer = (request: CollectionRequest, signal: AbortSignal) => Promise<Observation>;
export type BoundObserver = (
  request: CollectionRequest & Readonly<{ executionId: string }>,
  signal: AbortSignal,
) => Promise<BoundObservation>;

type Report<T> = Readonly<{
  evidence: T | null;
  result: Result;
  durationMs: number;
}>;

export type RunReport = Report<VerificationInput>;
export type BoundRunReport = Report<BoundVerificationInput>;

function stopOnAbort(signal: AbortSignal) {
  const { promise: aborted, resolve } = Promise.withResolvers<undefined>();
  const stop = () => resolve(undefined);
  signal.addEventListener("abort", stop, { once: true });
  return { aborted, dispose: () => signal.removeEventListener("abort", stop) };
}

async function observe<T>(
  collect: (signal: AbortSignal) => Promise<T>,
  schema: z.ZodType<T>,
  timeoutMs: number,
  external?: AbortSignal,
): Promise<T | undefined> {
  const deadline = new AbortController();
  const signal = external ? AbortSignal.any([external, deadline.signal]) : deadline.signal;
  if (signal.aborted) return undefined;
  const expiresAt = performance.now() + timeoutMs;
  const timer = setTimeout(() => deadline.abort(), timeoutMs);
  const { aborted, dispose } = stopOnAbort(signal);
  try {
    const output = await Promise.race([collect(signal), aborted]);
    const parsed = schema.safeParse(output);
    return parsed.success && !signal.aborted && performance.now() < expiresAt
      ? parsed.data
      : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    dispose();
  }
}

function report<T>(evidence: T | null, start: number, scope?: EvidenceScope): Report<T> {
  return {
    evidence,
    result: verifyObservation(evidence, scope),
    durationMs: performance.now() - start,
  };
}

function collectionRequest({
  contract,
  scenario,
}: z.output<typeof requestSchema>): CollectionRequest {
  return Object.freeze({ contract: Object.freeze(contract), scenario: Object.freeze(scenario) });
}

/**
 * Collect from a trusted harness within the specified deadline. The harness must observe
 * cancellation and release resources even when its result is no longer awaited.
 */
export async function runContract(
  request: RunRequest,
  observer: Observer,
  signal?: AbortSignal,
): Promise<RunReport> {
  const start = performance.now();
  const parsed = requestSchema.safeParse(request);
  if (!parsed.success) return report<VerificationInput>(null, start);
  const input = collectionRequest(parsed.data);
  const observation = await observe(
    (signal) => observer(input, signal),
    observationSchema,
    parsed.data.timeoutMs,
    signal,
  );
  return report<VerificationInput>(
    { version: 1, ...input, observation: observation ?? { status: "error" } },
    start,
  );
}

/**
 * Allocate a unique correlation ID and require the collectors to bind observations to it.
 * The collector must confirm cleanup before returning successful evidence.
 */
export async function runBoundContract(
  request: RunRequest,
  observer: BoundObserver,
  signal?: AbortSignal,
): Promise<BoundRunReport> {
  const start = performance.now();
  const parsed = requestSchema.safeParse(request);
  if (!parsed.success) return report<BoundVerificationInput>(null, start);
  const input = Object.freeze({
    ...collectionRequest(parsed.data),
    executionId: crypto.randomUUID(),
  });
  const observation = await observe(
    (signal) => observer(input, signal),
    boundObservationSchema,
    parsed.data.timeoutMs,
    signal,
  );
  return report<BoundVerificationInput>(
    { version: 2, ...input, observation: observation ?? { status: "error" } },
    start,
    input,
  );
}
