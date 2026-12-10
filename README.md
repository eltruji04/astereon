# Astereon

**Tonight's sky from Montevideo.** A web app for stargazing and for learning astronomy, built mobile-first.

🔭 **Live:** [eltruji04.github.io/astereon](https://eltruji04.github.io/astereon/)

> **Status: early development.** The project is at its first stage: tooling, repository and automatic publishing are in place, and the live site still shows a placeholder page. The sky comes next.

*[Resumen en español más abajo.](#resumen-en-español)*

---

## What it will do

- **Show the sky right now** as seen from Montevideo, with the cardinal points and the brightest stars, the planets and the Moon.
- **Tap any object** to open a card with a photo, key data, rise and set times, how to find it, and links to learn more.
- **Feel local:** the horizon is a minimalist silhouette of Montevideo's waterfront, first Parque Rodó with the Faculty of Engineering, later the Rambla de Pocitos. It can be hidden.
- **Work outside at night:** a red mode that keeps your eyes adapted to the dark.
- **Help plan:** move time forward or back, check the cloud forecast, and see upcoming events such as meteor showers, eclipses and ISS passes.

## Roadmap

| Version | Main features |
| --- | --- |
| **v1** | Sky for the current moment: bright stars, Sun, Moon with its phase, planets, drag and zoom, object cards, layers, red mode, Parque Rodó horizon |
| **v2** | Constellations, time control, search, deep-sky objects, ISS and satellites, Rambla de Pocitos horizon, installable and offline |
| **v3** | "Tonight in 30 seconds" summary, weather and cloud cover, events, news, alerts, GPS location |

## How it works

Everything runs in the browser: there is no backend. Positions are computed on the device at the selected time and drawn on a canvas.

- **Built with:** modern JavaScript (ES modules) and [Vite](https://vite.dev/).
- **Hosting:** GitHub Pages, published automatically by GitHub Actions on every push to `main`.
- **Star catalog:** the [HYG Database](https://codeberg.org/astronexus/hyg), filtered by a Python script (see [Data](#data)). Star positions (precession, sidereal time, altitude/azimuth, refraction) are computed by the app's own code in `src/astro/`.
- **Sun, Moon and planets:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT). It also gives rise, set and culmination times for the object card.
- **Fonts:** [Inter](https://github.com/rsms/inter) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the [SIL Open Font License 1.1](https://openfontlicense.org), served with the app through [Fontsource](https://fontsource.org) (no requests to third-party font servers).
- **Planned libraries and data**, each to be checked before it is added: [satellite.js](https://github.com/shashwatak/satellite-js) with orbital data from [CelesTrak](https://celestrak.org) for satellites, constellation data from [d3-celestial](https://github.com/ofrohn/d3-celestial), and [Open-Meteo](https://open-meteo.com) for the weather.
- **Accuracy:** the goal is 0.1°. Automated tests compare the app with the worked examples in Meeus' *Astronomical Algorithms* and with [Astropy](https://www.astropy.org) (IAU SOFA/ERFA algorithms): 22 bright stars at 5 dates from Montevideo agree within **0.008°**. The Sun, Moon and planets are compared with NASA's [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) and agree within **0.005°**. Rise, transit and set times agree with Horizons within 2 minutes (Horizons gives whole minutes), and star times with the classic formulas in Meeus within 30 seconds.

## What this project teaches

Each feature is built around a real concept:

- **Astronomy:** equatorial and horizontal coordinates, sidereal time, map projections, apparent magnitude, star color and temperature, ephemerides, lunar phases and twilight, satellite orbits (TLE and SGP4).
- **Web development:** canvas drawing, touch gestures, working with APIs and JSON, progressive web apps, Git and GitHub, and continuous deployment.

## Run it locally

You need [Node.js](https://nodejs.org/) 26 or newer.

```bash
npm install      # install dependencies
npm run dev      # start a local server at http://localhost:5173/astereon/
npm run build    # build the site into dist/
npm run preview  # serve the built site locally
npm test         # run the automated tests
```

The reference positions used by the tests come from Astropy. To regenerate them (only needed if the stars or dates change):

```bash
python3 -m venv scripts/.venv
scripts/.venv/bin/pip install -r scripts/requirements.txt
scripts/.venv/bin/python scripts/make_reference_positions.py
```

## Observing location

By default the sky is computed for the Faculty of Engineering (Universidad de la República), Parque Rodó, Montevideo: latitude −34.91973°, longitude −56.16687°. Time is shown in the `America/Montevideo` time zone.

## Data

Star data is prepared ahead of time with a Python script (standard library only) and saved as JSON in `public/data/`. The sources are pinned to exact versions and checked by checksum, so the output is reproducible:

```bash
python3 scripts/build_stars.py               # stars down to magnitude 5 (default)
python3 scripts/build_stars.py --max-mag 6   # another limit
```

| File | Contents | Source | License |
| --- | --- | --- | --- |
| `public/data/stars.json` | 1,637 stars brighter than magnitude 5: position (J2000), magnitude, color index, constellation and IAU name | [HYG Database v4.4](https://codeberg.org/astronexus/hyg) by David Nash (astronexus) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| | Spanish names for a few stars (e.g. Sirio, Arturo) | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn | BSD-3-Clause |
| `public/data/cards.json` | Object cards for the Sun, Moon, planets and 22 bright stars: short texts written for Astereon, links to learn more, and photo credits | Facts from [NASA Science](https://science.nasa.gov) fact pages and English Wikipedia (pinned revisions), listed per card; Montevideo facts computed by the app | Texts: MIT, like the code |
| `public/images/` | 23 photos, reduced to at most 960 px wide by `scripts/fetch_images.py` | [Wikimedia Commons](https://commons.wikimedia.org) (NASA, ESA, ESO and others) | Each photo keeps its own license (public domain, CC0, CC BY or CC BY-SA), shown in its card with its author and a link to its source |
| `public/data/landscape-fing.json` | 3D landscape seen from the Rambla Wilson, with the Facultad de Ingeniería behind: building outlines and heights, ground (water, sand, green areas, streets) and stylized park trees, made by `scripts/build_landscape.py` | [OpenStreetMap](https://www.openstreetmap.org), via the Overpass API | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors |
| `src/i18n/constellations.es.js` | Spanish names of the 88 constellations | José Luis Comellas, *Astronomía*, as listed in [Spanish Wikipedia](https://es.wikipedia.org/w/index.php?title=Anexo:Constelaciones&oldid=175202297) | Names (facts) |

## License

The code is under the [MIT](LICENSE) license. Data files in `public/data/` keep the license of their sources, and each photo in `public/images/` keeps its own license (see [Data](#data)).

---

## Resumen en español

**Astereon** es una app web para observar el cielo de esta noche desde Montevideo y aprender astronomía, pensada primero para el celular. El nombre mezcla *astro* y *estéreo*.

Muestra el cielo de este momento con las estrellas brillantes, los planetas y la Luna. Si tocás un objeto, se abre su ficha, con foto, datos, cómo encontrarlo y enlaces para aprender más. El horizonte es la silueta de la rambla, primero del Parque Rodó con la Facultad de Ingeniería y después de Pocitos. También tiene un modo rojo para usar de noche y, más adelante, control del tiempo, clima, eventos astronómicos y novedades.

**Estado:** en desarrollo, en la primera etapa. Ya están el proyecto, el repositorio y la publicación automática. El cielo viene después.

Todo corre en el navegador, sin servidor propio, y se publica gratis en GitHub Pages. Cada función está pensada para aprender un concepto real de astronomía o de programación.
