import { describe, expect, it } from "vitest";
import { fitsInBar } from "../../../src/ui/time/timePanel.js";

describe("fitsInBar", () => {
  it("keeps a name that fits whole between the ends of the bar", () => {
    expect(fitsInBar(150, 30, 300)).toBe(true);
    expect(fitsInBar(15, 30, 300)).toBe(true); // touching the left end
    expect(fitsInBar(285, 30, 300)).toBe(true); // touching the right end
  });

  it("leaves out a name that one end would cut", () => {
    expect(fitsInBar(10, 30, 300)).toBe(false); // "5:27 alida"
    expect(fitsInBar(292, 30, 300)).toBe(false); // "03:40 s…"
    expect(fitsInBar(-40, 30, 300)).toBe(false);
  });
});
