/**
 * Loads the 3D landscape (step 20) made by scripts/build_landscape.py: the
 * Rambla del Parque Rodó with the Facultad de Ingeniería behind.
 * Data © OpenStreetMap contributors (ODbL).
 */

/** @returns {Promise<{rings: number[], ground: Array, buildings: Array, trees: Array}>} */
export async function loadLandscape() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/landscape-fing.json`);
  if (!response.ok) throw new Error(`Could not load landscape-fing.json (HTTP ${response.status})`);
  return response.json();
}
