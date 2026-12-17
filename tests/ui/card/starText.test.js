import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../../src/i18n/es.js";
import { starDesignation, starDetails, starLabel, starTitle } from "../../../src/ui/card/starText.js";

const { stars } = JSON.parse(readFileSync(new URL("../../../public/data/stars.json", import.meta.url), "utf-8"));
const star = (id) => stars.find((s) => s.id === id);
// 13/12/2026 at 23:00 in Montevideo
const TONIGHT = new Date("2026-12-14T02:00:00Z");
const details = (id) => starDetails(star(id), TONIGHT, texts);
const section = (id, title) => details(id).sections.find((s) => s.title === title)?.text;

describe("starDesignation", () => {
  it("uses the Greek letter and the Latin genitive", () => {
    expect(starDesignation(star("hip-2021"), texts)).toMatchObject({
      kind: "bayer",
      short: "β Hyi",
      long: "Beta Hydri",
    });
  });

  it("writes the small number of stars that share a letter", () => {
    expect(starDesignation(star("hip-39953"), texts)).toMatchObject({ short: "γ² Vel", long: "Gamma² Velorum" });
    expect(starDesignation(star("rigil-kentaurus"), texts).long).toBe("Alfa¹ Centauri");
  });

  it("uses the Spanish Wikipedia spelling of the letters", () => {
    const chi = stars.find((s) => s.bayer === "Chi" && s.constellation === "Car");
    expect(starDesignation(chi, texts).long).toBe("Ji Carinae");
  });

  it("falls back on the Flamsteed number, then on HR", () => {
    expect(starDesignation(star("hip-25247"), texts)).toMatchObject({
      kind: "flamsteed",
      short: "29 Ori",
      long: "29 Orionis",
    });
    expect(starDesignation(star("hip-46701"), texts)).toMatchObject({ kind: "hr", short: "HR 3803", long: "HR 3803" });
  });

  it("lists other ways of writing it, for the search", () => {
    expect(starDesignation(star("betelgeuse"), texts).keys).toEqual(
      expect.arrayContaining(["Alfa Orionis", "α Ori", "Alp Ori", "58 Ori", "HR 2061", "HIP 27989"]),
    );
    expect(starDesignation(star("hip-39953"), texts).keys).toEqual(
      expect.arrayContaining(["Gamma Velorum", "Gamma 2 Velorum", "Gam Vel"]),
    );
  });
});

describe("starLabel and starTitle", () => {
  it("keep the proper name when there is one", () => {
    expect(starLabel(star("canopus"), texts)).toBe("Canopus");
    expect(starTitle(star("canopus"), texts)).toBe("Canopus");
  });

  it("use the short name by the ring and the long one on the card", () => {
    expect(starLabel(star("hip-2021"), texts)).toBe("β Hyi");
    expect(starTitle(star("hip-2021"), texts)).toBe("Beta Hydri");
  });
});

describe("starDetails", () => {
  it("describes Beta Hydri, a subgiant like an older Sun, 24 light years away", () => {
    const info = details("hip-2021");
    expect(info.subtitleKind).toBe("Subgigante amarilla");
    expect(info.facts).toEqual([
      { label: "Distancia", value: "24 años luz" },
      { label: "Temperatura", value: "5.500 °C" },
    ]);
    expect(section("hip-2021", "Qué es")).toBe(
      "Es una subgigante amarilla (tipo G2 IV). Se le está terminando el hidrógeno de su centro y empieza a " +
        "agrandarse: con el tiempo será una gigante. Su superficie está a unos 5.500 °C, casi como la del Sol: " +
        "por eso se ve amarilla. La luz que ves salió de ella hace unos 24 años, hacia 2002.",
    );
    expect(section("hip-2021", "Su nombre")).toMatch(
      /^β \(beta\) es la segunda letra del alfabeto griego\. .* Hydri quiere decir «de la Hidra Macho» en latín\.$/,
    );
  });

  it("rounds the distance to two figures, and the year with it", () => {
    // 48.24 pc = 157.3 light years
    expect(details("hip-25247").facts[0].value).toBe("160 años luz");
    expect(section("hip-25247", "Qué es")).toMatch(/hace unos 160 años, hacia 1870\.$/);
    // 1.3248 pc = 4.32 light years
    expect(details("rigil-kentaurus").facts[0].value).toBe("4,3 años luz");
  });

  it("explains a Flamsteed number and an HR number", () => {
    expect(section("hip-25247", "Su nombre")).toBe(
      "No tiene nombre propio ni letra griega: 29 es su número en el catálogo de John Flamsteed, publicado en " +
        "1725, que numera las estrellas de cada constelación de oeste a este. Orionis quiere decir «de Orión» en latín.",
    );
    expect(section("hip-46701", "Su nombre")).toMatch(
      /^No tiene nombre propio: se la conoce por números de catálogo\. HR 3803 /,
    );
  });

  it("gives the catalog name of a star with a proper name, with 'del' before a masculine name", () => {
    expect(section("canopus", "Su nombre de catálogo")).toMatch(
      /^Su nombre de catálogo es α Carinae \(Alfa Carinae\)\. /,
    );
    expect(section("rigil-kentaurus", "Su nombre de catálogo")).toContain(
      "El α¹ la distingue de otra estrella del Centauro con la misma letra.",
    );
    expect(section("rigil-kentaurus", "Su nombre de catálogo")).toMatch(/«del Centauro» en latín\.$/);
  });

  it("calls supergiants, giants and dwarfs by their name", () => {
    expect(details("canopus").subtitleKind).toBe("Supergigante blanco amarillenta");
    expect(details("betelgeuse").subtitleKind).toBe("Supergigante roja");
    expect(details("hip-46701").subtitleKind).toBe("Gigante anaranjada");
    expect(details("rigil-kentaurus").subtitleKind).toBe("Enana amarilla");
    expect(details("achernar").subtitleKind).toBe("Estrella blanco azulada");
  });

  it("gives no number for a star more than 1000 light years away", () => {
    const info = details("hip-39953"); // γ² Velorum: Hipparcos parallax 2.92 ± 0.30 mas
    expect(info.facts[0]).toEqual({ label: "Distancia", value: "más de 1.000 años luz" });
    expect(section("hip-39953", "Qué es")).toContain("su distancia no se conoce bien");
  });

  it("leaves out the kind when the spectral type cannot be read", () => {
    // γ² Velorum is a Wolf-Rayet star with a companion ("WC8 + O9I")
    expect(details("hip-39953").subtitleKind).toBeNull();
    expect(section("hip-39953", "Qué es")).toMatch(/^Su superficie está a unos /);
  });
});

describe("stars whose size the catalog does not say", () => {
  it("are a star of their color, not a dwarf: Sirius is not a white dwarf", () => {
    expect(star("sirius").spect).toBe("A0m...");
    expect(details("sirius").subtitleKind).toBe("Estrella blanca");
  });

  it("main-sequence G, K and M stars are still dwarfs", () => {
    const ran = details("ran");
    expect(star("ran").spect).toMatch(/^K2V/);
    expect(ran.subtitleKind).toBe("Enana anaranjada");
  });
});
