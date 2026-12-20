"""Download the object card photos from Wikimedia Commons.

For each photo listed in PHOTOS below, this script:
1. asks the Commons API for the file's license, so a license change is noticed;
2. downloads a reduced copy (a few hundred KB at most) to public/images/;
3. writes the photo's file, size, credit, license and source page into
   public/data/cards.json, so the card can show them.

Only the Python standard library is used. Run it again only if PHOTOS
changes (from the repository root):

    python3 scripts/data/fetch_images.py              # every photo
    python3 scripts/data/fetch_images.py --only lmc   # only some (comma-separated)
"""

import argparse
import hashlib
import json
import struct
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CARDS = ROOT / "public" / "data" / "cards.json"
IMAGES_DIR = ROOT / "public" / "images"
API_URL = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "astereon/0.1 (https://github.com/eltruji04/astereon)"}

# Width of the downloaded copies, in pixels: sharp on phones (the card shows
# them about 340 px wide, on screens with 2 or 3 pixels per CSS pixel)
WIDTH_PX = 960

# Card key -> Commons file, expected license, credit to show (in Spanish and
# English when it has words to translate), how to fit it
# in the card ("cover" fills the frame; "contain" shows it whole) and a
# description for people who cannot see it, in Spanish and English.
PHOTOS = {
    "sun": {
        "file": "File:SDO 20240810 000000 4096 HMIIC (HMI).jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA / SDO y equipos de AIA, EVE y HMI", "en": "NASA / SDO and the AIA, EVE and HMI science teams"},
        "fit": "contain",
        "alt": {"es": "El disco del Sol, anaranjado, con algunas manchas solares", "en": "The disk of the Sun, orange, with a few sunspots"},
    },
    "moon": {
        "file": "File:Moon nearside LRO 5000 (2).png",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / GSFC / Arizona State University (LRO)",
        "fit": "contain",
        "alt": {"es": "La cara visible de la Luna, con sus cráteres y mares oscuros", "en": "The near side of the Moon, with its craters and dark seas"},
    },
    "mercury": {
        "file": "File:Mercury in true color.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / Johns Hopkins APL / Carnegie Institution of Washington (MESSENGER)",
        "fit": "contain",
        "alt": {"es": "Mercurio, gris y lleno de cráteres", "en": "Mercury, gray and covered in craters"},
    },
    "venus": {
        "file": "File:Venus Mariner 10 true color.png",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA (Mariner 10), imagen procesada por Omarius257", "en": "NASA (Mariner 10), image processed by Omarius257"},
        "fit": "contain",
        "alt": {"es": "Venus, cubierto por nubes de color crema", "en": "Venus, covered in cream-colored clouds"},
    },
    "mars": {
        "file": "File:Mars Rotate (True Color).jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA",
        "fit": "contain",
        "alt": {"es": "Marte, rojizo, con manchas oscuras en su superficie", "en": "Mars, reddish, with dark patches on its surface"},
    },
    "jupiter": {
        "file": "File:Jupiter and its shrunken Great Red Spot.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA, ESA y A. Simon (Goddard Space Flight Center)", "en": "NASA, ESA and A. Simon (Goddard Space Flight Center)"},
        "fit": "contain",
        "alt": {"es": "Júpiter con sus franjas de nubes y la Gran Mancha Roja", "en": "Jupiter with its bands of clouds and the Great Red Spot"},
    },
    "saturn": {
        "file": "File:Saturn during Equinox.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / JPL / Space Science Institute (Cassini)",
        "fit": "cover",
        "alt": {"es": "Saturno y sus anillos, vistos casi de canto por la sonda Cassini", "en": "Saturn and its rings, seen almost edge-on by the Cassini probe"},
    },
    "sirius": {
        "file": "File:Sirius A and B Hubble photo.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA, ESA, H. Bond (STScI) y M. Barstow (Universidad de Leicester)", "en": "NASA, ESA, H. Bond (STScI) and M. Barstow (University of Leicester)"},
        "fit": "contain",
        "alt": {"es": "Sirio A, muy brillante, y Sirio B, un punto débil al lado, fotografiados por el Hubble", "en": "Sirius A, very bright, and Sirius B, a faint dot next to it, photographed by Hubble"},
    },
    "canopus": {
        "file": "File:Canopus.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA (tripulación de la Estación Espacial, Expedición 6)", "en": "NASA (Space Station crew, Expedition 6)"},
        "fit": "cover",
        "alt": {"es": "Canopus brillando sobre un campo de estrellas, visto desde la Estación Espacial", "en": "Canopus shining over a field of stars, seen from the Space Station"},
    },
    "rigil-kentaurus": {
        "file": "File:Alpha Centauri and Beta Centauri (centaurus-ch17-bardon-cc).tiff",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "Zdeněk Bardon / ESO",
        "fit": "cover",
        "alt": {"es": "Alfa Centauri y Beta Centauri, dos estrellas muy brillantes sobre la Vía Láctea", "en": "Alpha Centauri and Beta Centauri, two very bright stars over the Milky Way"},
    },
    "vega": {
        "file": "File:Vega by Stephen Rahn.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Stephen Rahn",
        "fit": "cover",
        "alt": {"es": "Vega, una estrella blanca azulada muy brillante", "en": "Vega, a very bright blue-white star"},
    },
    "rigel": {
        "file": "File:Orion the Hunter Watches Over ALMA.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / B. Tafreshi (twanight.org)",
        "fit": "cover",
        "alt": {"es": "La constelación de Orión sobre las antenas del observatorio ALMA, en Chile", "en": "The constellation Orion over the antennas of the ALMA observatory, in Chile"},
    },
    "procyon": {
        "file": "File:Procyon - through a small telescope.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "Kjmiller84",
        "fit": "cover",
        "alt": {"es": "Proción vista a través de un telescopio pequeño, con rayos de luz", "en": "Procyon seen through a small telescope, with rays of light"},
    },
    "betelgeuse": {
        "file": "File:Betelgeuse captured by ALMA.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ALMA (ESO/NAOJ/NRAO) / E. O’Gorman / P. Kervella",
        "fit": "contain",
        "alt": {"es": "La superficie de Betelgeuse vista por el radiotelescopio ALMA: un disco anaranjado", "en": "The surface of Betelgeuse seen by the ALMA radio telescope: an orange disk"},
    },
    "hadar": {
        "file": "File:ESO - Alpha Centauri and the Southern Cross (by).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / Claus Madsen",
        "fit": "cover",
        "alt": {"es": "Alfa Centauri, Hadar y la Cruz del Sur sobre un paisaje nocturno", "en": "Alpha Centauri, Hadar and the Southern Cross over a night landscape"},
    },
    "altair": {
        "file": "File:Altair PR image6 (orange).jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "Ming Zhao y John Monnier; versión de Omnidom 999", "en": "Ming Zhao and John Monnier; version by Omnidom 999"},
        "fit": "contain",
        "alt": {"es": "Imagen de Altair obtenida combinando telescopios: un disco achatado en los polos", "en": "Image of Altair made by combining telescopes: a disk flattened at the poles"},
    },
    "acrux": {
        "file": "File:Southern Cross above ESO's 3 6-m telescope at La Silla (Beletsky 3p6 footprint).tiff",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "Y. Beletsky (LCO) / ESO",
        "fit": "cover",
        "alt": {"es": "La Cruz del Sur sobre la cúpula de un telescopio del observatorio La Silla, en Chile", "en": "The Southern Cross over the dome of a telescope at La Silla Observatory, in Chile"},
    },
    "aldebaran": {
        "file": "File:Aldebaran and the Hyades - Flickr - gjdonatiello.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Giuseppe Donatiello",
        "fit": "cover",
        "alt": {"es": "Aldebarán, anaranjada, junto al cúmulo de las Híades", "en": "Aldebaran, orange, next to the Hyades cluster"},
    },
    "pollux": {
        "file": "File:GeminiCC.jpg",
        "commonsLicense": "CC BY-SA 3.0", "license": "CC BY-SA 3.0",
        "credit": "Till Credner (AlltheSky.com)",
        "fit": "cover",
        "alt": {"es": "La constelación de Géminis, con Cástor y Pollux", "en": "The constellation Gemini, with Castor and Pollux"},
    },
    "fomalhaut": {
        "file": "File:Fomalhaut with Disk Ring and extrasolar planet b.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA, ESA, P. Kalas y otros (Universidad de California, Berkeley)", "en": "NASA, ESA, P. Kalas et al. (University of California, Berkeley)"},
        "fit": "cover",
        "alt": {"es": "El anillo de polvo alrededor de Fomalhaut, fotografiado por el Hubble", "en": "The ring of dust around Fomalhaut, photographed by Hubble"},
    },
    "deneb": {
        "file": "File:NGC 7000 - IC 5070 - Deneb (Alpha Cygni) - Flickr - gjdonatiello.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Giuseppe Donatiello",
        "fit": "cover",
        "alt": {"es": "Deneb junto a las nebulosas Norteamérica y Pelícano", "en": "Deneb next to the North America and Pelican nebulae"},
    },
    "regulus": {
        "file": "File:Regulus and Leo I dwarf - Flickr - gjdonatiello.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Giuseppe Donatiello",
        "fit": "cover",
        "alt": {"es": "Régulo, muy brillante, sobre un campo de estrellas", "en": "Regulus, very bright, over a field of stars"},
    },
    "arcturus": {
        "file": "File:Sun to Arcturus comparison.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "Daniel William Wilson",
        "fit": "contain",
        "alt": {"es": "Ilustración que compara el tamaño del Sol, chico, con el de Arturo, mucho más grande", "en": "Illustration comparing the size of the Sun, small, with Arcturus, much larger"},
    },
    # Deep-sky objects. None of these uses Digitized Sky Survey data.
    "lmc": {
        "file": "File:Large Magellanic Cloud (noao-2123).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "NOIRLab / AURA / NSF",
        "fit": "cover",
        "alt": {"es": "La Gran Nube de Magallanes: una nube de millones de estrellas con manchas rosadas de gas", "en": "The Large Magellanic Cloud: a cloud of millions of stars with pink patches of gas"},
    },
    "smc": {
        "file": "File:SMC - Noirlab2030b.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": {"es": "CTIO / NOIRLab / NSF / AURA / SMASH / D. Nidever; procesamiento: T. Rector, M. Zamani y D. de Martin", "en": "CTIO / NOIRLab / NSF / AURA / SMASH / D. Nidever; image processing: T. Rector, M. Zamani and D. de Martin"},
        "fit": "cover",
        "alt": {"es": "La Pequeña Nube de Magallanes: una nube azulada de estrellas con manchas rosadas de gas", "en": "The Small Magellanic Cloud: a bluish cloud of stars with pink patches of gas"},
    },
    "omega-centauri": {
        "file": "File:Omega Centauri by ESO.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO",
        "fit": "cover",
        "alt": {"es": "Omega Centauri: una bola enorme de estrellas, más apretadas hacia el centro", "en": "Omega Centauri: a huge ball of stars, packed tighter toward the center"},
    },
    "47-tucanae": {
        "file": "File:The globular star cluster 47 Tucanae.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / M.-R. Cioni / VISTA Magellanic Cloud survey",
        "fit": "cover",
        "alt": {"es": "47 Tucanae: un cúmulo redondo de estrellas, muy brillante en el centro", "en": "47 Tucanae: a round cluster of stars, very bright in the center"},
    },
    "orion-nebula": {
        "file": "File:Orion Nebula - Hubble 2006 mosaic.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA, ESA, M. Robberto (STScI/ESA) y el equipo del Hubble Orion Treasury Project", "en": "NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Space Telescope Orion Treasury Project Team"},
        "fit": "cover",
        "alt": {"es": "La Nebulosa de Orión vista por el Hubble: nubes de gas rojizas y anaranjadas con estrellas jóvenes", "en": "The Orion Nebula seen by Hubble: reddish and orange clouds of gas with young stars"},
    },
    "carina-nebula": {
        "file": "File:Carina Nebula by ESO.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO",
        "fit": "cover",
        "alt": {"es": "La Nebulosa de la Quilla: nubes de gas brillantes cruzadas por franjas oscuras de polvo", "en": "The Carina Nebula: bright clouds of gas crossed by dark lanes of dust"},
    },
    "pleiades": {
        "file": "File:M45-Les Pléiades Hamois le 28-12-2024-Luc Viatour.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "Luc Viatour (www.lucnix.be)",
        "fit": "cover",
        "alt": {"es": "Las Pléyades: estrellas azules rodeadas de un resplandor de polvo", "en": "The Pleiades: blue stars surrounded by a glow of dust"},
    },
    "southern-pleiades": {
        "file": "File:The Southern Pleiades (IC 2602).jpg",
        "commonsLicense": "CC BY 2.0", "license": "CC BY 2.0",
        "credit": "Tel Lekatsas",
        "fit": "cover",
        "alt": {"es": "Las Pléyades del Sur: un grupo de estrellas brillantes sobre muchas estrellas débiles", "en": "The Southern Pleiades: a group of bright stars over many faint ones"},
    },
    "jewel-box": {
        "file": "File:A Snapshot of the Jewel Box cluster with the ESO VLT.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / Y. Beletsky",
        "fit": "cover",
        "alt": {"es": "El Joyero: estrellas brillantes azules y una anaranjada, juntas como en un collar", "en": "The Jewel Box: bright blue stars and an orange one, together like in a necklace"},
    },
    "andromeda-galaxy": {
        "file": "File:Andromeda Galaxy 560mm FL.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "David (Deddy) Dayag",
        "fit": "contain",
        "alt": {"es": "La Galaxia de Andrómeda, un óvalo alargado de luz con brazos de polvo, y dos galaxias chicas al lado", "en": "The Andromeda Galaxy, an elongated oval of light with arms of dust, and two small galaxies next to it"},
    },
    "ptolemy-cluster": {
        "file": "File:M7, NGC 6475 (noao-m7).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": {"es": "N. A. Sharp, programa REU / NOIRLab / NSF / AURA", "en": "N. A. Sharp, REU program / NOIRLab / NSF / AURA"},
        "fit": "cover",
        "alt": {"es": "El Cúmulo de Ptolomeo: estrellas brillantes sobre el fondo lleno de estrellas de la Vía Láctea", "en": "The Ptolemy Cluster: bright stars over the star-filled background of the Milky Way"},
    },
    "lagoon-nebula": {
        "file": "File:Lagoon Nebula (ESO).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / S. Guisard",
        "fit": "cover",
        "alt": {"es": "La Nebulosa de la Laguna: una nube rosada de gas con una franja oscura y estrellas jóvenes", "en": "The Lagoon Nebula: a pink cloud of gas with a dark lane and young stars"},
    },
    # Jupiter's four big moons, by the Galileo spacecraft (1996 to 1999), in their real colors
    "io": {
        "file": "File:Io highest resolution true color.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / JPL / University of Arizona (Galileo)",
        "fit": "contain",
        "alt": {"es": "Ío, amarilla y anaranjada, salpicada de manchas oscuras de sus volcanes", "en": "Io, yellow and orange, dotted with the dark spots of its volcanoes"},
    },
    "europa": {
        "file": "File:Europa-moon-with-margins.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / JPL / DLR (Galileo)",
        "fit": "contain",
        "alt": {"es": "Europa, blanca y lisa, cruzada por grietas rojizas", "en": "Europa, white and smooth, crossed by reddish cracks"},
    },
    "ganymede": {
        "file": "File:Ganymede g1 true-edit1.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": {"es": "NASA / JPL (Galileo), editada por PlanetUser", "en": "NASA / JPL (Galileo), edited by PlanetUser"},
        "fit": "contain",
        "alt": {"es": "Ganimedes, con zonas oscuras llenas de cráteres y zonas claras con surcos", "en": "Ganymede, with dark cratered regions and light grooved ones"},
    },
    "callisto": {
        "file": "File:Callisto.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / JPL / DLR (Galileo)",
        "fit": "contain",
        "alt": {"es": "Calisto, oscura y cubierta de cráteres claros", "en": "Callisto, dark and covered in bright craters"},
    },
}

# Not used: "Antares anf Rho Ophiuchi region (34197635065).jpg" is marked
# CC0, but its own caption says it includes Digitized Sky Survey (DSS) data,
# which has its own terms of use.

# Cards that show the same photo as another card (the same part of the sky)
SAME_PHOTO_AS = {
    "toliman": "rigil-kentaurus",  # both stars of Alpha Centauri
    "mimosa": "acrux",  # both in the Southern Cross
}


def commons_info(file_title):
    params = {
        "action": "query",
        "titles": file_title,
        "prop": "imageinfo",
        "iiprop": "url|size|extmetadata",
        "iiurlwidth": str(WIDTH_PX),
        "format": "json",
        "formatversion": "2",
    }
    request = urllib.request.Request(API_URL + "?" + urllib.parse.urlencode(params), headers=HEADERS)
    with urllib.request.urlopen(request, timeout=120) as response:
        page = json.load(response)["query"]["pages"][0]
    info = page["imageinfo"][0]
    # Smaller originals are used as they are (Commons would enlarge them)
    small = info["width"] <= WIDTH_PX
    return {
        "thumbUrl": info["url"] if small else info["thumburl"],
        "pageUrl": info["descriptionurl"],
        "license": info["extmetadata"]["LicenseShortName"]["value"],
    }


def image_size(data):
    """Width and height of a PNG or JPEG, read from its header."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", data[16:24])
    index = 2  # JPEG: walk the segments until a "start of frame" one
    while index < len(data):
        marker, length = data[index + 1], struct.unpack(">H", data[index + 2 : index + 4])[0]
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            height, width = struct.unpack(">HH", data[index + 5 : index + 9])
            return width, height
        index += 2 + length
    raise ValueError("unknown image format")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--only",
        help="comma-separated card keys: download only these photos (e.g. lmc,smc)",
    )
    args = parser.parse_args()
    keys = args.only.split(",") if args.only else list(PHOTOS)
    unknown = [key for key in keys if key not in PHOTOS]
    if unknown:
        raise SystemExit(f"No photo listed for: {', '.join(unknown)}")

    cards_data = json.loads(CARDS.read_text(encoding="utf-8"))
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)

    for key in keys:
        photo = PHOTOS[key]
        print(f"{key}: {photo['file']}")
        info = commons_info(photo["file"])
        if info["license"] != photo["commonsLicense"]:
            raise SystemExit(
                f"{key}: Commons now says the license is {info['license']!r}, "
                f"not {photo['commonsLicense']!r}. Check it before using the photo."
            )

        request = urllib.request.Request(info["thumbUrl"], headers=HEADERS)
        with urllib.request.urlopen(request, timeout=120) as response:
            data = response.read()
        extension = ".png" if data[:4] == b"\x89PNG" else ".jpg"
        path = IMAGES_DIR / f"{key}{extension}"
        path.write_bytes(data)
        width, height = image_size(data)
        print(f"  {path.relative_to(ROOT)}: {width}x{height}, {len(data) // 1024} KB, "
              f"sha256 {hashlib.sha256(data).hexdigest()[:16]}…")

        cards_data["cards"][key]["image"] = {
            "file": f"images/{key}{extension}",
            "width": width,
            "height": height,
            "fit": photo["fit"],
            "alt": photo["alt"],
            "credit": photo["credit"],
            "license": photo["license"],
            "sourceUrl": info["pageUrl"],
        }

    for key, other in SAME_PHOTO_AS.items():
        cards_data["cards"][key]["image"] = cards_data["cards"][other]["image"]

    CARDS.write_text(json.dumps(cards_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {CARDS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
