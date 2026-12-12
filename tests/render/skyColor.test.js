import { describe, expect, it } from "vitest";
import {
  constellationFade,
  landscapeDaylight,
  mixGround,
  mixLandscape,
  nightFrom,
  skyColorAt,
  skyKeyColors,
  starFade,
  starLimitMag,
} from "../../src/render/skyColor.js";
import { NIGHT_SKY_STYLE, SKY_STYLE } from "../../src/render/theme.js";

const daylight = SKY_STYLE.daylight;
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const brightness = ([r, g, b]) => r + g + b;

describe("starLimitMag", () => {
  it("by day shows only the Sun, the Moon and Venus (magnitude about −4)", () => {
    expect(starLimitMag(40)).toBe(-4);
    expect(starLimitMag(-1)).toBe(-4);
  });

  it("shows the brightest stars at the end of civil twilight and every star once it is fully dark", () => {
    expect(starLimitMag(-6)).toBe(1);
    expect(starLimitMag(-12)).toBe(4);
    expect(starLimitMag(-18)).toBe(7);
    expect(starLimitMag(-40)).toBe(7);
  });

  it("goes in between, and never goes back while the Sun sets", () => {
    expect(starLimitMag(-5)).toBeCloseTo(0, 6); // halfway from −4° (−1) to −6° (1)
    let previous = -Infinity;
    for (let alt = 10; alt >= -25; alt -= 0.5) {
      const limit = starLimitMag(alt);
      expect(limit).toBeGreaterThanOrEqual(previous);
      previous = limit;
    }
  });
});

describe("starFade", () => {
  it("fades a star over the last magnitude before the limit", () => {
    expect(starFade(0, 2)).toBe(1);
    expect(starFade(1.5, 2)).toBe(0.5);
    expect(starFade(2.5, 2)).toBe(0);
    expect(starFade(5, Infinity)).toBe(1); // the switch off: everything shown
  });
});

describe("skyKeyColors", () => {
  it("keeps the day's colors with the Sun high and the night's background once it is dark", () => {
    expect(skyKeyColors(daylight.keys, 50)).toEqual({
      zenith: daylight.keys[0][1],
      horizon: daylight.keys[0][2],
      glow: daylight.keys[0][3],
    });
    const night = hexToRgb(SKY_STYLE.background);
    expect(skyKeyColors(daylight.keys, -30)).toEqual({ zenith: night, horizon: night, glow: night });
  });

  it("ends in the same color as the sky with the switch off, so night looks the same", () => {
    const last = daylight.keys[daylight.keys.length - 1];
    expect(last.slice(1)).toEqual([0, 1, 2].map(() => hexToRgb(SKY_STYLE.background)));
    expect(nightFrom(daylight.keys)).toBe(-18);
  });

  it("mixes the two nearest rows in between", () => {
    const { zenith } = skyKeyColors(daylight.keys, -4); // halfway from −2° to −6°
    const a = daylight.keys.find((row) => row[0] === -2)[1];
    const b = daylight.keys.find((row) => row[0] === -6)[1];
    zenith.forEach((v, i) => expect(v).toBeCloseTo((a[i] + b[i]) / 2, 6));
  });
});

describe("skyColorAt", () => {
  const at = (sunAltDeg, upSin, sunCos) =>
    skyColorAt(skyKeyColors(daylight.keys, sunAltDeg), upSin, sunCos, sunAltDeg, daylight);

  it("by day is blue, lighter toward the horizon", () => {
    const up = at(40, 1, 0.5);
    const low = at(40, 0, -0.5);
    expect(up[2]).toBeGreaterThan(up[0]); // more blue than red
    expect(brightness(low)).toBeGreaterThan(brightness(up));
  });

  it("at sunset is orange toward the Sun and not on the other side", () => {
    const towardSun = at(0, 0.02, 1);
    const away = at(0, 0.02, -1);
    expect(towardSun[0]).toBeGreaterThan(towardSun[2]); // more red than blue
    expect(away[2]).toBeGreaterThan(away[0]);
  });

  it("is the night's background when the Sun is far below", () => {
    expect(at(-25, 0, 1)).toEqual(hexToRgb(SKY_STYLE.background));
  });
});

describe("landscapeDaylight", () => {
  it("goes from 0 (Sun 6° below) to 1 (6° above), in fifths", () => {
    expect(landscapeDaylight(-20)).toBe(0);
    expect(landscapeDaylight(-6)).toBe(0);
    expect(landscapeDaylight(6)).toBe(1);
    expect(landscapeDaylight(60)).toBe(1);
    for (let alt = -8; alt <= 8; alt += 0.25) {
      expect(Number.isInteger(Math.round(landscapeDaylight(alt) * 5 * 1e9) / 1e9)).toBe(true);
    }
  });
});

describe("mixLandscape and mixGround", () => {
  it("are the night's colors at 0 and the day's at 1", () => {
    expect(mixLandscape(SKY_STYLE.landscape, daylight.landscape, 0)).toBe(SKY_STYLE.landscape);
    const day = mixLandscape(SKY_STYLE.landscape, daylight.landscape, 1);
    expect(day.wallLit).toEqual(daylight.landscape.wallLit);
    expect(day.land).toBe("rgba(59, 64, 73, 1)"); // #3b4049
    expect(day.lightFromAzDeg).toBe(SKY_STYLE.landscape.lightFromAzDeg); // what does not change stays
  });

  it("keeps the windows lit at dusk", () => {
    const dusk = mixLandscape(SKY_STYLE.landscape, daylight.landscape, 0.4);
    expect(dusk.window).toBe(SKY_STYLE.landscape.window);
    expect(dusk.wallLit.every(Number.isInteger)).toBe(true);
  });

  it("gives the ground the landscape's land color, so they join", () => {
    const day = mixLandscape(SKY_STYLE.landscape, daylight.landscape, 1);
    const ground = mixGround(SKY_STYLE.horizon, day);
    expect(ground.ground).toBe(day.land);
    expect(ground.line).toBe(SKY_STYLE.horizon.line);
  });
});

describe("night mode", () => {
  it("has no day colors: its sky stays black", () => {
    expect(NIGHT_SKY_STYLE.daylight).toBeUndefined();
  });
});

describe("constellationFade", () => {
  it("hides constellations while only the brightest stars show, and draws them fully at night", () => {
    expect(constellationFade(starLimitMag(30))).toBe(0); // daytime
    expect(constellationFade(starLimitMag(-6))).toBe(0); // end of civil twilight: magnitude 1
    expect(constellationFade(starLimitMag(-9))).toBeCloseTo(0.25); // magnitude 2.5
    expect(constellationFade(starLimitMag(-12))).toBe(1); // magnitude 4
    expect(constellationFade(starLimitMag(-20))).toBe(1);
    expect(constellationFade(Infinity)).toBe(1); // switch off or red mode
  });

  it("fades in steadily as the sky darkens", () => {
    let last = -1;
    for (let sunAltDeg = 0; sunAltDeg >= -18; sunAltDeg -= 0.5) {
      const alpha = constellationFade(starLimitMag(sunAltDeg));
      expect(alpha).toBeGreaterThanOrEqual(last);
      last = alpha;
    }
  });
});
