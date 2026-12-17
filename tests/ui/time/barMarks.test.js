import { describe, expect, it } from "vitest";
import texts from "../../../src/i18n/es.js";
import { FING } from "../../../src/astro/location.js";
import { tonightSky } from "../../../src/astro/tonightSky.js";
import { SAME_MOMENT_MS, describeMark, groupMarks, markTarget, nightMarks } from "../../../src/ui/time/barMarks.js";

const at = (iso) => new Date(iso);
const NIGHT = {
  sunset: at("2026-12-16T22:55:00Z"),
  darkFrom: at("2026-12-17T00:42:00Z"),
  darkTo: at("2026-12-17T06:39:00Z"),
  sunrise: at("2026-12-17T08:25:00Z"),
};
const window = (id, from, to) => ({
  id,
  mag: 0,
  from: at(from),
  to: at(to),
  best: { date: at(from), altDeg: 40, azDeg: 0 },
});

describe("nightMarks", () => {
  const sky = {
    night: NIGHT,
    moon: { rise: null, set: at("2026-12-17T03:34:00Z") },
    planets: [
      // Up from dusk, sets in the dark: only its going away
      window("Saturn", "2026-12-16T23:35:00Z", "2026-12-17T03:35:00Z"),
      // Comes into view in the dark, still up at dawn: only its coming
      window("Jupiter", "2026-12-17T03:35:00Z", "2026-12-17T07:45:00Z"),
      // Needs binoculars: no marks
      window("Uranus", "2026-12-17T01:30:00Z", "2026-12-17T03:00:00Z"),
      // Seen only in the twilight: no marks
      window("Venus", "2026-12-17T06:55:00Z", "2026-12-17T07:45:00Z"),
    ],
    events: [
      {
        type: "issPass",
        date: at("2026-12-17T02:47:00Z"),
        pass: {
          visible: {
            start: { date: at("2026-12-17T02:46:00Z") },
            end: { date: at("2026-12-17T02:48:00Z") },
            highest: { date: at("2026-12-17T02:47:00Z"), altDeg: 15, azDeg: 225 },
          },
        },
      },
    ],
  };
  const marks = nightMarks(sky);

  it("has the Moon, the planets coming or going in the dark and the events, by time", () => {
    expect(marks.map((m) => `${m.kind}${m.id ? ` ${m.id}` : ""}`)).toEqual([
      "issPass",
      "moonSet",
      "planetSet Saturn",
      "planetRise Jupiter",
    ]);
  });

  it("tells each one in words, in Montevideo's time", () => {
    const words = marks.map((m) => describeMark(m, texts, FING));
    expect(words[0]).toMatchObject({ label: "ISS", text: "23:47 · Pasa la ISS" });
    expect(words[1]).toMatchObject({ label: "Luna ↓", text: "00:34 · Se pone la Luna" });
    expect(words[2]).toMatchObject({ label: "Saturno ↓", text: "00:35 · Saturno baja de los 10° de altura" });
    expect(words[3]).toMatchObject({ label: "Júpiter ↑" });
    for (const w of words) expect(w.icon).toContain("<svg");
  });

  it("looks toward the Moon, the planet or the event's object", () => {
    expect(markTarget(marks[0])).toEqual({ kind: "satellite", id: "iss" });
    expect(markTarget(marks[1])).toEqual({ kind: "body", id: "Moon" });
    expect(markTarget(marks[3])).toEqual({ kind: "body", id: "Jupiter" });
  });

  it("matches the night's summary for a real night", () => {
    const real = tonightSky(at("2026-12-17T03:00:00Z"), FING);
    const found = nightMarks(real);
    if (real.moon.set) expect(found.find((m) => m.kind === "moonSet").date).toEqual(real.moon.set);
    expect(found.every((m, i) => i === 0 || found[i - 1].date <= m.date)).toBe(true);
    expect(found.some((m) => m.id === "Uranus" || m.id === "Neptune")).toBe(false);
  });
});

describe("groupMarks", () => {
  const clock = (date) => texts.formatTime(date, FING.timeZone);
  const mark = (iso, label) => ({ date: at(iso), icon: `<i>${label}</i>`, label, text: label });
  const xOf = (date) => (date - at("2026-12-17T00:00:00Z")) / 60_000; // 1 px per minute
  const widthOf = (label, icons) => icons * 14 + label.length * 6 + 2;

  it("puts each mark at its time when there is room", () => {
    const groups = groupMarks(
      [mark("2026-12-17T01:00:00Z", "A"), mark("2026-12-17T03:00:00Z", "B")],
      xOf,
      widthOf,
      clock,
    );
    expect(groups.map((g) => [g.label, g.x, g.row])).toEqual([
      ["A", 60, 0],
      ["B", 180, 0],
    ]);
  });

  it("joins what happens at the same moment, with the time of the first", () => {
    const groups = groupMarks(
      [mark("2026-12-17T03:34:00Z", "Luna ↓"), mark("2026-12-17T03:35:00Z", "Saturno ↓")],
      xOf,
      widthOf,
      clock,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("00:34");
    expect(groups[0].icons).toHaveLength(2);
    expect(SAME_MOMENT_MS).toBe(15 * 60_000);
  });

  it("moves a label that would touch the one before to the next line, and joins it when both are taken", () => {
    const groups = groupMarks(
      [
        mark("2026-12-17T01:00:00Z", "Saturno ↓"),
        mark("2026-12-17T01:20:00Z", "Júpiter ↑"),
        mark("2026-12-17T01:40:00Z", "Marte ↑"),
      ],
      xOf,
      widthOf,
      clock,
    );
    expect(groups.map((g) => g.row)).toEqual([0, 1]);
    expect(groups[1].marks).toHaveLength(2);
    expect(groups[1].label).toBe("22:20");
  });
});
