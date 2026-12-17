import { describe, expect, it } from "vitest";
import {
  INVITE_MAX_SUN_ALT_DEG,
  POINT_INVITE_STORAGE_KEY,
  inviteDone,
  markInviteDone,
  shouldInvite,
} from "../../../src/ui/point/pointInvite.js";

/** A pretend localStorage, so the tests do not need a browser. */
function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

const night = { canPoint: true, done: false, live: true, sunAltDeg: -20, busy: false };

describe("the invitation to point the phone (16/12)", () => {
  it("shows on a phone, at night, the first time", () => {
    expect(shouldInvite(night)).toBe(true);
  });

  it("waits for the night: not by day nor while the sky is still bright", () => {
    expect(shouldInvite({ ...night, sunAltDeg: 10 })).toBe(false);
    expect(shouldInvite({ ...night, sunAltDeg: -3 })).toBe(false);
    expect(shouldInvite({ ...night, sunAltDeg: INVITE_MAX_SUN_ALT_DEG })).toBe(true);
  });

  it("never on a computer, once answered, with a time picked or while the user is busy", () => {
    expect(shouldInvite({ ...night, canPoint: false })).toBe(false);
    expect(shouldInvite({ ...night, done: true })).toBe(false);
    expect(shouldInvite({ ...night, live: false })).toBe(false);
    expect(shouldInvite({ ...night, busy: true })).toBe(false);
  });

  it("is remembered once answered", () => {
    const storage = memoryStorage();
    expect(inviteDone(storage)).toBe(false);
    markInviteDone(storage);
    expect(storage.getItem(POINT_INVITE_STORAGE_KEY)).toBe("done");
    expect(inviteDone(storage)).toBe(true);
  });

  it("with the storage blocked, it does not show every time", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(inviteDone(blocked)).toBe(true);
    expect(() => markInviteDone(blocked)).not.toThrow();
  });
});
