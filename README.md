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
- **Planned libraries and data**, each to be checked before it is added: [Astronomy Engine](https://github.com/cosinekitty/astronomy) for the Sun, Moon and planets, [satellite.js](https://github.com/shashwatak/satellite-js) with orbital data from [CelesTrak](https://celestrak.org) for satellites, star and constellation data from [d3-celestial](https://github.com/ofrohn/d3-celestial), and [Open-Meteo](https://open-meteo.com) for the weather.
- **Accuracy goal:** positions within 0.1° of Stellarium or JPL Horizons, checked with automated tests.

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
```

## Observing location

By default the sky is computed for the Faculty of Engineering (Universidad de la República), Parque Rodó, Montevideo: latitude −34.91973°, longitude −56.16687°. Time is shown in the `America/Montevideo` time zone.

## License

[MIT](LICENSE)

---

## Resumen en español

**Astereon** es una app web para observar el cielo de esta noche desde Montevideo y aprender astronomía, pensada primero para el celular. El nombre mezcla *astro* y *estéreo*.

Muestra el cielo de este momento con las estrellas brillantes, los planetas y la Luna. Si tocás un objeto, se abre su ficha, con foto, datos, cómo encontrarlo y enlaces para aprender más. El horizonte es la silueta de la rambla, primero del Parque Rodó con la Facultad de Ingeniería y después de Pocitos. También tiene un modo rojo para usar de noche y, más adelante, control del tiempo, clima, eventos astronómicos y novedades.

**Estado:** en desarrollo, en la primera etapa. Ya están el proyecto, el repositorio y la publicación automática. El cielo viene después.

Todo corre en el navegador, sin servidor propio, y se publica gratis en GitHub Pages. Cada función está pensada para aprender un concepto real de astronomía o de programación.
