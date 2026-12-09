import { expect, it, vi } from "vitest";
import { demo } from "../src/demo.js";
import { runContract, verifyObservation } from "../src/index.js";
import type { Observation } from "../src/index.js";

const { contract, scenario, observation } = demo("approved");
const request = { contract, scenario, timeoutMs: 100 };

it("preserves evidence for replay after running a trusted observer", async () => {
  const report = await runContract(request, async ({ contract, scenario }, signal) => {
    expect(Object.isFrozen(contract)).toBe(true);
    expect(Object.isFrozen(scenario)).toBe(true);
    expect(signal.aborted).toBe(false);
    return observation;
  });
  expect(report.result.verdict).toBe("PASS");
  expect(verifyObservation(report.evidence)).toEqual(report.result);
});

it("rejects invalid requests and invalid collector output", async () => {
  const observer = vi.fn(async () => observation);
  expect((await runContract({ ...request, timeoutMs: 0 }, observer)).evidence).toBeNull();
  expect(observer).not.toHaveBeenCalled();
  const report = await runContract(
    request,
    async () => ({ status: "unknown" }) as unknown as Observation,
  );
  expect(report.result.reason).toBe("environment-error");
  expect(
    (
      await runContract(request, async () => {
        throw new Error("private diagnostic");
      })
    ).result.verdict,
  ).toBe("ERROR");
});

it("signals cancellation and fails closed at the deadline", async () => {
  let stopped = false;
  const report = await runContract({ ...request, timeoutMs: 10 }, async (_request, signal) => {
    return new Promise((resolve) =>
      signal.addEventListener(
        "abort",
        () => {
          stopped = true;
          resolve(observation);
        },
        { once: true },
      ),
    );
  });
  expect(stopped).toBe(true);
  expect(report.result.verdict).toBe("ERROR");
});

it("handles an external abort before and during observation", async () => {
  const controller = new AbortController();
  const observer = vi.fn(async () => observation);
  controller.abort();
  expect((await runContract(request, observer, controller.signal)).result.verdict).toBe("ERROR");
  expect(observer).not.toHaveBeenCalled();
  const pending = new AbortController();
  const report = await runContract(
    request,
    async () => {
      pending.abort();
      return observation;
    },
    pending.signal,
  );
  expect(report.result.reason).toBe("environment-error");
});
