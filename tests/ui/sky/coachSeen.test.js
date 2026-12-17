import { describe, expect, it } from "vitest";
import { COACH_STORAGE_KEY, coachDone, markCoachDone, shouldCoach } from "../../../src/ui/sky/coachSeen.js";

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

describe("gesture steps", () => {
  it("show once: after they were shown, never again", () => {
    const storage = memoryStorage();
    expect(coachDone(storage)).toBe(false);
    markCoachDone(storage);
    expect(coachDone(storage)).toBe(true);
    expect(storage.getItem(COACH_STORAGE_KEY)).toBe("done");
  });

  it("never show if storage is blocked (better never than every time)", () => {
    const blocked = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(coachDone(blocked)).toBe(true);
    expect(() => markCoachDone(blocked)).not.toThrow();
  });

  it("are not shown to someone already moving the sky, or with something else open", () => {
    expect(shouldCoach({ done: false, moved: false, busy: false })).toBe(true);
    expect(shouldCoach({ done: true, moved: false, busy: false })).toBe(false);
    expect(shouldCoach({ done: false, moved: true, busy: false })).toBe(false);
    expect(shouldCoach({ done: false, moved: false, busy: true })).toBe(false);
  });
});
