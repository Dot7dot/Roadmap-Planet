import * as THREE from '../vendor/three/three.module.min.js';
import { BIOMES } from './config.js';
import { SIZE_TIERS, SPECIES_MAP } from './catalog.js';
import { ENVIRONMENTS } from './environments/index.js';
import { hashString, mulberry32 } from './random.js';
import { PLANET_RADIUS } from './planet-terrain.js?v=mobile-1';
import { planetSeaLevel, terrainSampler, terrainSeed } from './terrain-field.js';
import { createPlanetSurface } from './planet-surface.js?v=mobile-1';
import { createAtmosphere, createCloudLayer, createPlanetRing, createPolarLights } from './planet-atmosphere.js?v=mobile-1';
import { createRoadmapFlag, createSurfaceDecorations } from './planet-decorations.js?v=mobile-1';

function createFireflies(biome, rand, glowTexture) {
  const count = 48;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const radius = PLANET_RADIUS + 0.35 + rand() * 0.68;
    const yaw = rand() * Math.PI * 2;
    const pitch = Math.acos(2 * rand() - 1);
    positions[i * 3] = radius * Math.sin(pitch) * Math.cos(yaw);
    positions[i * 3 + 1] = radius * Math.cos(pitch);
    positions[i * 3 + 2] = radius * Math.sin(pitch) * Math.sin(yaw);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    color: biome.particleColor,
    size: 2.6,
    sizeAttenuation: false,
    map: glowTexture,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
}

function createWalkingSticker(instance, species, texture, popIn, yaw) {
  const rand = mulberry32(hashString(instance.uid));
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.visible = false;

  const aerial = species.isAerial;
  const hopping = species.bodyType === 'slime' || species.bodyType === 'puffball';
  const tier = SIZE_TIERS[species.sizeTier];
  const standardSize = species.bodyType === 'whale' ? 0.70 : hopping ? 0.52 : 0.59;
  const baseSize = standardSize * tier.spriteScale;
  const speed = aerial ? 0.24 + rand() * 0.14 : species.bodyType === 'turtle' ? 0.11 + rand() * 0.05 : 0.18 + rand() * 0.12;
  const spread = species.sizeTier === 'standard' ? (popIn ? 1.4 : 2.6) : 0.75;
  const offset = { standard: 0, large: -0.50, giant: 0.51 }[species.sizeTier];
  const angle = (rand() - 0.5) * spread + offset - yaw;
  const y = (rand() - 0.5) * 1.22;
  const r = Math.sqrt(1 - y * y);
  const position = new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
  const direction = new THREE.Vector3(-position.z, 0, position.x).normalize();
  direction.applyAxisAngle(position, rand() * Math.PI * 2);

  return {
    sprite, position, direction, baseSize, aerial,
    scale: popIn ? 0.05 : baseSize,
    walking: true,
    timer: 2 + rand() * 3.5,
    turnRate: (rand() - 0.5) * 0.55,
    speed: speed * tier.pace,
    hopSpeed: (aerial ? 2.6 : hopping ? 7.4 : 6) * tier.pace,
    hopHeight: (aerial ? 0.07 : hopping ? 0.14 : 0.085) * tier.pace,
    altitude: (aerial ? 0.53 + rand() * 0.22 : 0.23) + (baseSize - standardSize) * 0.32,
    phase: rand() * Math.PI * 2
  };
}

function moveSticker(item, sampleHeight, liquidRadius, dt, reducedMotion) {
  const { sprite, position, direction } = item;
  const image = sprite.material.map.image;
  if (!image) return;

  sprite.visible = true;
  item.scale = reducedMotion ? item.baseSize : THREE.MathUtils.damp(item.scale, item.baseSize, 10, dt);
  const aspect = image.naturalWidth / image.naturalHeight;
  sprite.scale.set(item.scale * Math.min(aspect, 1), item.scale / Math.max(aspect, 1), 1);

  item.timer -= dt;
  if (item.timer <= 0) {
    item.walking = item.aerial || !item.walking || Math.random() >= 0.35;
    item.timer = item.walking ? 2 + Math.random() * 3.5 : 1 + Math.random() * 1.8;
    if (item.walking) {
      direction.applyAxisAngle(position, (Math.random() - 0.5) * 1.3);
      item.turnRate = (Math.random() - 0.5) * 0.65;
    }
  }

  if (item.walking && dt > 0) {
    direction.applyAxisAngle(position, item.turnRate * dt);
    position.addScaledVector(direction, item.speed * dt).normalize();
    direction.addScaledVector(position, -direction.dot(position)).normalize();
  }
  item.phase += dt * (item.walking ? item.hopSpeed : 2.2);

  const elevation = sampleHeight(position.x, position.y, position.z);
  const surface = Math.max(liquidRadius, PLANET_RADIUS + elevation);
  const wave = Math.sin(item.phase);
  let hop = wave * item.hopHeight;
  if (!item.aerial) hop = item.walking ? Math.abs(hop) : wave * 0.015;
  sprite.material.rotation = reducedMotion ? 0 : wave * (item.aerial || !item.walking ? 0.07 : 0.13);
  sprite.position.copy(position).multiplyScalar(surface + item.altitude + hop);
}

export function createPlanetWorld(planet, glowTexture, getTexture, compact) {
  const root = new THREE.Group();
  const biome = BIOMES[planet.biome] || BIOMES.emerald;
  const environment = ENVIRONMENTS[biome.id];
  const hash = hashString(planet.id);
  const seed = terrainSeed(hash);
  const rand = mulberry32(hash);
  const time = { value: 0 };
  const progress = { value: 0 };
  const seaLevel = { value: -0.22 };
  const sampleHeight = terrainSampler(environment, seed);
  const { land, liquid } = createPlanetSurface(biome, environment, sampleHeight, seed, time, progress, seaLevel, compact);
  const atmosphere = createAtmosphere(environment.sky, progress);
  const ring = createPlanetRing(biome, seed);
  const flag = createRoadmapFlag(biome, sampleHeight);
  const fireflies = createFireflies(biome, rand, glowTexture);
  const setSurfaceProgress = createSurfaceDecorations(root, environment, sampleHeight, seed, rand);
  const clouds = createCloudLayer(environment.sky, seed, time, progress, environment.surface.liquid === 'vapor');
  const aurora = environment.surface.liquid === 'ice' ? createPolarLights(seed, time, progress) : null;
  const stickers = new Map();
  root.add(land, liquid, flag.group, atmosphere, clouds, ring, fireflies);
  if (aurora) root.add(aurora);

  return {
    root,
    setProgress(value) {
      progress.value = value;
      seaLevel.value = planetSeaLevel(value);
      liquid.scale.setScalar(1 + seaLevel.value / PLANET_RADIUS);
      liquid.visible = value >= 2;

      setSurfaceProgress(value);
      flag.setProgress(value);
      clouds.visible = value > 27;
      if (aurora) aurora.visible = value > 30;

      const glimmers = THREE.MathUtils.smoothstep(value, 74, 100);
      fireflies.visible = glimmers > 0;
      fireflies.material.opacity = glimmers * 0.65;
      const complete = THREE.MathUtils.smoothstep(value, 94, 100);
      ring.visible = complete > 0;
      ring.material.uniforms.uStrength.value = complete * 0.69;
    },
    syncCreatures(creatures, popIn, yaw) {
      for (const instance of creatures) {
        const species = SPECIES_MAP[instance.speciesId];
        if (!species || stickers.has(instance.uid)) continue;
        const texture = getTexture(species, instance.isShiny);
        const item = createWalkingSticker(instance, species, texture, popIn, yaw);
        root.add(item.sprite);
        stickers.set(instance.uid, item);
      }
    },
    animate(dt, reducedMotion) {
      time.value += dt;
      if (!reducedMotion) {
        root.position.y = Math.sin(time.value * 0.9) * 0.045;
        flag.animate(time.value);
        fireflies.rotation.y -= dt * 0.21;
      }

      const liquidRadius = liquid.visible ? PLANET_RADIUS + seaLevel.value : 0;
      for (const item of stickers.values()) {
        moveSticker(item, sampleHeight, liquidRadius, dt, reducedMotion);
      }
    },
    dispose() {
      const geometries = new Set();
      const materials = new Set();
      root.traverse(object => {
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry && !object.isSprite) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    }
  };
}
