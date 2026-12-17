/**
 * Loads a 3D landscape made by scripts/data/build_landscape.py: the Rambla del
 * Parque Rodó with the Facultad de Ingeniería behind (step 20) or the
 * Rambla de Pocitos (step 28). Only the chosen one is downloaded.
 * Data © OpenStreetMap contributors (ODbL).
 */

import { landscapeFile } from "../ui/layers/landscapeChoice.js";

/**
 * @param {"fing" | "pocitos"} id
 * @returns {Promise<{rings: number[], ground: Array, buildings: Array, trees: Array}>}
 */
export async function loadLandscape(id) {
  const file = landscapeFile(id);
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`Could not load ${file} (HTTP ${response.status})`);
  return response.json();
}
