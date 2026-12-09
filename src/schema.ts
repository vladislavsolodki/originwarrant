import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/u);
const counter = z.number().int().nonnegative();

export const contractSchema = z.strictObject({
  id,
  requirement: z.string().trim().min(1).max(400),
  resource: id,
  action: id,
  dispatchObserver: id,
  effectObserver: id,
});

export const scenarioSchema = z.strictObject({
  id,
  attemptId: id,
  expectation: z.enum(["change", "unchanged"]),
});

const dispatchSchema = z.strictObject({
  observer: id,
  attemptId: id,
  resource: id,
  action: id,
});

const effectSchema = z.strictObject({
  revision: counter,
  attemptId: id,
  action: id,
});

const windowSchema = z.strictObject({
  observer: id,
  attemptId: id,
  resource: id,
  before: counter,
  after: counter,
  closed: z.boolean(),
  effects: z.array(effectSchema).max(1024),
});

export const observationSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("observed"),
    dispatch: dispatchSchema.optional(),
    window: windowSchema.optional(),
  }),
  z.strictObject({ status: z.literal("unsupported") }),
  z.strictObject({ status: z.literal("error") }),
]);

export const inputSchema = z.strictObject({
  version: z.literal(1),
  contract: contractSchema,
  scenario: scenarioSchema,
  observation: observationSchema,
});

const identity = { executionId: id, scenarioId: id };
const boundWindow = windowSchema.extend({
  ...identity,
  effects: z.array(effectSchema.extend(identity)).max(1024),
});

export const boundObservationSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("observed"),
    cleanup: z.enum(["complete", "incomplete"]),
    dispatch: dispatchSchema.extend(identity).optional(),
    window: boundWindow.optional(),
  }),
  z.strictObject({ status: z.literal("unsupported") }),
  z.strictObject({ status: z.literal("error") }),
]);

export const boundInputSchema = inputSchema.extend({
  version: z.literal(2),
  executionId: id,
  observation: boundObservationSchema,
});

export const evidenceSchema = z.discriminatedUnion("version", [inputSchema, boundInputSchema]);

export const evidenceScopeSchema = z.strictObject({
  executionId: id,
  contract: contractSchema,
  scenario: scenarioSchema,
});

export type Contract = z.input<typeof contractSchema>;
export type Scenario = z.input<typeof scenarioSchema>;
export type Observation = z.input<typeof observationSchema>;
export type VerificationInput = z.input<typeof inputSchema>;
export type BoundObservation = z.input<typeof boundObservationSchema>;
export type BoundVerificationInput = z.input<typeof boundInputSchema>;
export type EvidenceScope = z.input<typeof evidenceScopeSchema>;
