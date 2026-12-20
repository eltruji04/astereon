# Astereon

[![Tests and publication](https://github.com/eltruji04/astereon/actions/workflows/deploy.yml/badge.svg)](https://github.com/eltruji04/astereon/actions/workflows/deploy.yml) [![Latest release](https://img.shields.io/github/v/release/eltruji04/astereon?color=8B5CF6)](https://github.com/eltruji04/astereon/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-8B5CF6)](LICENSE)

**Tonight's sky, open to everyone.** A free web app that shows the sky above you right now, helps you recognize what you see, and explains it along the way. Made in Montevideo, mobile-first, and usable anywhere.

🔭 **Open it now:** [eltruji04.github.io/astereon](https://eltruji04.github.io/astereon/). No download, no account and nothing to pay.

🌐 **In English and Spanish.** It opens in your phone's or computer's language (Spanish if it is set to Spanish, English otherwise), and Layers → Language switches it at any time.

*[Leer en español más abajo.](#en-español)*

**Contents:** [Why Astereon](#why-astereon) · [What you can do](#what-you-can-do-with-it) · [Your first night](#your-first-night-with-astereon) · [Concepts](#concepts-you-will-meet) · [Accuracy](#accurate-on-purpose) · [Under the hood](#under-the-hood) · [Data](#data) · [Found a mistake?](#found-a-mistake) · [License](#license) · [En español](#en-español)

| The sky tonight | Tonight in 30 seconds | Jupiter and its moons |
| --- | --- | --- |
| ![The sky from Montevideo at night, with Sirius, Canopus and the Magellanic Clouds over the Facultad de Ingeniería](docs/screenshots/phone-sky.jpg) | ![Tonight's summary: a verdict, the clouds hour by hour and what can be seen](docs/screenshots/phone-tonight.jpg) | ![Jupiter zoomed in with Ganymede, Europa and Callisto, and its card with a Hubble photo](docs/screenshots/phone-card.jpg) |
| **The Milky Way** | **The city from the Lookout** | **A guided tour** |
| ![The Milky Way from Orion to the Southern Cross on a moonless night](docs/screenshots/phone-milkyway.jpg) | ![The city lights and the river seen from the Lookout of the Intendencia, 80 m up, with the Southern Cross above](docs/screenshots/phone-mirador.jpg) | ![The December sky tour stopped at Betelgeuse, with why it is worth a look](docs/screenshots/phone-tour.jpg) |
| **Lines that teach** | **The night in 20 seconds** | **Layers** |
| ![The ecliptic with the Moon and Uranus near it and where the Sun is each month, the celestial equator and the meridian with the zenith](docs/screenshots/phone-lines.jpg) | ![Star trails circling the south celestial pole, like a long-exposure photo](docs/screenshots/phone-trails.jpg) | ![The layers panel with the Simple, Observe and Learn modes](docs/screenshots/phone-layers.jpg) |

![On a computer: Jupiter's card next to the sky, with the ecliptic, the celestial equator and the meridian](docs/screenshots/desktop.jpg)

---

## Why Astereon

Anyone can look up at night and wonder what that bright point is, why the stars turn, or where the Sun will set next month. Astronomy is one of the oldest and most shared human curiosities, yet the tools to explore it are often paid, packed with ads, or written for people who already know the vocabulary.

Astereon wants to close that gap. Its goal is to bring more people to astronomy and to the simple pleasure of observing the sky, freely and with no barriers:

- **Free and open.** The app costs nothing, has no ads, needs no account and keeps no analytics. Its code is open source (MIT) and its data comes from public, citable sources, credited below.
- **Learning by looking.** Every object tells its own story: what it is, how far away it is, why it has that color, where its name comes from, and how to find it tonight. The concepts appear when you need them, not before.
- **Made to go outside.** A summary of tonight, a cloud forecast and a red mode that protects your night vision turn the phone into an observing companion, even without internet.
- **Rooted in a place.** The horizon is a 3D model of Montevideo's waterfront, the Rambla del Parque Rodó with the Facultad de Ingeniería, so the sky on the screen looks like the one you see from the street; or the whole city seen from the Mirador of the Intendencia, 80 m up ("Lookout" in the layers panel). With the phone's GPS, the sky follows you anywhere up to 65° of latitude.

## What you can do with it

### Find out if tonight is worth it

- **Tonight in 30 seconds.** The first time you open the app each night, a welcome screen sums it up: a verdict ("A very good night"…), a sentence that weighs the clouds, the Moon and the hours of full darkness, the clouds hour by hour, and what can be seen and when (the Moon, the planets, passes of the International Space Station, and that night's meteor showers, conjunctions or eclipses).
- **Is it cloudy?** A small summary at the top left shows the forecast for the hour on screen; tapping it opens the night hour by hour, with wind. Forecast by [Open-Meteo](https://open-meteo.com).

### Look up and recognize what you see

- **The sky right now**, drawn as you see it: 1,637 stars with their real colors, the Sun, the Moon with its phase, the planets from Mercury to Neptune, the 88 constellations, the Milky Way, and 12 galaxies, star clusters and nebulae visible without a telescope from the southern sky (the Magellanic Clouds, Omega Centauri, the Orion and Carina nebulae…). The Milky Way appears as a faint glow sprinkled with star dust, brighter where our galaxy is denser, with its dark lanes such as the Coalsack next to the Southern Cross; like the real one, it only shows when the sky is truly dark, and a bright Moon washes it out.
- **Satellites live:** the International Space Station, China's Tiangong station and the Hubble Space Telescope cross the sky in real time, each drawn with its own silhouette, and empty when it enters the Earth's shadow.
- **Search** for a planet, a star or a constellation ("Saturn", "Southern Cross", "M42"; star names in Spanish work too) and the view flies to it. If the horizon or a building hides it, the app says so.
- **Drag and pinch** to look around and zoom (the first time, three short steps show how). Up close, the planets show their disks: Jupiter's bands, Saturn's rings, the phases of Venus and the seas of the Moon. Next to Jupiter appear its four big moons, Io, Europa, Ganymede and Callisto, on the side where they really are tonight (closer to Jupiter than in the real sky, since its disk is drawn enlarged); one behind Jupiter is hidden, and one in Jupiter's shadow shows only its outline.
- **Never lost:** when the object you chose, the Moon or a planet you can see is out of the screen, a small arrow at the edge points to it with its name (violet for the one you chose); tap it and the view flies there.

### Learn as you explore

- **Tap any object** to open its card: how bright it is, where it is now, when it rises, culminates and sets. 50 objects have a text written for Astereon and links to learn more, 41 of them with a photo; Jupiter's moons also tell a curious fact. Every star, even those without a proper name, gets its catalog name ("Beta Hydri", "HR 3803"), its distance in light years, its temperature, what kind of star it is and the story of its name.
- **Guided tours.** "Tours", at the bottom left, takes you from one object to the next and tells you why each one is worth a look. "The December sky" (it changes with the month and with where you are) picks the best of the season that is high in the sky that night: planets, galaxies, clusters, nebulae and bright stars, in one sweep around the sky. Themed tours show the planets of the night, the brightest stars, the nearest ones, nebulae, clusters and galaxies, what the colors of the stars say about their temperature, and how to find the south with the Southern Cross (or the north with the Big Dipper and Polaris). By day, a tour shows the coming night. The texts come from the object cards and the star data, plus when each object is highest that night; finding the south or the north follows English Wikipedia ([Crux](https://en.wikipedia.org/w/index.php?title=Crux&oldid=1389890846), [Asterism](https://en.wikipedia.org/w/index.php?title=Asterism_(astronomy)&oldid=1385427319), [Big Dipper](https://en.wikipedia.org/w/index.php?title=Big_Dipper&oldid=1389888057), [Polaris](https://en.wikipedia.org/w/index.php?title=Polaris&oldid=1386697413)).
- **Modes:** at the top of the layers panel, **Simple** shows just stars, planets and constellations, **Observe** everything in the sky, and **Learn** adds the lines that teach.
- **Lines that teach** ("Learn" in the layers panel): the **celestial equator** with the pole the whole sky turns around; the **ecliptic**, the Sun's yearly path, marked with where the Sun stands on the first day of each month, which shows why the Moon and the planets always appear near it; the **meridian**, where every object reaches its highest point; and an **altitude and azimuth grid** in degrees.
- **Watch the sky move.** ▶ plays a whole night in 20 seconds and the stars leave trails, as in a long-exposure photo: looking south, they draw circles around the south celestial pole. From any card, "See its path tonight" draws that object's path across the sky, with the time every two hours.
- **Day and dusk, too.** The sky changes color with the Sun's altitude and only the objects bright enough for that sky are drawn, so you learn when each one becomes visible.
- **The city's sky.** "City sky" (in the layers panel) shows what the lights of the place leave to the naked eye, from the world atlas of light pollution: the faint stars fade, fewer and fewer towards the horizon, the Milky Way and the faint galaxies and nebulae disappear, and a gray haze rises from the horizon. The panel says how far you can see from where you are ("stars down to magnitude 5.1, a bright suburban sky"). Turned off, the sky is that of a truly dark place.

### Plan ahead

- **Travel in time** with a 12-hour bar that turns like a dial. It marks sunset, sunrise and the fully dark hours, and, under it, what happens during the night: the Moon rising and setting, each planet coming into view or going away, the ISS's passes and the night's events (tap one to go there); arrows change the day, and "Now" returns to the present.
- **What's coming:** the "Events" panel lists the next three months, as seen from where you are: meteor showers (with how many meteors to expect here and whether the Moon will get in the way), full and new Moons, eclipses, conjunctions and the ISS's next passes. Tapping one shows the sky at that moment.
- **Reminders without a server:** add any event to your calendar (Google Calendar, or an .ics file with an alarm), so the phone reminds you even with the app closed. While the app is open, a notice says what is about to happen ("The ISS passes over in 12 min").
- **A special date:** tap the date in the time control to pick any day and time from 1600 to 2400. The sky goes there and looks at what matters most that moment (an eclipse, the Moon, the brightest planet or a well-known constellation), and a panel tells what happened that day in the sky (the Moon, the planets, eclipses, meteor showers, conjunctions) and in the history of astronomy and spaceflight (206 launches, landings and discoveries, with a link to read more). "Make a picture of that day's sky" makes three pictures with the date, the place, that day's story and the Astereon logo: a postal, a chart of the whole sky to print, and a phone story; choose one to download or share.
- **News:** a "News" tab gathers the latest astronomy news from [NASA Science](https://science.nasa.gov), [ESO](https://www.eso.org/public/) and [NOIRLab](https://noirlab.edu/public/), in English, or from [NASA Ciencia](https://ciencia.nasa.gov) and the Spanish pages of [ESO](https://www.eso.org/public/spain/) and [NOIRLab](https://noirlab.edu/public/es/) when the app is in Spanish, refreshed automatically.

### Take it outside

- **Point your phone at the sky.** On a phone, the "Point" button at the bottom right (the first night, a card offers it: "Which star is that?") makes the sky follow the phone with its compass and tilt sensors: a circle in the middle names what you are pointing at, and tapping any object opens its card. "Drawing | Camera" puts the camera's picture behind the stars instead of the drawing, and "Adjust" fixes the compass by dragging the drawing onto the real sky.
- **Red mode** turns the whole app red, the light that least disturbs the eyes' adaptation to the dark, with no white flash when it opens.
- **Install it** on the home screen (on Android, "Install app" in the layers panel; on an iPhone, Share → Add to Home Screen). Once opened, the sky works without internet.
- **Anywhere:** the app asks the GPS each time it opens and computes the sky, the times, the forecast, the events and the satellite passes where you are. Your position is rounded to about 1 km and stays on your phone; only that rounded position is sent to Open-Meteo for the forecast and, outside Montevideo, to OpenStreetMap's Nominatim for the place's name when you make a picture.

## Your first night with Astereon

1. Open the app at dusk and read the welcome screen: it tells you whether the night is good for observing and what to look for.
2. Tap "See the sky", then "Point" at the bottom right (or "Try it" on the card the first night), and hold the phone up: the sky on the screen follows it. If the drawing does not sit on the real sky, tap "Adjust".
3. Tap the brightest point you see. If it does not twinkle, it is probably a planet: its card says which one and when it sets. Not sure where to start? Tap "Tours" and follow the tour of the month.
4. Open the layers panel, turn on **Ecliptic** and notice that the planets and the Moon line up along it.
5. Before going outside, turn on **Red mode**, and give your eyes about twenty minutes to adapt to the dark.

## Concepts you will meet

| Concept | Where it shows up |
| --- | --- |
| Horizontal coordinates (altitude and azimuth) | Where to look: the altitude and azimuth grid, and how high and in which direction each card places its object |
| Equatorial coordinates and the celestial poles | The celestial equator layer; star trails circling the south pole |
| The ecliptic and the zodiac | The ecliptic layer, with the Sun's place each month |
| The Earth's rotation and sidereal time | The time bar and the night timelapse |
| Apparent magnitude | Star sizes, and which objects survive twilight or city light |
| Star color, temperature and distance | Every star card |
| Moon phases and twilight | The Moon's drawing, the dark hours on the time bar, tonight's verdict |
| Ephemerides and conjunctions | Planet positions, the events panel |
| Satellite orbits (orbital elements, SGP4) | The ISS, Tiangong and Hubble, and their passes |
| Meteor showers and radiants | The events panel |
| Light pollution and limiting magnitude (the Bortle scale) | The city's sky: how faint a star you can see from where you are, and why fewer stars show low in the sky |
| The Milky Way and the galactic plane | The Milky Way layer: our galaxy seen from inside, a band around the sky, brightest toward its center in Sagittarius |
| Moons and their orbits | Jupiter's four big moons, which change sides from one night to the next and hide behind Jupiter or in its shadow |
| The Earth's curvature and the dip of the horizon | From the Lookout, 80 m up, the river meets the sky a third of a degree below the true horizon |
| Magnetic and true north (magnetic declination) | Pointing the phone: in Montevideo the compass points almost 12° west of true north, and the app corrects it |

## Accurate on purpose

An app that teaches has to be right. The goal is to place every object within 0.1° of where it really is, and automated tests compare the app with professional references:

- **Stars:** within **0.008°** of [Astropy](https://www.astropy.org) (IAU SOFA/ERFA algorithms) for 22 bright stars at 5 dates, and about 20″ from Stellarium Web.
- **Sun, Moon and planets:** within **0.005°** of NASA's [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/); from Madrid, Sydney and Reykjavik, within **0.004°**. Rise, transit and set times within 2 minutes (Horizons gives whole minutes).
- **Twilight:** the start and end of full darkness within 1 second of Horizons.
- **Satellites:** visible passes over Montevideo within 3 seconds of [Heavens-Above](https://www.heavens-above.com); the ISS's position within 0.05° of Horizons on the day of its orbital data.
- **Events:** the partial solar eclipse of 2027 February 6 seen from Montevideo matches NASA's (Fred Espenak's) tables within a minute and 1 % of obscuration; full and new Moons are within 2 minutes of the US Naval Observatory; meteor-shower maxima within an hour of the International Meteor Organization's calendars; conjunction separations within 0.02° of Horizons.
- **Teaching lines:** the ecliptic passes within 15″ of the Sun as Horizons places it from Montevideo on the first day of each month of 2027.
- **Jupiter's moons:** each moon's place next to Jupiter within 2″ of Horizons (Jupiter's radius is about 20″), and when Io hides behind Jupiter, crosses in front of it or enters its shadow matches Horizons every 10 minutes over two days.
- **Milky Way:** its map follows the galactic plane defined by the IAU (the Hipparcos catalogue's transformation): the band lies within 10° of the plane at every galactic longitude, nothing is drawn 30° or more away from it, it is brightest towards the galactic center in Sagittarius, and the Coalsack is a hole in it where Wikipedia places it.
- **The city's sky:** the 0.1° map is checked against the atlas's own 30″ pixels (in Montevideo, within 0.15 magnitudes of limit), and the limit follows Crumey's own example (21.83 mag/arcsec² → magnitude 6.18) and the values Wikipedia tabulates from him.
- **Stars' facts:** distances checked against Gaia DR3 (half of them within 3.3 %) and temperatures against Gaia DR3 (half within 135 K for cooler stars).

## Under the hood

Astereon is also a learning project in web development, built one step at a time, with code commented to be read and followed. Everything runs in the browser, with no backend: positions are computed on the device at the selected time and drawn on a canvas.

- **Built with:** modern JavaScript (ES modules) and [Vite](https://vite.dev/).
- **Hosting:** GitHub Pages, published automatically by GitHub Actions on every push to `main`.
- **Star catalog:** the [HYG Database](https://codeberg.org/astronexus/hyg), filtered by a Python script (see [Data](#data)). Star positions (precession, sidereal time, altitude/azimuth, refraction) are computed by the app's own code in `src/astro/`.
- **Sun, Moon and planets:** [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT). It also gives rise, set and culmination times for the object card.
- **Fonts:** [Inter](https://github.com/rsms/inter) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the [SIL Open Font License 1.1](https://openfontlicense.org), served with the app through [Fontsource](https://fontsource.org) (no requests to third-party font servers).
- **3D landscapes:** `scripts/data/build_landscape.py` turns OpenStreetMap data (building outlines and floors, coast, parks, streets) into a small model; the app draws it once as a 360° panorama and then only places columns of it on the sky, so dragging stays smooth on a phone.
- **The view from the Mirador ("Lookout"):** `scripts/data/build_mirador.py` (with NumPy) builds the city seen from the Mirador Panorámico of the Intendencia, on the 22nd floor, 80 m above the street. From there almost everything is below the horizon, so the scene has heights above sea level: the ground's comes from the [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) (a surface model, so the lowest value around each point is taken as the ground), and far things sink behind the Earth's curve (with the usual refraction coefficient k = 0.13). The buildings within 1.5 km, and those of 70 m or more up to 5 km, are drawn in 3D with their roofs; the rest of the city is lights on the roofs and along the main streets (specks of roofs by day). The horizon line goes where the river meets the sky, a third of a degree below the true horizon. From up there Torre El Gaucho, next door, rises about 13°, and the Cerro is barely a bump on the horizon: its top is about the height of your eyes.
- **Constellations:** stick figures and names for the 88 constellations, from [d3-celestial](https://github.com/ofrohn/d3-celestial), placed on the sky with the same code as the stars. Names of the less prominent ones appear when zooming in, and they move aside so they never cover a bright star or another name.
- **Milky Way:** `scripts/data/build_milkyway.py` turns the 5 brightness outlines of [d3-celestial](https://github.com/ofrohn/d3-celestial) into a small picture of the whole sky (an equirectangular map in J2000 coordinates, 76 KB), plus a blurred copy for the glow. On each frame the app takes a point every few pixels of the screen, turns it back into a direction on the sky and reads the map there, as it does for the sky's color; then it scatters about 4,800 faint dots fixed on the sky, more where the map is brighter. These dots suggest the countless stars too faint to see one by one: they are not real stars. The Milky Way fades in with the Sun between 15° and 18° below the horizon and is dimmed by up to 80 % by a full Moon above the horizon, an approximation of the app's own.
- **The city's sky:** `scripts/data/build_lightpollution.py` (with NumPy) averages the [New World Atlas of Artificial Night Sky Brightness](https://doi.org/10.5880/gfz.1.4.2016.001) (Falchi et al. 2016: the zenith brightness that artificial light adds, from satellite data of 2015, on a 30″ grid) into blocks of 0.1° and stores each as one byte, the logarithm of its ratio to the natural sky (540 KB from 85° N to 60° S). The app adds the natural sky (22.0 mag/arcsec²) and turns the total into the faintest star a typical observer sees straight up with the straight-line fits of [Crumey (2014)](https://doi.org/10.1093/mnras/stu992), MNRAS 442, 2600 (field factor F = 2). Below that, a star loses 0.3 magnitudes for each extra air mass (Kasten and Young's formula; 0.3 is the "typical site" value of Schaefer 1991, PASP 103, 645), so fewer stars show low in the sky. The atlas gives only the brightness straight up, so the glow near the horizon, the haze's look and its fading at dusk are the app's own approximation. The Milky Way, the deep sky and the constellations use the limit straight up; over the camera the city's sky is not applied (the real one is there).
- **Deep sky:** 12 galaxies, star clusters and nebulae that can be seen without a telescope from Montevideo (the Magellanic Clouds, Omega Centauri, the Orion and Carina nebulae…), from [OpenNGC](https://github.com/mattiaverga/OpenNGC). Each one is drawn at its real size, shaped like a sky-atlas symbol, and has its own card with a photo.
- **Satellites:** [satellite.js](https://github.com/shashwatak/satellite-js) (MIT) runs the SGP4 model on orbital elements from [CelesTrak](https://celestrak.org). The elements change every few hours, so the publishing workflow downloads them before each build and also runs every 6 hours on its own (one request per satellite, within CelesTrak's usage policy). The app finds the visible passes itself: at least 10° high, with a dark sky (Sun 6° below the horizon) and the satellite lit by the Sun.
- **Installable and offline:** a web app manifest and a service worker written by hand (`src/pwa/`), no libraries. When the app is built, a small Vite plugin lists the files to keep on the phone (about 3 MB: code, fonts, star, sky, city-light and landscape data) and gives the worker a version fingerprint, so each publication replaces the old copy. The page and the satellites' orbits are asked from the internet first; everything else from the phone first; card photos are kept the first time they are seen.
- **Weather:** [Open-Meteo](https://open-meteo.com)'s free forecast API (no key, data under CC BY 4.0), asked by each phone at most once an hour; the last forecast is kept in the browser, so it also shows offline.
- **Events:** eclipses, Moon phases and conjunctions are computed with Astronomy Engine for the next 90 days; meteor showers come from the IMO's Meteor Shower Calendar, whose maxima are given as solar longitudes (J2000.0) that the app turns into moments for any year. Expected meteors per hour from Montevideo: the ZHR times the sine of the radiant's highest altitude in the dark; showers whose radiant never rises here (the Quadrantids, the Ursids) are left out.
- **Tonight's summary:** the night is sampled every 10 minutes from sunset to sunrise. A planet counts as visible when it is at least 10° high with the Sun at least 6° below the horizon (the same rule as the ISS's passes). The verdict is the app's own rule, not an official scale: it looks at the forecast's hours of full darkness (Sun below −18°); an hour is clear with at most 30 % cloud cover and 30 % chance of rain, and the Moon spoils it when it is at least half lit and up during at least half of the dark hours.
- **Pointing the phone:** the browser's orientation sensors (the W3C DeviceOrientation events) give three angles; `src/ui/point/orientation.js` turns them into where the camera looks and how the screen is tilted, and the projection gained a roll so the sky turns with the phone. The compass finds magnetic north: in Montevideo it is turned to true north with the magnetic declination, −11.8° (the International Geomagnetic Reference Field, IGRF-14, from the [British Geological Survey](https://geomag.bgs.ac.uk)); elsewhere, and for the phone's own compass errors, "Adjust" does it by hand. Over the camera, the sky is drawn at the camera's field of view, estimated for a typical main camera (about 26 mm equivalent), since browsers do not say what a camera sees. The camera's picture never leaves the phone.
- **Two languages:** every text the user reads is in `src/i18n/es.js` or `src/i18n/en.js`, two files with the same keys (a test checks that neither has a text the other lacks, and another that the code itself contains no Spanish); `src/i18n/index.js` picks one when the app opens. Data files keep their texts as `{"es": …, "en": …}`: the object cards, the history of each day (with links to Spanish or English Wikipedia) and the names of stars, deep-sky objects and meteor showers. In English, constellations go by their official Latin names ("Crux", "Scorpius"). The news come from each source's own feed in that language. Changing the language reloads the page, so every panel is drawn again.
- **What it teaches about the web:** canvas drawing, touch gestures, working with APIs and JSON, progressive web apps, Git and GitHub, and continuous deployment.
- **Tests:** more than 1,600 automated tests with [Vitest](https://vitest.dev/), run before every publication.

### Project structure

The code is split by what it does, so the astronomy can be read and tested without the screen:

```text
src/
├── main.js        entry point: the app's state, drawing the sky, connecting the panels, loading the data
├── app/           larger pieces of wiring: the pictures to share, guided tours, the night playing, positions
├── astro/         astronomy only: time, coordinates, Sun/Moon/planets, satellites, events (no drawing)
├── render/        drawing on the canvas: projection, stars, landscape, sky color, pictures to share
├── ui/            what the user touches, one folder per feature
│   ├── sky/       dragging, zooming and tapping the sky, the arrows at the edge, the first-time steps
│   ├── card/      the object card
│   ├── layers/    the layers panel, red mode, landscape and installing the app
│   ├── time/      the time control
│   ├── search/    the search
│   ├── tonight/   tonight's summary and the weather
│   ├── events/    events, news, calendar and in-app notices
│   ├── point/     pointing the phone at the sky
│   ├── date/      the sky of a special date and its pictures
│   └── tours/     the guided tours
├── services/      loading data files and asking web APIs (weather, place names)
├── pwa/           the service worker (installable and offline)
├── i18n/          every text the user reads, in Spanish and English
└── styles/        CSS, one file per panel
scripts/
├── data/          Python that builds public/data/ from the original catalogs
└── reference/     Python that downloads reference values for the tests (JPL Horizons, Astropy, Gaia…)
tests/             Vitest, with the same folders as src/, and fixtures/ with the reference values
```

### Versions

Astereon follows [Semantic Versioning](https://semver.org/). Versions starting with 0 were its initial development; **1.0.0** is the first version considered stable and complete. From now on, a new **minor** version (1.1.0) adds features, a **patch** (1.0.1) only fixes things, and a new **major** version (2.0.0) means a change that breaks what people already rely on, such as settings saved on the phone or the format of a shared link.

| Version | Main features |
| --- | --- |
| **0.1.0** | The first public release. The sky at the current moment from Montevideo or from wherever you are: stars, the Sun, the Moon and all the planets with detail when zooming in, constellations, deep-sky objects, the ISS and two other satellites, object cards with photos, layers and the lines that teach, red mode, the Parque Rodó and Pocitos landscapes, time control with the night timelapse, search, tonight's summary, weather, events, news, alerts, installable and offline, pointing the phone at the sky, and the sky of a special date with pictures to share |
| **1.0.0** | The first stable version, complete for now. Everything in 0.1.0, plus guided tours, the Milky Way, the city's sky from the world atlas of light pollution, English, edge arrows and the Simple, Observe and Learn modes, the night's events under the time bar, Jupiter's four big moons with their own cards, the view from the Lookout of the Intendencia (which replaces the Pocitos landscape), and a more compact time control and layers panel |

### Run it locally

You need [Node.js](https://nodejs.org/) 26 or newer.

```bash
npm install      # install dependencies
npm run dev      # start a local server at http://localhost:5173/astereon/
npm run build    # build the site into dist/
npm run preview  # serve the built site locally
npm test         # run the automated tests
npm run lint     # look for mistakes with ESLint
npm run format   # format the code with Prettier
```

Every push to `main` runs ESLint, checks the formatting and runs the tests before publishing.

The reference positions used by the tests come from Astropy and JPL Horizons (scripts in `scripts/reference/`). To regenerate the Astropy ones (only needed if the stars or dates change):

```bash
python3 -m venv scripts/.venv
scripts/.venv/bin/pip install -r scripts/requirements.txt
scripts/.venv/bin/python scripts/reference/make_reference_positions.py
```

### Observing location

Until the GPS answers (or if it cannot), the sky is computed for the Faculty of Engineering (Universidad de la República), Parque Rodó, Montevideo: latitude −34.91973°, longitude −56.16687°. Time is shown in the `America/Montevideo` time zone.

With the GPS, the sky is computed for the phone's position instead, rounded to 0.01° (about 1 km; it moves the stars by 0.01° at most), at sea level, with times in the phone's time zone. The position is kept only in the browser (`localStorage`) and sent only to Open-Meteo for the forecast and, when a picture of a special date is made more than 20 km from the FING, to OpenStreetMap's Nominatim for the place's name (once per place). Places closer to the poles than 65° are not used yet: there the Sun can stay up or down for whole days, and the app counts on a sunset every night. More than 20 km from the FING the 3D landscape is replaced by flat ground.


## Data

The data is prepared ahead of time with Python scripts in `scripts/data/` and saved in `public/data/`. Most use only the standard library; the two that read large rasters need NumPy, from the same virtual environment as Astropy (see [Run it locally](#run-it-locally)). The sources are pinned to exact versions and checked by checksum, so the output is reproducible:

```bash
python3 scripts/data/build_stars.py               # stars down to magnitude 5 (default)
python3 scripts/data/build_stars.py --max-mag 6   # another limit
python3 scripts/data/build_constellations.py      # constellation lines and names
python3 scripts/data/build_deepsky.py             # galaxies, clusters and nebulae
python3 scripts/data/build_milkyway.py            # the Milky Way map
scripts/.venv/bin/python scripts/data/build_lightpollution.py   # the city's lights (needs NumPy and the atlas, see the script)
python3 scripts/data/fetch_satellites.py          # satellite orbits (the workflow runs it every 6 hours)
python3 scripts/data/build_history.py             # what happened on each day (dates checked against Wikidata)
python3 scripts/data/build_meteors.py             # the main meteor showers (IMO calendar)
python3 scripts/data/build_landscape.py           # the Parque Rodó landscape (downloads from OpenStreetMap)
scripts/.venv/bin/python scripts/data/build_mirador.py   # the view from the Lookout (needs NumPy, OpenStreetMap and the Copernicus tile, see the script)
python3 scripts/data/fetch_news.py                # the latest news, in Spanish and English (the workflow runs it every 6 hours)
python3 scripts/data/fetch_images.py --only io    # card photos from Wikimedia Commons (all of them without --only)
```

| File | Contents | Source | License |
| --- | --- | --- | --- |
| `public/data/stars.json` | 1,637 stars brighter than magnitude 5: position (J2000), magnitude, color index, constellation and IAU name | [HYG Database v4.4](https://codeberg.org/astronexus/hyg) by David Nash (astronexus) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| | Spanish names for a few stars (e.g. Sirio, Arturo) | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn | BSD-3-Clause |
| `public/data/constellations.json` | Lines, name positions, centers and Latin names of the 88 constellations (J2000) | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, `constellations.lines.json` and `constellations.json` | BSD-3-Clause, Copyright (c) 2015, Olaf Frohn |
| `public/data/milkyway.png` | Map of the Milky Way over the whole sky, 1024 × 512, equirectangular in J2000 coordinates: red, how many of the 5 brightness outlines contain each point (× 51); green, the same blurred by about 0.9°; made by `scripts/data/build_milkyway.py` | [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, `mw.json`, which credits the *Milky Way Outline Catalog* by Jose R. Vieira (its own page is no longer online, so its terms could not be checked) | BSD-3-Clause, Copyright (c) 2015, Olaf Frohn |
| `public/data/lightpollution.png` | How much artificial light brightens the night sky straight up, 3600 × 1451 gray pixels of 0.1° from 85° N to 60° S: 0 under 1 % of the natural sky, else 1 + 25 · (log10(artificial / natural) + 2); made by `scripts/data/build_lightpollution.py` | Falchi, F.; Cinzano, P.; Duriscoe, D.; Kyba, C. C. M.; Elvidge, C. D.; Baugh, K.; Portnov, B.; Rybnikova, N. A.; Furgoni, R. (2016): *Supplement to: The New World Atlas of Artificial Night Sky Brightness*, V. 1.1, GFZ Data Services, [doi:10.5880/gfz.1.4.2016.001](https://doi.org/10.5880/gfz.1.4.2016.001); and the paper: *The new world atlas of artificial night sky brightness*, Science Advances 2(6), e1600377, [doi:10.1126/sciadv.1600377](https://doi.org/10.1126/sciadv.1600377) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): **non-commercial use only**. Astereon is free and has no ads; anyone reusing this file must keep it non-commercial |
| `public/data/deepsky.json` | 12 galaxies, star clusters and nebulae: position (J2000), type, size, magnitude and constellation | [OpenNGC](https://github.com/mattiaverga/OpenNGC) v20260501 by Mattia Verga | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `public/data/satellites.json` | Orbital elements (OMM, for SGP4) of the ISS, Tiangong and Hubble, refreshed by `scripts/data/fetch_satellites.py` | [CelesTrak](https://celestrak.org), from US Space Force data | Freely available; CelesTrak asks for one download per update at most |
| `public/data/cards.json` | Object cards for the Sun, Moon, planets, 22 bright stars, the 12 deep-sky objects, the 3 satellites and Jupiter's 4 big moons: short texts written for Astereon in Spanish and English, links to learn more (Wikipedia in the reader's language), and photo credits | Facts from [NASA](https://www.nasa.gov) and [NASA Science](https://science.nasa.gov) fact pages and English Wikipedia (pinned revisions), listed per card; Montevideo facts computed by the app | Texts: MIT, like the code |
| `public/images/` | 39 photos, reduced to at most 960 px wide by `scripts/data/fetch_images.py` | [Wikimedia Commons](https://commons.wikimedia.org) (NASA, ESA, ESO, NOIRLab and others) | Each photo keeps its own license (public domain, CC0, CC BY or CC BY-SA), shown in its card with its author and a link to its source |
| `public/data/landscape-fing.json` | 3D landscape seen from the Rambla Wilson, with the Facultad de Ingeniería behind: building outlines and heights, ground (water, sand, green areas, streets) and stylized park trees, made by `scripts/data/build_landscape.py` | [OpenStreetMap](https://www.openstreetmap.org), via the Overpass API | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors |
| `public/data/landscape-mirador.json` | The city seen from the Mirador of the Intendencia, 80 m up: buildings near it and the tallest ones in 3D, the rest as lights, and the ground's height to 30 km, made by `scripts/data/build_mirador.py` | Buildings, parks, coast and streets: [OpenStreetMap](https://www.openstreetmap.org), via the Overpass API. Ground heights: Copernicus DEM GLO-30, tile `Copernicus_DSM_COG_10_S35_00_W057_00_DEM` from the [public copy on AWS](https://registry.opendata.aws/copernicus-dem/) (SHA-256 fixed in the script) | OpenStreetMap: [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors. Copernicus DEM: licence *COP-DEM-GLO-30-F Global 30m Full, Free & Open*, which allows reproduction, distribution and adaptation free of charge with this notice: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved". The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. Astereon is not endorsed by them |
| `public/data/meteors.json` | 17 main meteor showers: activity, maximum (solar longitude), radiant, speed, ZHR, made by `scripts/data/build_meteors.py` | International Meteor Organization, [2027 Meteor Shower Calendar](https://www.imo.net/files/meteor-shower/cal2027.pdf) (J. Rendtel, ed.), Table 5 | Facts, with their source |
| `public/data/history.json` | 206 facts of the history of astronomy and spaceflight (launches, landings, discoveries) by day of the year, made by `scripts/data/build_history.py` from the lists in `scripts/data/history_es.json` and `history_en.json` (Spanish and English) | Dates from [Wikidata](https://www.wikidata.org) (launch P619, landing P620 and discovery P575, checked against the list's own dates) or, for 15 events, from the linked NASA, ESO, LIGO or Wikipedia page; "Read more" opens the Wikipedia article in the reader's language | Wikidata: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); texts written for Astereon (MIT) |
| Place names in the pictures (not stored in the repository: asked by the app, only outside Montevideo) | The city, town or village for the GPS position, rounded to 0.01° | OpenStreetMap's [Nominatim](https://nominatim.org), following its [usage policy](https://operations.osmfoundation.org/policies/nominatim/): only when a picture is made, once per place (kept in the browser) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors, credited next to the pictures |
| Weather forecast (not stored in the repository: asked by the app) | Hourly cloud cover, chance of rain, temperature and wind for where you are (rounded to about 1 km), a week ahead | [Open-Meteo.com](https://open-meteo.com) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credited in the app's weather panel |
| `public/data/news.json` and `news-en.json` | Latest news (title, date, link, a short summary and the picture each site publishes with it), in Spanish and in English, refreshed by `scripts/data/fetch_news.py` from the sources' RSS feeds | In Spanish: [NASA Ciencia](https://ciencia.nasa.gov/feed/), [ESO](https://www.eso.org/public/spain/news/feed/) and [NOIRLab](https://noirlab.edu/public/es/news/feed/); in English: [NASA Science](https://science.nasa.gov/feed/), [ESO](https://www.eso.org/public/news/feed/) and [NOIRLab](https://noirlab.edu/public/news/feed/) | NASA: public domain (US government work); ESO and NOIRLab: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credited in the app; pictures are shown from the sources' sites |

## Found a mistake?

An app that teaches has to be right. If a position, a time, a name or a text looks wrong, or something does not work on your phone, please [open an issue](https://github.com/eltruji04/astereon/issues) and say what you saw, where you were, and the date and time the app showed. Suggestions are welcome too.

## License

The code is under the [MIT](LICENSE) license: you are free to use it, study it and build on it. Data files in `public/data/` keep the license of their sources (note that `lightpollution.png` is for non-commercial use only), and each photo in `public/images/` keeps its own license (see [Data](#data)).

---

## En español

**Astereon** es una app web gratuita para mirar el cielo de esta noche, reconocer lo que se ve y aprender astronomía mientras se explora. Nació en Montevideo, está pensada primero para el celular y funciona en cualquier lugar. El nombre une *astro* y *estéreo*: el cielo y la música.

🔭 **Abrila ahora:** [eltruji04.github.io/astereon](https://eltruji04.github.io/astereon/). No hay que descargar nada, crear una cuenta ni pagar.

🌐 **En español y en inglés.** Abre en el idioma del celular o la computadora (en español si está en español, si no en inglés), y en Capas → Idioma se cambia cuando quieras.

| El cielo esta noche | Esta noche en 30 segundos | Júpiter y sus lunas |
| --- | --- | --- |
| ![El cielo desde Montevideo de noche, con Sirio, Canopus y las Nubes de Magallanes sobre la Facultad de Ingeniería](docs/screenshots/phone-sky-es.jpg) | ![El resumen de la noche: veredicto, nubes hora por hora y qué se ve](docs/screenshots/phone-tonight-es.jpg) | ![Júpiter ampliado con Ganimedes, Europa y Calisto, y su ficha con una foto del Hubble](docs/screenshots/phone-card-es.jpg) |

### Por qué existe

Cualquiera puede mirar hacia arriba de noche y preguntarse qué es ese punto brillante, por qué giran las estrellas o dónde se va a poner el Sol el mes que viene. La astronomía es una de las curiosidades más antiguas y compartidas, pero muchas de sus herramientas son pagas, están llenas de publicidad o dan por sabido el vocabulario.

Astereon quiere acercar a más personas a la astronomía y al placer de observar el cielo, **de forma libre y gratuita**: sin publicidad, sin cuentas, sin estadísticas de uso y con el código abierto. Busca que el conocimiento sea **didáctico, accesible y divertido**: cada concepto aparece en el momento en que hace falta, al lado de lo que se está mirando.

### Qué se puede hacer

- **Saber si vale la pena salir.** La primera vez que abrís la app cada noche, una pantalla de bienvenida te dice si es buena noche para mirar (combina nubes, Luna y horas de oscuridad total), muestra las nubes hora por hora y qué se ve y cuándo: la Luna, los planetas, las pasadas de la Estación Espacial Internacional y las lluvias de meteoros, conjunciones o eclipses de esa noche.
- **Reconocer lo que ves.** El cielo de este momento con 1.637 estrellas con su color real, el Sol, la Luna con su fase, los planetas de Mercurio a Neptuno, las 88 constelaciones, la Vía Láctea y 12 galaxias, cúmulos y nebulosas que se ven sin telescopio. Al acercarse a Júpiter aparecen sus cuatro lunas grandes, Ío, Europa, Ganimedes y Calisto, del lado donde están esa noche (más cerca de Júpiter que en el cielo real, porque el disco está agrandado); se puede tocar cada una para ver su ficha. La Vía Láctea es un resplandor tenue con polvo de estrellas, más brillante donde nuestra galaxia es más densa y con sus manchas oscuras, como el Saco de Carbón junto a la Cruz del Sur; como la de verdad, aparece solo con el cielo bien oscuro y la Luna llena la apaga. En Capas, **"Cielo de ciudad"** muestra lo que dejan ver las luces del lugar, según el atlas mundial de la contaminación lumínica: se apagan las estrellas débiles (más cerca del horizonte), desaparecen la Vía Láctea y lo más tenue del cielo profundo, y una bruma sube desde el horizonte. La ISS, la estación china Tiangong y el telescopio Hubble pasan en vivo. El buscador lleva la vista hasta cualquier objeto.
- **Aprender explorando.** Al tocar un objeto se abre su ficha: cuánto brilla, dónde está, cuándo sale, cuándo está más alto y cuándo se pone. 50 objetos tienen un texto propio y enlaces para seguir aprendiendo, 41 con foto (las lunas de Júpiter suman un dato curioso), y toda estrella muestra su distancia, su temperatura, qué tipo de estrella es y de dónde viene su nombre. En Capas, el grupo **"Para aprender"** dibuja el ecuador celeste con el polo, la eclíptica con el lugar del Sol cada mes, el meridiano con el cenit y una cuadrícula de altura y acimut.
- **Recorridos guiados.** El botón "Recorridos", abajo a la izquierda, te lleva de un astro a otro y te cuenta por qué vale la pena mirarlo. "El cielo de diciembre" (cambia con el mes y con el lugar) elige lo mejor de la época que esa noche está alto: planetas, galaxias, cúmulos, nebulosas y estrellas brillantes, en una vuelta por el cielo. Hay también recorridos por tema: los planetas de la noche, las estrellas más brillantes, las más cercanas, nebulosas, cúmulos y galaxias, qué dice el color de una estrella sobre su temperatura, y cómo encontrar el sur con la Cruz del Sur (o el norte con la Osa Mayor y la Polar). De día, el recorrido muestra la noche que viene.
- **Moverse sin perderse.** La primera vez, tres pasos cortos muestran cómo arrastrar, acercar y tocar. Si lo que elegiste, la Luna o un planeta que se ve quedan fuera de la pantalla, una flechita en el borde apunta hacia ahí con su nombre; tocándola, la vista va hasta ahí. Arriba de Capas, tres modos prenden de una vez lo justo (**Simple**), todo lo del cielo (**Observar**) o eso más las líneas que enseñan (**Aprender**).
- **Ver moverse el cielo.** Con ▶ la noche entera pasa en 20 segundos y las estrellas dejan estelas, como en una foto de larga exposición. Desde cada ficha se puede dibujar el camino del objeto durante la noche.
- **Planificar.** Una barra de horas permite ver el cielo en cualquier momento, y debajo dice qué pasa en la noche: cuándo sale y se pone la Luna, cuándo aparece o se va cada planeta, las pasadas de la ISS y los eventos de esa noche. El panel de eventos muestra los próximos tres meses (lluvias de meteoros, eclipses, conjunciones, lunas llena y nueva, pasadas de la ISS), que se pueden agregar al calendario del celular. La pestaña "Novedades" reúne noticias de astronomía de NASA, ESO y NOIRLab en el idioma de la app.
- **Una fecha especial.** Tocando la fecha del control del tiempo se elige cualquier día y hora entre 1600 y 2400: un cumpleaños, el día que llegamos a la Luna o un eclipse que viene. La app muestra qué pasó ese día en el cielo y en la historia de la astronomía y la cohetería, y crea tres imágenes del cielo de ese momento (postal, carta del cielo entero e historia para el celular), con la fecha, el lugar y el logo de Astereon, para descargar, imprimir o compartir.
- **Salir afuera.** En el celular, el botón "Apuntar" de abajo a la derecha (la primera noche lo ofrece una tarjeta: "¿Qué estrella es esa?") hace que el cielo siga al celular: un círculo en el centro nombra lo que apuntás, y "Dibujo | Cámara" pone la cámara detrás de las estrellas. "Ajustar" corrige la brújula arrastrando el dibujo sobre el cielo real. El modo rojo cuida la adaptación de la vista a la oscuridad. La app se instala en el celular y el cielo funciona sin internet. Con el GPS, el cielo se calcula donde estés; la ubicación se guarda redondeada (unos 1 km) y solo en el celular (se manda, así redondeada, al pronóstico y, fuera de Montevideo, a OpenStreetMap para poner el nombre del lugar en las imágenes).
- **Sentirlo propio.** En el horizonte está la rambla del Parque Rodó con la Facultad de Ingeniería en 3D, armada con datos de OpenStreetMap. O toda la ciudad vista desde el Mirador de la Intendencia, a 80 m de altura, con el relieve de Copernicus: desde ahí casi todo queda debajo del horizonte, de noche la ciudad es un mar de luces y el Cerro apenas asoma.

### Precisión

Una app que enseña tiene que estar bien. Pruebas automáticas comparan las posiciones con referencias profesionales (Astropy, JPL Horizons de la NASA, Heavens-Above, el Observatorio Naval de EE. UU. y la International Meteor Organization). Las estrellas coinciden con Astropy a menos de 0,008° y el Sol, la Luna y los planetas con JPL Horizons a menos de 0,005°.

### Cómo está hecha

Todo corre en el navegador, sin servidor propio, y se publica gratis en GitHub Pages. Está escrita en JavaScript con Vite, y los datos se preparan con scripts de Python. Además de una herramienta para observar, es un proyecto para aprender astronomía y programación paso a paso: cada función está pensada alrededor de un concepto real, y más de 1.600 pruebas automáticas cuidan que todo siga funcionando. El código está bajo licencia MIT, y cada dato y cada foto mantienen el crédito y la licencia de su fuente.

Las versiones siguen el [versionado semántico](https://semver.org/lang/es/). Las que empezaban con 0 (la primera fue la **0.1.0**) eran el desarrollo inicial; la **1.0.0** es la primera versión estable y completa por ahora: suma a la 0.1.0 los recorridos guiados, la Vía Láctea, el cielo de ciudad, el inglés, los modos de Capas, las lunas de Júpiter y la vista desde el Mirador de la Intendencia.

### ¿Encontraste un error?

Si una posición, una hora, un nombre o un texto parece estar mal, o algo no anda en tu celular, [abrí un issue](https://github.com/eltruji04/astereon/issues) (se puede escribir en español) contando qué viste, dónde estabas y qué fecha y hora mostraba la app. Las sugerencias también son bienvenidas.
