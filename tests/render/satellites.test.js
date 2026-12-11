/**
 * Drawing the satellites (step 27, style "B"): which ones are drawn, where,
 * and what a tap can find.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { satelliteRecord } from "../../src/astro/satellites.js";
import { fitView } from "../../src/render/projection.js";
import { ICON_RADIUS, TAP_MAG, drawSatellites, satellitesAt } from "../../src/render/satellites.js";
import { NIGHT_SKY_STYLE, SKY_STYLE } from "../../src/render/theme.js";

const { satellites } = JSON.parse(
  readFileSync(new URL("../fixtures/celestrak-gp-2026-12-10.json", import.meta.url), "utf-8"),
);
const all = satellites.map(({ id, omm }) => ({ id, record: satelliteRecord(omm) }));
const names = { iss: "ISS", tiangong: "Tiangong", hubble: "Hubble" };

/** A canvas context that records what is drawn and draws nothing. */
function fakeContext() {
  const calls = [];
  return new Proxy(
    { calls },
    {
      get(target, key) {
        if (key in target) return target[key];
        return (...args) => calls.push([key, ...args]);
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    },
  );
}

// 2026-12-17 at 22:59:40 in Montevideo: the ISS low in the south, in sunlight
const DATE = new Date("2026-12-18T01:59:40Z");
const size = { width: 375, height: 700 };
const frame = fitView(size, { azDeg: 185, altDeg: 24, fovDeg: 60 });
const nothingHidden = () => false;

describe("satellitesAt", () => {
  it("gives each satellite's position and its position a moment later", () => {
    const now = satellitesAt(all, DATE, FING);
    expect(now.map((s) => s.id)).toEqual(["iss", "tiangong", "hubble"]);
    const iss = now[0];
    expect(iss.position.altDeg).toBeGreaterThan(15);
    expect(iss.position.shadow).toBe(0);
    expect(iss.ahead.azDeg).not.toBe(iss.position.azDeg);
  });

  it("leaves out orbit data more than 30 days old", () => {
    expect(satellitesAt(all, new Date("2027-02-01T00:00:00Z"), FING)).toEqual([]);
  });
});

describe("drawSatellites", () => {
  it("draws the ISS where it is and returns it for taps", () => {
    const ctx = fakeContext();
    const hits = drawSatellites(ctx, size, frame, satellitesAt(all, DATE, FING), SKY_STYLE.satellites, names, {
      isHidden: nothingHidden,
    });
    // Tiangong and Hubble are below the horizon at that moment
    expect(hits).toHaveLength(1);
    const [hit] = hits;
    expect(hit).toMatchObject({ kind: "satellite", id: "iss", name: "ISS", radius: ICON_RADIUS, mag: TAP_MAG });
    expect(hit.x).toBeGreaterThan(0);
    expect(hit.x).toBeLessThan(size.width);
    expect(ctx.calls.some(([method, text]) => method === "fillText" && text === "ISS")).toBe(true);
    // In sunlight the body is filled
    expect(ctx.calls.some(([method]) => method === "fillRect")).toBe(true);
  });

  it("draws an empty outline in the Earth's shadow", () => {
    const ctx = fakeContext();
    const inShadow = satellitesAt(all, new Date("2026-12-18T02:01:00Z"), FING);
    expect(inShadow[0].position.shadow).toBe(1);
    drawSatellites(ctx, size, frame, inShadow, SKY_STYLE.satellites, names, { isHidden: nothingHidden });
    expect(ctx.calls.some(([method]) => method === "fillRect")).toBe(false);
  });

  it("hides what is below the horizon or behind the landscape, unless the landscape is off", () => {
    const now = satellitesAt(all, DATE, FING);
    const hidden = drawSatellites(fakeContext(), size, frame, now, SKY_STYLE.satellites, names, {
      isHidden: () => true,
    });
    expect(hidden).toEqual([]);
    const wide = fitView(size, { azDeg: 0, altDeg: -90, fovDeg: 150 });
    const below = drawSatellites(fakeContext(), size, wide, now, SKY_STYLE.satellites, names, {
      isHidden: nothingHidden,
      belowHorizon: true,
    });
    expect(below.some((hit) => hit.id === "hubble")).toBe(true);
  });

  it("leaves the name of the selected one to the selection", () => {
    const ctx = fakeContext();
    drawSatellites(ctx, size, frame, satellitesAt(all, DATE, FING), SKY_STYLE.satellites, names, {
      isHidden: nothingHidden,
      selectedId: "iss",
    });
    expect(ctx.calls.some(([method]) => method === "fillText")).toBe(false);
  });

  it("has a red version for night mode", () => {
    expect(NIGHT_SKY_STYLE.satellites.color).toBe("rgb(255, 85, 65)");
  });
});
