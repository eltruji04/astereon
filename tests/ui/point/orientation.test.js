/**
 * Step 44: from the phone's sensors to a view of the sky (see
 * src/ui/point/orientation.js for the axes and the rotation).
 */
import { describe, expect, it } from "vitest";
import { fitView, screenScale } from "../../../src/render/projection.js";
import {
  CAMERA_LONG_SIDE_FOV_DEG,
  cameraFovDeg,
  deviceVectors,
  directionName,
  dragCorrection,
  iosAlphaOffsetDeg,
  pointedView,
  smoothVectors,
  vectorsToView,
} from "../../../src/ui/point/orientation.js";
import texts from "../../../src/i18n/es.js";

const viewOf = (angles, screenAngleDeg = 0) => vectorsToView(deviceVectors(angles, screenAngleDeg));
const angleClose = (actual, expected) => expect(((actual - expected + 540) % 360) - 180).toBeCloseTo(0, 6);

describe("deviceVectors and vectorsToView", () => {
  it("held upright with the camera to the north: horizon, north, level", () => {
    const view = viewOf({ alphaDeg: 0, betaDeg: 90, gammaDeg: 0 });
    angleClose(view.azDeg, 0);
    expect(view.altDeg).toBeCloseTo(0, 6);
    expect(view.rollDeg).toBeCloseTo(0, 6);
  });

  it("alpha turns counterclockwise: 270° faces east", () => {
    const view = viewOf({ alphaDeg: 270, betaDeg: 90, gammaDeg: 0 });
    angleClose(view.azDeg, 90);
    expect(view.rollDeg).toBeCloseTo(0, 6);
  });

  it("beta 120° looks 30° above the horizon", () => {
    const view = viewOf({ alphaDeg: 0, betaDeg: 120, gammaDeg: 0 });
    angleClose(view.azDeg, 0);
    expect(view.altDeg).toBeCloseTo(30, 6);
  });

  it("lying flat, screen up, the camera looks straight down", () => {
    expect(viewOf({ alphaDeg: 40, betaDeg: 0, gammaDeg: 0 }).altDeg).toBeCloseTo(-90, 6);
  });

  it("held sideways (screen turned 90°), camera to the north: still level", () => {
    // The phone's right edge up, its top to the west, the screen facing south:
    // R takes x to up, y to west, z to south, which is alpha 90°, beta 0°, gamma −90°
    const view = viewOf({ alphaDeg: 90, betaDeg: 0, gammaDeg: -90 }, 90);
    angleClose(view.azDeg, 0);
    expect(view.altDeg).toBeCloseTo(0, 6);
    expect(view.rollDeg).toBeCloseTo(0, 6);
  });

  it("whatever the angles, the camera's direction is the screen's center and its right is to the right", () => {
    const size = { width: 400, height: 860 };
    for (let alphaDeg = 0; alphaDeg < 360; alphaDeg += 47) {
      for (let betaDeg = -170; betaDeg <= 170; betaDeg += 37) {
        for (let gammaDeg = -80; gammaDeg <= 80; gammaDeg += 31) {
          for (const screenAngle of [0, 90, 270]) {
            const vectors = deviceVectors({ alphaDeg, betaDeg, gammaDeg }, screenAngle);
            const frame = fitView(size, { ...vectorsToView(vectors), fovDeg: 60 });
            const toScreen = ([x, y, z]) =>
              frame.toScreen((Math.asin(z) * 180) / Math.PI, (Math.atan2(x, y) * 180) / Math.PI);
            const center = toScreen(vectors.forward);
            expect(center.x).toBeCloseTo(200, 4);
            expect(center.y).toBeCloseTo(430, 4);
            // 5° from the center, towards the right edge of the screen
            const k = Math.tan((5 * Math.PI) / 180);
            const aside = vectors.forward.map((v, i) => v + k * vectors.right[i]);
            const length = Math.hypot(...aside);
            const point = toScreen(aside.map((v) => v / length));
            expect(point.x).toBeGreaterThan(220);
            expect(point.y).toBeCloseTo(430, 3);
          }
        }
      }
    }
  });
});

describe("smoothVectors", () => {
  const facing = (azDeg) => deviceVectors({ alphaDeg: -azDeg, betaDeg: 90, gammaDeg: 0 });

  it("takes the first reading as it is", () => {
    const first = facing(10);
    expect(smoothVectors(null, first, 16)).toBe(first);
  });

  it("goes the short way through north (359° to 1°)", () => {
    const halfway = smoothVectors(facing(359), facing(1), 62);
    const { azDeg } = vectorsToView(halfway);
    expect(Math.min(azDeg, 360 - azDeg)).toBeLessThan(1.1);
  });

  it("follows a turn more the longer since the last reading", () => {
    const soon = vectorsToView(smoothVectors(facing(0), facing(20), 10)).azDeg;
    const later = vectorsToView(smoothVectors(facing(0), facing(20), 200)).azDeg;
    expect(soon).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(soon);
    expect(later).toBeLessThan(20);
  });
});

describe("pointedView", () => {
  it("turns magnetic north into true north and adds the correction", () => {
    const view = pointedView({ azDeg: 5, altDeg: 30, rollDeg: 3 }, { declinationDeg: -11.8, azDeg: 2, altDeg: -1 }, 70);
    expect(view.azDeg).toBeCloseTo(355.2, 6);
    expect(view.altDeg).toBeCloseTo(29, 6);
    expect(view.rollDeg).toBe(3);
    expect(view.fovDeg).toBe(70);
  });
});

describe("dragCorrection", () => {
  const zero = { azDeg: 0, altDeg: 0 };

  it("moves the drawing with the finger, like dragging the view", () => {
    expect(dragCorrection(zero, 10, 0, 0.1, 0).azDeg).toBeCloseTo(-1, 6);
    expect(dragCorrection(zero, 0, 10, 0.1, 0).altDeg).toBeCloseTo(1, 6);
  });

  it("on a screen tilted a quarter turn, down the screen is along the level right", () => {
    const moved = dragCorrection(zero, 0, 10, 0.1, 90);
    expect(moved.azDeg).toBeCloseTo(-1, 6);
    expect(moved.altDeg).toBeCloseTo(0, 6);
  });

  it("keeps the azimuth between −180° and 180° and the altitude within 10°", () => {
    expect(dragCorrection({ azDeg: -179, altDeg: 0 }, 30, 0, 0.1, 0).azDeg).toBeCloseTo(178, 6);
    expect(dragCorrection(zero, 0, 500, 0.1, 0).altDeg).toBe(10);
  });
});

describe("cameraFovDeg", () => {
  it("a portrait camera picture (720 × 1280) on a 390 × 844 screen: about 35°", () => {
    // Focal length 640 / tan(33.5°) = 967 px; the picture is scaled ×0.659 to
    // cover the height, so 592 of its 720 px show across: tan = 296 / 967
    const fov = cameraFovDeg({ width: 720, height: 1280 }, { width: 390, height: 844 });
    expect(fov).toBeCloseTo(34.8, 1);
  });

  it("matches the camera's scale in the middle of the screen", () => {
    const video = { width: 1080, height: 1440 };
    const screen = { width: 412, height: 915 };
    const fov = cameraFovDeg(video, screen);
    const focal = 720 / Math.tan(((CAMERA_LONG_SIDE_FOV_DEG / 2) * Math.PI) / 180);
    const cover = Math.max(412 / 1080, 915 / 1440);
    // CSS pixels per radian, near the center: camera and sky agree
    expect(screenScale(412, fov)).toBeCloseTo(focal * cover, 6);
  });

  it("a 16:9 picture shows the same width as a 4:3 one (only the top and bottom are cut)", () => {
    const screen = { width: 390, height: 844 };
    expect(cameraFovDeg({ width: 720, height: 1280 }, screen)).toBeCloseTo(
      cameraFovDeg({ width: 960, height: 1280 }, screen),
      6,
    );
  });
});

describe("iosAlphaOffsetDeg", () => {
  it("a flat iPhone with its top to the east (heading 90°) has alpha 270° from north", () => {
    const offset = iosAlphaOffsetDeg(30, 90);
    angleClose(30 + offset, 270);
  });
});

describe("directionName", () => {
  it("names 16 directions", () => {
    const names = texts.pointing.directions;
    expect(names).toHaveLength(16);
    expect(directionName(0, names)).toBe("N");
    expect(directionName(80, names)).toBe("E");
    expect(directionName(68, names)).toBe("ENE");
    expect(directionName(350, names)).toBe("N");
    expect(directionName(260, names)).toBe("O");
  });
});
