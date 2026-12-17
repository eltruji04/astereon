/**
 * Loads the meteor showers (step 31) from public/data/meteors.json, made by
 * scripts/data/build_meteors.py from the IMO's Meteor Shower Calendar.
 */

/** @returns {Promise<Array>} */
export async function loadMeteors() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/meteors.json`);
  if (!response.ok) throw new Error(`Could not load meteors.json (HTTP ${response.status})`);
  const { showers } = await response.json();
  return showers;
}
