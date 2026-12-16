import { beforeEach, describe, expect, it } from "vitest";
import { rumourOutcome, rumourStage } from "@/lib/rumours";
import { PRESETS } from "@/sim/presets";
import { resolveTrust } from "@/sim/resources";
import { createSandboxStore } from "@/store/sandbox";

const PATCH = "US-NY-NYC-MN";

let store: ReturnType<typeof createSandboxStore>;

beforeEach(() => {
  store = createSandboxStore();
  store.getState().start(PRESETS.canon);
});

const raise = () => store.getState().raiseRumour(PATCH, 0.02, 1.5);
const latest = () => store.getState().rumours[store.getState().rumours.length - 1];

describe("rumours in the run", () => {
  it("raises one seeded rumour per patch and day, never a duplicate", () => {
    raise();
    expect(store.getState().rumours).toHaveLength(1);
    const first = latest();
    raise();
    expect(store.getState().rumours).toHaveLength(1);
    expect(latest()).toEqual(first);
    expect(first.patch).toBe(PATCH);
  });

  it("keeps the raised rumour after it is resolved on the same day", () => {
    raise();
    const record = latest();
    store.getState().actOnRumour(record.id);
    raise();
    expect(store.getState().rumours).toHaveLength(1);
    expect(latest().status).toBe("acted");
  });

  it("acts on a rumour and applies its priced outcome", () => {
    raise();
    const record = latest();
    const expected = rumourOutcome(record.truth, "act");
    const target = expected.trustTarget === "government" ? "contact" : "medical";
    const trustBefore = resolveTrust(store.getState().config, target);
    const strainBefore = store.getState().config.strain ?? 0;

    store.getState().actOnRumour(record.id);

    const after = latest();
    expect(after.status).toBe("acted");
    expect(after.outcome).toBe(expected.id);
    expect(resolveTrust(store.getState().config, target)).toBeCloseTo(
      Math.max(0, Math.min(1, trustBefore + expected.trust)),
      10,
    );
    expect(store.getState().config.strain).toBeCloseTo(
      Math.max(0, strainBefore + expected.strain),
      10,
    );
  });

  it("charges the hot spot when a rumour is ignored", () => {
    raise();
    const record = latest();
    const expected = rumourOutcome(record.truth, "ignore");
    const strainBefore = store.getState().config.strain ?? 0;
    store.getState().ignoreRumour(record.id);
    expect(latest().status).toBe("ignored");
    expect(store.getState().config.strain).toBeCloseTo(
      Math.max(0, strainBefore + expected.strain),
      10,
    );
  });

  it("verifies after two days and reveals the truth then", () => {
    raise();
    const record = latest();
    store.getState().verifyRumour(record.id);
    const verifying = latest();
    expect(verifying.status).toBe("verifying");
    expect(verifying.verifyDay).toBe(2);
    expect(rumourStage(verifying, 1)).toBe("verifying");
    expect(rumourStage(verifying, 2)).toBe(record.truth ? "verified-true" : "verified-false");
    // Still answerable while the confirmation is pending.
    expect(store.getState().rumours.some((entry) => entry.id === record.id)).toBe(true);
  });

  it("cannot answer the same rumour twice", () => {
    raise();
    const record = latest();
    store.getState().actOnRumour(record.id);
    store.getState().ignoreRumour(record.id);
    expect(latest().status).toBe("acted");
  });
});
