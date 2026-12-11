import { defineConfig } from "vite";
import { buildServiceWorker } from "./src/pwa/buildServiceWorker.js";

export default defineConfig({
  // The site is served from https://eltruji04.github.io/astereon/,
  // so every asset path must start with /astereon/ instead of /.
  base: "/astereon/",
  // satellite.js (step 27) also ships an optional WebAssembly version that
  // runs in a background "worker" and uses top-level await, which only the
  // "es" worker format supports. The app does not use it, but the build
  // still has to be able to process it.
  worker: { format: "es" },
  // Step 29: writes dist/sw.js, the service worker that keeps the app on
  // the phone so it works without internet
  plugins: [buildServiceWorker()],
});
