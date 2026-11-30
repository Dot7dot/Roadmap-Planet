import emerald from '../assets/creatures/emerald/catalog.js';
import sakura from '../assets/creatures/sakura/catalog.js';
import amber from '../assets/creatures/amber/catalog.js';
import aurora from '../assets/creatures/aurora/catalog.js';
import nebula from '../assets/creatures/nebula/catalog.js';
import magma from '../assets/creatures/magma/catalog.js';
import aether from '../assets/creatures/aether/catalog.js';
import astral from '../assets/creatures/astral/catalog.js';
import { BIOME_ORDER, BIOMES } from './config.js';

const catalogs = { emerald, sakura, amber, aurora, nebula, magma, aether, astral };
const assetRoot = new URL('../assets/creatures/', import.meta.url);
const placeholder = new URL('placeholder.webp', assetRoot).href;

export const SIZE_TIERS = {
  standard: { label: '一般', multiplier: 1, spriteScale: 1, pace: 1 },
  large: { label: '大型', multiplier: 4, milestone: 60, spriteScale: 2.15, pace: 0.77 },
  giant: { label: '巨型', multiplier: 8, milestone: 100, spriteScale: 3.25, pace: 0.58 }
};

export const SPECIES_MAP = Object.create(null);
export const SPECIES_BY_PLANET = Object.create(null);
export const SPECIES_BY_FAMILY = Object.create(null);

export const SPECIES_LIST = BIOME_ORDER.flatMap(planet => {
  const biomeNumber = String(BIOMES[planet].index).padStart(2, '0');
  const records = catalogs[planet];
  const speciesForPlanet = records.map(record => {
    const speciesNumber = String(record.index).padStart(2, '0');
    const sizeTier = record.sizeTier ?? 'standard';
    const reference = records.find(candidate => candidate.id === record.sizeReferenceId);
    const sizeCm = reference ? reference.sizeCm * SIZE_TIERS[sizeTier].multiplier : record.sizeCm;
    const species = { ...record, planet, code: `RP-${biomeNumber}-${speciesNumber}`, sizeTier, sizeCm };
    SPECIES_MAP[species.id] = species;
    (SPECIES_BY_FAMILY[species.family] ||= []).push(species);
    return species;
  });
  SPECIES_BY_PLANET[planet] = speciesForPlanet;
  return speciesForPlanet;
});

export function getCreatureImageUrls(species, isShiny = false) {
  const directory = new URL(`${species.planet}/${species.id}/`, assetRoot);
  const normal = new URL(encodeURIComponent(species.images.normal), directory).href;
  if (!isShiny) return [normal, placeholder];

  const shiny = new URL(encodeURIComponent(species.images.shiny), directory).href;
  return shiny === normal ? [normal, placeholder] : [shiny, normal, placeholder];
}
