# Astereon

**Tonight's sky from Montevideo.** A web app for stargazing and for learning astronomy, built mobile-first.

🔭 **Live:** [eltruji04.github.io/astereon](https://eltruji04.github.io/astereon/)

> **Status: version 3.** The sky from Montevideo (or from wherever you are, with the GPS) at any moment: stars, Sun, Moon and planets, constellations, galaxies and clusters, the ISS and other satellites, object cards, search, layers, a sky that changes color with the Sun (it can be turned off), a red night mode and 3D landscapes of the Rambla del Parque Rodó and the Rambla de Pocitos. A summary of tonight, the cloud forecast, the coming events with calendar reminders, and astronomy news. It can be installed on a phone and works without internet.

*[Resumen en español más abajo.](#resumen-en-español)*

| The sky tonight | An object card | Layers and red mode |
| --- | --- | --- |
| ![The sky from Montevideo, with the Facultad de Ingeniería on the horizon](docs/screenshots/phone-sky.jpg) | ![Saturn's card, with a Cassini photo and its text](docs/screenshots/phone-card.jpg) | ![The layers panel, with the red night mode switch](docs/screenshots/phone-layers.jpg) |

![On a computer: Achernar's card next to the sky and the landscape](docs/screenshots/desktop.jpg)

---

## What it does

- **Shows the sky right now** as seen from Montevideo: 1,637 stars with their real colors, the Sun, the Moon with its phase, and the planets, with the cardinal points.
- **Drag and pinch** to look around and zoom, with a finger or a mouse.
- **Travel in time:** drag a 12-hour bar whose center is always the time shown, like turning a dial; it marks sunset, sunrise and the fully dark hours (Sun more than 18° below the horizon). Arrows change the day, and "Ahora" comes back to the present. **▶ plays the night** (sunset to sunrise) in 20 seconds, and the bright stars and planets leave trails like a long-exposure photo: looking south, they draw circles around the south celestial pole.
- **Tap any object** to open its card: how bright it is, where it is now, when it rises or sets tonight, when it is highest, and, for 41 objects, a photo, a short text and links to learn more. Every star has a name (its catalog one if it has no proper name, like "Beta Hydri" or "HR 3803"), its distance, temperature and kind ("subgigante amarilla"), and where its name comes from. "Ver su camino esta noche" draws the object's path across the sky during the night, with the time every 2 hours.
- **Feels local:** the horizon is a 3D model of the Rambla del Parque Rodó with the Facultad de Ingeniería behind, or of the Rambla de Pocitos (choose it under "Paisaje" in the layers panel), built from OpenStreetMap. Buildings and trees hide what is behind them, like in the real sky.
- **Satellites:** the International Space Station, the Chinese station Tiangong and the Hubble Space Telescope move across the sky in real time, drawn empty when they are in the Earth's shadow. Their cards list the next visible passes over Montevideo.
- **Layers:** show or hide names, planets, stars, constellations, deep-sky objects, satellites and the landscape (without it, you can see what is below the horizon).
- **Lines that teach** ("Para aprender" in the layers panel, off by default): the **celestial equator** (with the celestial pole, the point the whole sky turns around), the **ecliptic**, the Sun's yearly path, with where the Sun is on the 1st of each month (the Moon and the planets are always near it), the **meridian** from north to south through the zenith, where every object is highest, and an **altitude and azimuth grid** in degrees, finer when zooming in. Each line has its own color and its name written along it.
- **Tonight in 30 seconds:** the first time the app is opened each night, a welcome screen sums the night up: a verdict ("Muy buena noche"…) and one sentence that mixes the clouds, the Moon and the hours of full darkness, the clouds hour by hour, and what can be seen and when (the Moon, the planets, the ISS's passes, and that night's meteor showers, conjunctions or eclipses). Tapping one shows the sky at that moment; "Ver el cielo" goes to the sky.
- **Is it worth going out?** A small summary at the top left shows the forecast for the hour the sky shows (clouds, chance of rain, temperature); tapping it opens the night's summary again, and from there the whole night hour by hour, with wind; tapping an hour shows the sky at that time. Forecast by [Open-Meteo](https://open-meteo.com).
- **What's coming:** the "Eventos" button lists the next 3 months as seen from Montevideo: meteor showers (with how many meteors to expect here, and whether the Moon gets in the way), full and new Moons, eclipses, conjunctions and the ISS's next passes. Tapping one shows the sky at that moment, looking toward it.
- **Reminders:** each event has an "add to calendar" button (Google Calendar, or an .ics file for the iPhone and other calendars, with an alarm: 15 minutes before an ISS pass, an hour before an eclipse, at sunset for conjunctions and meteor showers), so the phone reminds you even with the app closed. While the app is open, a notice at the top says what is coming ("En 12 min pasa la ISS") and "Ver" shows it in the sky. No server and no notification permission needed.
- **News:** a second tab in the same panel, "Novedades", lists the latest astronomy news in Spanish from [NASA Ciencia](https://ciencia.nasa.gov), [ESO](https://www.eso.org/public/spain/) and [NOIRLab](https://noirlab.edu/public/es/), refreshed automatically; tapping one opens the full article on its site.
- **Install it, use it offline:** on Android, "Instalar Astereon" in the layers panel puts it on the home screen (on an iPhone: Share → Add to Home Screen). Once opened, the sky works without internet; card photos are kept once seen.
- **Anywhere:** every time the app opens it asks the phone's GPS and moves the sky there ("Mi ubicación"), up to 65° of latitude; without permission or signal it stays in Montevideo. "Parque Rodó" and "Pocitos" in the layers panel go back to Montevideo. The sky, the times (in the phone's time zone), the forecast, the events and the satellite passes follow; far from Montevideo the horizon is flat ground. The place is kept rounded to 0.01° (about 1 km), only on the phone.
- **Works outside at night:** a red mode that keeps your eyes adapted to the dark, with no blue flash when the app opens.

## Roadmap

| Version | Main features |
| --- | --- |
| **v1** ✅ | Sky for the current moment: bright stars, Sun, Moon with its phase, planets, drag and zoom, object cards, layers, red mode, Parque Rodó landscape |
| **v2** ✅ | Constellations, time control, search, deep-sky objects, ISS and satellites, Rambla de Pocitos horizon, installable and offline |
| **v3** ✅ | "Tonight in 30 seconds" summary, weather and cloud cover, events, news, alerts, GPS location |

## How it works

Everything runs in the browser: there is no backend. Positions are computed on the device at the selected time and drawn on a canvas.

- **Built with:** modern JavaScript (ES modules) and [Vite](https://vite.dev/).
- **Hosting:** GitHub Pages, published automatically by GitHub Actions on every push to `main`.
- **Star catalog:** the [HYG Database](https://codeberg.org/astronexus/hyg), filtered by a Python script (see [Data](#data)). Star positions (precession, sidereal time, altitude/azimuth, refraction) are computed by the app's own code in `src/astro/`.
- **Sun, Moon and planets:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT). It also gives rise, set and culmination times for the object card.
- **Fonts:** [Inter](https://github.com/rsms/inter) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the [SIL Open Font License 1.1](https://openfontlicense.org), served with the app through [Fontsource](https://fontsource.org) (no requests to third-party font servers).
- **3D landscapes:** `scripts/build_landscape.py` turns OpenStreetMap data (building outlines and floors, coast, parks, streets) into a small model; the app draws it once as a 360° panorama and then only places columns of it on the sky, so dragging stays smooth on a phone. On the Rambla de Pocitos the towers right behind the viewpoint rise to about 60°, so its strip is taller and each column is placed in pieces that follow the projection's curve. Where OpenStreetMap has no building along the Pocitos rambla, simple 10-floor towers are added (and marked as such in the data).
- **Constellations:** stick figures and names for the 88 constellations, from [d3-celestial](https://github.com/ofrohn/d3-celestial), placed on the sky with the same code as the stars. Names of the less prominent ones appear when zooming in, and they move aside so they never cover a bright star or another name.
- **Deep sky:** 12 galaxies, star clusters and nebulae that can be seen without a telescope from Montevideo (the Magellanic Clouds, Omega Centauri, the Orion and Carina nebulae…), from [OpenNGC](https://github.com/mattiaverga/OpenNGC). Each one is drawn at its real size, shaped like a sky-atlas symbol, and has its own card with a photo.
- **Satellites:** [satellite.js](https://github.com/shashwatak/satellite-js) (MIT) runs the SGP4 model on orbital elements from [CelesTrak](https://celestrak.org). The elements change every few hours, so the publishing workflow downloads them before each build and also runs every 6 hours on its own (one request per satellite, within CelesTrak's usage policy). The app finds the visible passes itself: at least 10° high, with a dark sky (Sun 6° below the horizon) and the satellite lit by the Sun.
- **Installable and offline:** a web app manifest and a service worker written by hand (`src/pwa/`), no libraries. When the app is built, a small Vite plugin lists the files to keep on the phone (about 1.2 MB: code, fonts, star, sky and landscape data) and gives the worker a version fingerprint, so each publication replaces the old copy. The page and the satellites' orbits are asked from the internet first; everything else from the phone first; card photos are kept the first time they are seen.
- **Weather:** [Open-Meteo](https://open-meteo.com)'s free forecast API (no key, data under CC BY 4.0), asked by each phone at most once an hour; the last forecast is kept in the browser, so it also shows offline.
- **Events:** eclipses, Moon phases and conjunctions are computed with Astronomy Engine for the next 90 days; meteor showers come from the IMO's Meteor Shower Calendar, whose maxima are given as solar longitudes (J2000.0) that the app turns into moments for any year. Expected meteors per hour from Montevideo: the ZHR times the sine of the radiant's highest altitude in the dark; showers whose radiant never rises here (the Quadrantids, the Ursids) are left out.
- **Tonight's summary:** the night is sampled every 10 minutes from sunset to sunrise. A planet counts as visible when it is at least 10° high with the Sun at least 6° below the horizon (the same rule as the ISS's passes). The verdict is the app's own rule, not an official scale: it looks at the forecast's hours of full darkness (Sun below −18°); an hour is clear with at most 30 % cloud cover and 30 % chance of rain, and the Moon spoils it when it is at least half lit and up during at least half of the dark hours.
- **Tests:** 1,260 automated tests with [Vitest](https://vitest.dev/), run before every publication.
- **Accuracy:** the goal is 0.1°. Automated tests compare the app with the worked examples in Meeus' *Astronomical Algorithms* and with [Astropy](https://www.astropy.org) (IAU SOFA/ERFA algorithms): 22 bright stars at 5 dates from Montevideo agree within **0.008°**. The Sun, Moon and planets are compared with NASA's [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) and agree within **0.005°**. Rise, transit and set times agree with Horizons within 2 minutes (Horizons gives whole minutes), and star times with the classic formulas in Meeus within 30 seconds. The start and end of full darkness (astronomical twilight) agree with Horizons within 1 second. Eclipses agree with NASA's (Fred Espenak's) tables: for the partial solar eclipse of 2027 February 6 seen from Montevideo, begin, maximum and end within a minute and the obscured fraction (86 %) within 1 %. Full and new Moons agree with the US Naval Observatory within 2 minutes, shower maxima with the IMO calendars' times within an hour, and conjunction separations with JPL Horizons within 0.02°. In tonight's summary, the stretch when each planet can be seen is checked against its rise and set times from Horizons (it starts and ends 30 to 90 minutes from them, while the planet climbs to or sinks from 10°). Satellite passes over the FING agree with [Heavens-Above](https://www.heavens-above.com) within 3 seconds, and satellite positions with Horizons within 0.05° for the ISS on the day of its orbital data (a few days later, both follow the same path within 0.02°, about a second apart). Away from Montevideo (for the GPS), the Sun, Moon, Jupiter and Saturn seen from Madrid, Sydney and Reykjavik (near the 65° limit) agree with Horizons within **0.004°**, and their rise, transit and set times within a minute. The ecliptic drawn in the sky passes within 15″ of the Sun as JPL Horizons places it from the FING on the 1st of each month of 2027, and its month marks are within 10″ of Horizons' ecliptic longitude of the Sun.

## What this project teaches

Each feature is built around a real concept:

- **Astronomy:** equatorial and horizontal coordinates (and the lines that show them: celestial equator, ecliptic, meridian, altitude and azimuth grid), sidereal time, map projections, apparent magnitude, star color and temperature, ephemerides, lunar phases and twilight, satellite orbits (TLE and SGP4).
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

Until the GPS answers (or if it cannot), the sky is computed for the Faculty of Engineering (Universidad de la República), Parque Rodó, Montevideo: latitude −34.91973°, longitude −56.16687°. Time is shown in the `America/Montevideo` time zone.

Every time the app opens it asks the phone's GPS ("Mi ubicación" in the layers panel) and, if it answers, the sky is computed for that position instead, rounded to 0.01° (about 1 km; it moves the stars by 0.01° at most), at sea level, with times in the phone's time zone. The position is kept only in the browser (`localStorage`) and sent only to Open-Meteo for the forecast. Places closer to the poles than 65° are not used yet: there the Sun can stay up or down for whole days, and the app counts on a sunset every night. More than 20 km from the FING the 3D landscape is replaced by flat ground.

## Data

Star data is prepared ahead of time with a Python script (standard library only) and saved as JSON in `public/data/`. The sources are pinned to exact versions and checked by checksum, so the output is reproducible:

```bash
python3 scripts/build_stars.py               # stars down to magnitude 5 (default)
python3 scripts/build_stars.py --max-mag 6   # another limit
python3 scripts/build_constellations.py      # constellation lines and names
python3 scripts/build_deepsky.py             # galaxies, clusters and nebulae
python3 scripts/fetch_satellites.py          # satellite orbits (the workflow runs it every 6 hours)
```

| File | Contents | Source | License |
| --- | --- | --- | --- |
| `public/data/stars.json` | 1,637 stars brighter than magnitude 5: position (J2000), magnitude, color index, constellation and IAU name | [HYG Database v4.4](https://codeberg.org/astronexus/hyg) by David Nash (astronexus) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| | Spanish names for a few stars (e.g. Sirio, Arturo) | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn | BSD-3-Clause |
| `public/data/constellations.json` | Lines, name positions, centers and Latin names of the 88 constellations (J2000) | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, `constellations.lines.json` and `constellations.json` | BSD-3-Clause, Copyright (c) 2015, Olaf Frohn |
| `public/data/deepsky.json` | 12 galaxies, star clusters and nebulae: position (J2000), type, size, magnitude and constellation | [OpenNGC](https://github.com/mattiaverga/OpenNGC) v20260501 by Mattia Verga | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `public/data/satellites.json` | Orbital elements (OMM, for SGP4) of the ISS, Tiangong and Hubble, refreshed by `scripts/fetch_satellites.py` | [CelesTrak](https://celestrak.org), from US Space Force data | Freely available; CelesTrak asks for one download per update at most |
| `public/data/cards.json` | Object cards for the Sun, Moon, planets, 22 bright stars, the 12 deep-sky objects and the 3 satellites: short texts written for Astereon, links to learn more, and photo credits | Facts from [NASA](https://www.nasa.gov) and [NASA Science](https://science.nasa.gov) fact pages and English Wikipedia (pinned revisions), listed per card; Montevideo facts computed by the app | Texts: MIT, like the code |
| `public/images/` | 35 photos, reduced to at most 960 px wide by `scripts/fetch_images.py` | [Wikimedia Commons](https://commons.wikimedia.org) (NASA, ESA, ESO, NOIRLab and others) | Each photo keeps its own license (public domain, CC0, CC BY or CC BY-SA), shown in its card with its author and a link to its source |
| `public/data/landscape-fing.json` | 3D landscape seen from the Rambla Wilson, with the Facultad de Ingeniería behind: building outlines and heights, ground (water, sand, green areas, streets) and stylized park trees, made by `scripts/build_landscape.py` | [OpenStreetMap](https://www.openstreetmap.org), via the Overpass API | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors |
| `public/data/landscape-pocitos.json` | 3D landscape seen from the Rambla de Pocitos near the Buceo end, looking across the bay: buildings, ground and 30 stylized towers where OpenStreetMap has none on the rambla | [OpenStreetMap](https://www.openstreetmap.org), via the Overpass API | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors |
| `public/data/meteors.json` | 17 main meteor showers: activity, maximum (solar longitude), radiant, speed, ZHR, made by `scripts/build_meteors.py` | International Meteor Organization, [2027 Meteor Shower Calendar](https://www.imo.net/files/meteor-shower/cal2027.pdf) (J. Rendtel, ed.), Table 5 | Facts, with their source |
| Weather forecast (not stored in the repository: asked by the app) | Hourly cloud cover, chance of rain, temperature and wind for the FING, a week ahead | [Open-Meteo.com](https://open-meteo.com) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credited in the app's weather panel |
| `public/data/news.json` | Latest news (title, date, link, a short summary and the picture each site publishes with it), refreshed by `scripts/fetch_news.py` from the sources' RSS feeds | [NASA Ciencia](https://ciencia.nasa.gov/feed/), [ESO](https://www.eso.org/public/spain/news/feed/) and [NOIRLab](https://noirlab.edu/public/es/news/feed/), in Spanish | NASA: public domain (US government work); ESO and NOIRLab: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credited in the app; pictures are shown from the sources' sites |
| `src/i18n/constellations.es.js` | Spanish names of the 88 constellations | José Luis Comellas, *Astronomía*, as listed in [Spanish Wikipedia](https://es.wikipedia.org/w/index.php?title=Anexo:Constelaciones&oldid=175202297) | Names (facts) |

## License

The code is under the [MIT](LICENSE) license. Data files in `public/data/` keep the license of their sources, and each photo in `public/images/` keeps its own license (see [Data](#data)).

---

## Resumen en español

**Astereon** es una app web para observar el cielo de esta noche desde Montevideo y aprender astronomía, pensada primero para el celular. El nombre mezcla *astro* y *estéreo*.

Muestra el cielo de este momento con 1.637 estrellas, el Sol, la Luna con su fase y los planetas. Si tocás un objeto, se abre su ficha: cuánto brilla, dónde está, cuándo sale o se pone y, para 41 objetos, una foto, un texto corto y enlaces para aprender más. En el horizonte está la rambla del Parque Rodó con la Facultad de Ingeniería en 3D, o la Rambla de Pocitos, armadas con datos de OpenStreetMap. Dibuja las figuras y los nombres de las 88 constelaciones y 12 galaxias, cúmulos y nebulosas que se ven sin telescopio, cada uno con su ficha. Muestra en vivo la Estación Espacial Internacional, la estación china Tiangong y el telescopio Hubble, con sus próximas pasadas visibles desde Montevideo. Además tiene un buscador que lleva la vista hasta cualquier objeto o constelación, capas para mostrar u ocultar cosas, un cielo que cambia de color con el Sol (celeste de día, naranja al atardecer; se puede apagar), líneas que enseñan (el ecuador celeste con el polo, la eclíptica con dónde está el Sol cada mes, el meridiano con el cenit y una cuadrícula de altura y acimut, en el grupo "Para aprender" de Capas), un modo rojo para usar afuera de noche y una barra de horas para ver el cielo en cualquier momento, con la hora siempre en el centro y las horas de oscuridad total marcadas. Con ▶ la noche entera pasa en 20 segundos y las estrellas dejan estelas, como en una foto de larga exposición; desde la ficha de cada objeto se puede dibujar su camino durante la noche.

**Estado:** versión 3. La v2 sumó control del tiempo, buscador, constelaciones, cielo profundo, satélites, paisaje de Pocitos, y se instala en el celular y funciona sin internet. La v3 empezó con el clima, los eventos (los próximos 3 meses: lluvias de meteoros, eclipses, conjunciones, lunas llena y nueva, y pasadas de la ISS) y "Esta noche en 30 segundos": la primera vez que abrís la app cada noche, una pantalla de bienvenida te dice si es buena noche para mirar (nubes, Luna y horas de oscuridad), las nubes hora por hora y qué se ve y cuándo. Se vuelve a abrir tocando el clima, arriba a la izquierda (pronóstico de Open-Meteo). También tiene novedades: en el mismo panel que los eventos, una pestaña con las últimas noticias de astronomía en español de NASA Ciencia, ESO y NOIRLab, que se actualizan solas. Y alertas: cada evento se puede agregar al calendario del celular (que avisa aunque la app esté cerrada), y con la app abierta un aviso arriba dice lo que se viene, como "En 12 min pasa la ISS". Y desde la v3, ubicación por GPS: cada vez que abrís la app pide tu ubicación ("Mi ubicación" en Capas) y el cielo, las horas (en la hora del celular), el clima, los eventos y las pasadas de los satélites se calculan donde estés, hasta 65° de latitud; lejos de Montevideo el horizonte es un suelo liso. La ubicación se guarda redondeada (unos 1 km) y solo en el celular.

Todo corre en el navegador, sin servidor propio, y se publica gratis en GitHub Pages. Cada función está pensada para aprender un concepto real de astronomía o de programación.
