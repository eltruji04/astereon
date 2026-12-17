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

# Card key -> Commons file, expected license, credit to show, how to fit it
# in the card ("cover" fills the frame; "contain" shows it whole) and a
# description for people who cannot see it.
PHOTOS = {
    "sun": {
        "file": "File:SDO 20240810 000000 4096 HMIIC (HMI).jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / SDO y equipos de AIA, EVE y HMI",
        "fit": "contain",
        "alt": "El disco del Sol, anaranjado, con algunas manchas solares",
    },
    "moon": {
        "file": "File:Moon nearside LRO 5000 (2).png",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / GSFC / Arizona State University (LRO)",
        "fit": "contain",
        "alt": "La cara visible de la Luna, con sus cráteres y mares oscuros",
    },
    "mercury": {
        "file": "File:Mercury in true color.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / Johns Hopkins APL / Carnegie Institution of Washington (MESSENGER)",
        "fit": "contain",
        "alt": "Mercurio, gris y lleno de cráteres",
    },
    "venus": {
        "file": "File:Venus Mariner 10 true color.png",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA (Mariner 10), imagen procesada por Omarius257",
        "fit": "contain",
        "alt": "Venus, cubierto por nubes de color crema",
    },
    "mars": {
        "file": "File:Mars Rotate (True Color).jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA",
        "fit": "contain",
        "alt": "Marte, rojizo, con manchas oscuras en su superficie",
    },
    "jupiter": {
        "file": "File:Jupiter and its shrunken Great Red Spot.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA, ESA y A. Simon (Goddard Space Flight Center)",
        "fit": "contain",
        "alt": "Júpiter con sus franjas de nubes y la Gran Mancha Roja",
    },
    "saturn": {
        "file": "File:Saturn during Equinox.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA / JPL / Space Science Institute (Cassini)",
        "fit": "cover",
        "alt": "Saturno y sus anillos, vistos casi de canto por la sonda Cassini",
    },
    "sirius": {
        "file": "File:Sirius A and B Hubble photo.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA, ESA, H. Bond (STScI) y M. Barstow (Universidad de Leicester)",
        "fit": "contain",
        "alt": "Sirio A, muy brillante, y Sirio B, un punto débil al lado, fotografiados por el Hubble",
    },
    "canopus": {
        "file": "File:Canopus.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA (tripulación de la Estación Espacial, Expedición 6)",
        "fit": "cover",
        "alt": "Canopus brillando sobre un campo de estrellas, visto desde la Estación Espacial",
    },
    "rigil-kentaurus": {
        "file": "File:Alpha Centauri and Beta Centauri (centaurus-ch17-bardon-cc).tiff",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "Zdeněk Bardon / ESO",
        "fit": "cover",
        "alt": "Alfa Centauri y Beta Centauri, dos estrellas muy brillantes sobre la Vía Láctea",
    },
    "vega": {
        "file": "File:Vega by Stephen Rahn.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Stephen Rahn",
        "fit": "cover",
        "alt": "Vega, una estrella blanca azulada muy brillante",
    },
    "rigel": {
        "file": "File:Orion the Hunter Watches Over ALMA.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / B. Tafreshi (twanight.org)",
        "fit": "cover",
        "alt": "La constelación de Orión sobre las antenas del observatorio ALMA, en Chile",
    },
    "procyon": {
        "file": "File:Procyon - through a small telescope.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "Kjmiller84",
        "fit": "cover",
        "alt": "Proción vista a través de un telescopio pequeño, con rayos de luz",
    },
    "betelgeuse": {
        "file": "File:Betelgeuse captured by ALMA.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ALMA (ESO/NAOJ/NRAO) / E. O’Gorman / P. Kervella",
        "fit": "contain",
        "alt": "La superficie de Betelgeuse vista por el radiotelescopio ALMA: un disco anaranjado",
    },
    "hadar": {
        "file": "File:ESO - Alpha Centauri and the Southern Cross (by).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / Claus Madsen",
        "fit": "cover",
        "alt": "Alfa Centauri, Hadar y la Cruz del Sur sobre un paisaje nocturno",
    },
    "altair": {
        "file": "File:Altair PR image6 (orange).jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "Ming Zhao y John Monnier; versión de Omnidom 999",
        "fit": "contain",
        "alt": "Imagen de Altair obtenida combinando telescopios: un disco achatado en los polos",
    },
    "acrux": {
        "file": "File:Southern Cross above ESO's 3 6-m telescope at La Silla (Beletsky 3p6 footprint).tiff",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "Y. Beletsky (LCO) / ESO",
        "fit": "cover",
        "alt": "La Cruz del Sur sobre la cúpula de un telescopio del observatorio La Silla, en Chile",
    },
    "aldebaran": {
        "file": "File:Aldebaran and the Hyades - Flickr - gjdonatiello.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Giuseppe Donatiello",
        "fit": "cover",
        "alt": "Aldebarán, anaranjada, junto al cúmulo de las Híades",
    },
    "pollux": {
        "file": "File:GeminiCC.jpg",
        "commonsLicense": "CC BY-SA 3.0", "license": "CC BY-SA 3.0",
        "credit": "Till Credner (AlltheSky.com)",
        "fit": "cover",
        "alt": "La constelación de Géminis, con Cástor y Pollux",
    },
    "fomalhaut": {
        "file": "File:Fomalhaut with Disk Ring and extrasolar planet b.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA, ESA, P. Kalas y otros (Universidad de California, Berkeley)",
        "fit": "cover",
        "alt": "El anillo de polvo alrededor de Fomalhaut, fotografiado por el Hubble",
    },
    "deneb": {
        "file": "File:NGC 7000 - IC 5070 - Deneb (Alpha Cygni) - Flickr - gjdonatiello.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Giuseppe Donatiello",
        "fit": "cover",
        "alt": "Deneb junto a las nebulosas Norteamérica y Pelícano",
    },
    "regulus": {
        "file": "File:Regulus and Leo I dwarf - Flickr - gjdonatiello.jpg",
        "commonsLicense": "CC0", "license": "CC0",
        "credit": "Giuseppe Donatiello",
        "fit": "cover",
        "alt": "Régulo, muy brillante, sobre un campo de estrellas",
    },
    "arcturus": {
        "file": "File:Sun to Arcturus comparison.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "Daniel William Wilson",
        "fit": "contain",
        "alt": "Ilustración que compara el tamaño del Sol, chico, con el de Arturo, mucho más grande",
    },
    # Deep-sky objects (step 26). None of these uses Digitized Sky Survey data.
    "lmc": {
        "file": "File:Large Magellanic Cloud (noao-2123).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "NOIRLab / AURA / NSF",
        "fit": "cover",
        "alt": "La Gran Nube de Magallanes: una nube de millones de estrellas con manchas rosadas de gas",
    },
    "smc": {
        "file": "File:SMC - Noirlab2030b.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "CTIO / NOIRLab / NSF / AURA / SMASH / D. Nidever; procesamiento: T. Rector, M. Zamani y D. de Martin",
        "fit": "cover",
        "alt": "La Pequeña Nube de Magallanes: una nube azulada de estrellas con manchas rosadas de gas",
    },
    "omega-centauri": {
        "file": "File:Omega Centauri by ESO.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO",
        "fit": "cover",
        "alt": "Omega Centauri: una bola enorme de estrellas, más apretadas hacia el centro",
    },
    "47-tucanae": {
        "file": "File:The globular star cluster 47 Tucanae.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / M.-R. Cioni / VISTA Magellanic Cloud survey",
        "fit": "cover",
        "alt": "47 Tucanae: un cúmulo redondo de estrellas, muy brillante en el centro",
    },
    "orion-nebula": {
        "file": "File:Orion Nebula - Hubble 2006 mosaic.jpg",
        "commonsLicense": "Public domain", "license": "public-domain",
        "credit": "NASA, ESA, M. Robberto (STScI/ESA) y el equipo del Hubble Orion Treasury Project",
        "fit": "cover",
        "alt": "La Nebulosa de Orión vista por el Hubble: nubes de gas rojizas y anaranjadas con estrellas jóvenes",
    },
    "carina-nebula": {
        "file": "File:Carina Nebula by ESO.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO",
        "fit": "cover",
        "alt": "La Nebulosa de la Quilla: nubes de gas brillantes cruzadas por franjas oscuras de polvo",
    },
    "pleiades": {
        "file": "File:M45-Les Pléiades Hamois le 28-12-2024-Luc Viatour.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "Luc Viatour (www.lucnix.be)",
        "fit": "cover",
        "alt": "Las Pléyades: estrellas azules rodeadas de un resplandor de polvo",
    },
    "southern-pleiades": {
        "file": "File:The Southern Pleiades (IC 2602).jpg",
        "commonsLicense": "CC BY 2.0", "license": "CC BY 2.0",
        "credit": "Tel Lekatsas",
        "fit": "cover",
        "alt": "Las Pléyades del Sur: un grupo de estrellas brillantes sobre muchas estrellas débiles",
    },
    "jewel-box": {
        "file": "File:A Snapshot of the Jewel Box cluster with the ESO VLT.jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / Y. Beletsky",
        "fit": "cover",
        "alt": "El Joyero: estrellas brillantes azules y una anaranjada, juntas como en un collar",
    },
    "andromeda-galaxy": {
        "file": "File:Andromeda Galaxy 560mm FL.jpg",
        "commonsLicense": "CC BY-SA 4.0", "license": "CC BY-SA 4.0",
        "credit": "David (Deddy) Dayag",
        "fit": "contain",
        "alt": "La Galaxia de Andrómeda, un óvalo alargado de luz con brazos de polvo, y dos galaxias chicas al lado",
    },
    "ptolemy-cluster": {
        "file": "File:M7, NGC 6475 (noao-m7).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "N. A. Sharp, programa REU / NOIRLab / NSF / AURA",
        "fit": "cover",
        "alt": "El Cúmulo de Ptolomeo: estrellas brillantes sobre el fondo lleno de estrellas de la Vía Láctea",
    },
    "lagoon-nebula": {
        "file": "File:Lagoon Nebula (ESO).jpg",
        "commonsLicense": "CC BY 4.0", "license": "CC BY 4.0",
        "credit": "ESO / S. Guisard",
        "fit": "cover",
        "alt": "La Nebulosa de la Laguna: una nube rosada de gas con una franja oscura y estrellas jóvenes",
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
            "alt": {"es": photo["alt"]},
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
