/**
 * Loads a 3D landscape: the Rambla del Parque Rodó with the Facultad de
 * Ingeniería behind or the Rambla de Pocitos (scripts/data/build_landscape.py),
 * or the city from the Mirador of the Intendencia (scripts/data/build_mirador.py).
 * Only the chosen one is downloaded. Data © OpenStreetMap contributors (ODbL);
 * the Mirador's terrain, Copernicus WorldDEM-30 (see its file's meta).
 */

import { landscapeFile } from "../ui/layers/landscapeChoice.js";

/**
 * @param {"fing" | "pocitos" | "mirador"} id
 * @returns {Promise<{rings: number[], ground: Array, buildings: Array, trees: Array}>}
 */
export async function loadLandscape(id) {
  const file = landscapeFile(id);
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`Could not load ${file} (HTTP ${response.status})`);
  return response.json();
}
