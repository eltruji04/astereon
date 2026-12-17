// ESLint: catches mistakes (unused variables, undefined names, unreachable
// code). Formatting is Prettier's job (.prettierrc.json), so no style rules here.
import js from "@eslint/js";
import globals from "globals";

export default [
  // Built files, data and the Python scripts are not linted
  { ignores: ["dist/", "public/", "scripts/", "coverage/"] },
  js.configs.recommended,
  // The app runs in the browser...
  { files: ["src/**/*.js"], languageOptions: { globals: globals.browser } },
  // ...except the service worker, which has its own globals (self, caches, clients)
  { files: ["src/pwa/serviceWorker.js"], languageOptions: { globals: globals.serviceworker } },
  // The tests, the build tools and the Vite plugin run in Node
  {
    files: ["tests/**/*.js", "*.config.js", "src/pwa/buildServiceWorker.js"],
    languageOptions: { globals: globals.node },
  },
];
