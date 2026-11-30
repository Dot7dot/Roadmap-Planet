import { BIOMES } from './config.js';
import { ENVIRONMENTS } from './environments/index.js';
import { SIZE_TIERS, SPECIES_MAP, getCreatureImageUrls } from './catalog.js';
import { hashString, mulberry32 } from './random.js';
import { bindPlanetInput, MIN_ZOOM, MAX_ZOOM } from './planet-input.js?v=design-ux-1';
import { planetSeaLevel, terrainNoise, terrainSampler, terrainSeed } from './terrain-field.js';

const MAP_WIDTH = 256;
const MAP_HEIGHT = 128;
const DISC_SIZE = 208;
const TAU = 2 * Math.PI;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, amount) => a + (b - a) * amount;
const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];

function sampleTerrain(environment, seed) {
  const heightAt = terrainSampler(environment, seed);
  const heights = new Float32Array(MAP_WIDTH * MAP_HEIGHT);
  const grains = new Float32Array(heights.length);
  for (let row = 0; row < MAP_HEIGHT; row++) {
    const latitude = row * Math.PI / (MAP_HEIGHT - 1);
    const y = Math.cos(latitude);
    const radius = Math.sin(latitude);
    for (let column = 0; column < MAP_WIDTH; column++) {
      const longitude = column * TAU / MAP_WIDTH;
      const x = radius * Math.cos(longitude);
      const z = radius * Math.sin(longitude);
      const i = row * MAP_WIDTH + column;
      heights[i] = heightAt(x, y, z);
      grains[i] = terrainNoise(x * 32 + seed, y * 32, z * 32) * 0.15;
    }
  }
  return { heights, grains };
}

function colorTerrain({ heights, grains }, surface, progress) {
  const texture = new Uint8ClampedArray(heights.length * 3);
  const low = rgb(surface.low), mid = rgb(surface.mid), high = rgb(surface.high);
  const shore = rgb(surface.shore), cliff = rgb(surface.cliff);
  const deep = rgb(surface.waterDeep), shallow = rgb(surface.waterShallow);
  const growth = clamp(progress / 55, 0, 1);
  const sea = planetSeaLevel(progress);
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i];
    const column = i % MAP_WIDTH;
    const east = heights[i - column + (column + 1) % MAP_WIDTH] - h;
    const south = heights[Math.min(i + MAP_WIDTH, heights.length - 1)] - h;
    const rocky = clamp(Math.hypot(east, south) * 13 - 0.19, 0, 0.72);
    const coast = progress >= 2 ? 0.68 * (1 - clamp(Math.abs(h - sea) / surface.shoreWidth, 0, 1)) : 0;
    const wet = progress >= 2 && h < sea;
    const shallows = 1 - clamp((sea - h) / 0.20, 0, 1);
    const relief = clamp(1 + (south + east * 0.45) * 5, 0.68, 1.3) + grains[i];
    for (let channel = 0; channel < 3; channel++) {
      const dry = mix(low[channel], mid[channel], clamp((h + 0.04) * 6, 0, 1));
      const upland = mix(dry, high[channel], clamp((h - 0.13) * 3.4, 0, 1));
      const terrain = mix(92 + cliff[channel] * 0.22, mix(upland, cliff[channel], rocky), growth);
      texture[i * 3 + channel] = wet
        ? mix(deep[channel], shallow[channel], shallows) * (1 + grains[i] * 0.55)
        : mix(terrain, shore[channel], coast) * relief;
    }
  }
  return texture;
}

function createDisc() {
  const surface = document.createElement('canvas');
  surface.width = surface.height = DISC_SIZE;
  const context = surface.getContext('2d');
  if (!context) throw new Error('Canvas drawing is unavailable');
  const image = context.createImageData(DISC_SIZE, DISC_SIZE);
  const normals = new Float32Array(DISC_SIZE * DISC_SIZE * 3);
  const light = new Float32Array(DISC_SIZE * DISC_SIZE);

  for (let y = 0; y < DISC_SIZE; y++) {
    for (let x = 0; x < DISC_SIZE; x++) {
      const nx = (2 * x + 1) / DISC_SIZE - 1;
      const ny = 1 - (2 * y + 1) / DISC_SIZE;
      const depth = 1 - nx * nx - ny * ny;
      if (depth <= 0) continue;
      const nz = Math.sqrt(depth);
      const i = y * DISC_SIZE + x;
      normals.set([nx, ny, nz], i * 3);
      light[i] = 0.45 + Math.max(0, -nx * 0.48 + ny * 0.61 + nz * 0.61) * 0.60;
      image.data[i * 4 + 3] = Math.min(255, depth * DISC_SIZE * 78);
    }
  }

  return (texture, pitch, yaw) => {
    const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    for (let i = 0; i < light.length; i++) {
      if (!light[i]) continue;
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
      const localY = ny * cosPitch + nz * sinPitch;
      const localZ = nz * cosPitch - ny * sinPitch;
      const u = (Math.atan2(nx * sinYaw + localZ * cosYaw, nx * cosYaw - localZ * sinYaw) / TAU + 1) * MAP_WIDTH;
      const v = Math.acos(clamp(localY, -1, 1)) * (MAP_HEIGHT - 1) / Math.PI;
      const column = Math.floor(u) % MAP_WIDTH;
      const next = (column + 1) % MAP_WIDTH;
      const north = Math.floor(v) * MAP_WIDTH;
      const south = Math.min(north + MAP_WIDTH, (MAP_HEIGHT - 1) * MAP_WIDTH);
      const du = u % 1, dv = v % 1;
      for (let channel = 0; channel < 3; channel++) {
        const upper = mix(texture[(north + column) * 3 + channel], texture[(north + next) * 3 + channel], du);
        const lower = mix(texture[(south + column) * 3 + channel], texture[(south + next) * 3 + channel], du);
        image.data[i * 4 + channel] = mix(upper, lower, dv) * light[i];
      }
    }
    context.putImageData(image, 0, 0);
    return surface;
  };
}

export function createCanvasPlanetScene({ stage, canvas, onStatus, onZoom }) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas drawing is unavailable');

  const renderDisc = createDisc();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  const images = new Map();
  let id, biome, environment, terrain, texture, progress;
  let creatures = [];
  let visible = false, frame = null, last = 0, time = 0;
  let width = 0, height = 0, ratio = 1;
  let pitch = 0.22, yaw = -0.18, zoom = 1, lastInput = 0;

  function requestFrame() {
    if (frame === null && visible && texture && width && height && !document.hidden) {
      frame = requestAnimationFrame(draw);
    }
  }

  function stopFrames() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    last = 0;
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    requestFrame();
  }

  function setZoom(value) {
    zoom = clamp(value, MIN_ZOOM, MAX_ZOOM);
    onZoom({ percent: Math.round(zoom * 100), atMin: zoom === MIN_ZOOM, atMax: zoom === MAX_ZOOM });
    requestFrame();
  }

  function loadImage(species, shiny) {
    const urls = getCreatureImageUrls(species, shiny);
    if (!images.has(urls[0])) {
      const image = new Image();
      let index = 0;
      image.onload = requestFrame;
      image.onerror = () => {
        index++;
        if (index < urls.length) image.src = urls[index];
      };
      image.src = urls[0];
      images.set(urls[0], image);
    }
    return images.get(urls[0]);
  }

  function draw(now) {
    frame = null;
    if (!motion.matches && last && now - last < 33) {
      requestFrame();
      return;
    }
    const dt = last && !motion.matches ? Math.min(0.07, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    if (now - lastInput > 2400 && !input.active) yaw += dt * 0.16;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    const radius = Math.min(width, height) * 0.304 * zoom;
    const x = width / 2;
    const y = height / 2 + radius * 0.12;
    const [r, g, b] = rgb(environment.sky.horizon);
    const glow = context.createRadialGradient(x, y, radius * 0.95, x, y, radius * 1.15);
    glow.addColorStop(0, `rgba(${r},${g},${b},0.38)`);
    glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
    context.fillStyle = glow;
    context.fillRect(x - radius * 1.15, y - radius * 1.15, radius * 2.3, radius * 2.3);

    function ring(from, to) {
      context.strokeStyle = '#' + biome.ringColor.toString(16).padStart(6, '0');
      context.globalAlpha = 0.39;
      for (const scale of [1.28, 1.39, 1.45]) {
        context.beginPath();
        context.ellipse(x, y, radius * scale, radius * scale * 0.28, -0.25, from, to);
        context.lineWidth = 1 + radius * 0.013;
        context.stroke();
      }
      context.globalAlpha = 1;
    }
    if (progress === 100) ring(Math.PI, TAU);
    context.drawImage(renderDisc(texture, pitch, yaw), x - radius, y - radius, radius * 2, radius * 2);
    if (progress === 100) ring(0, Math.PI);

    const flagY = y - radius * Math.cos(pitch);
    context.fillStyle = '#dbe5ec';
    context.fillRect(x, flagY - radius * 0.32, Math.max(1, radius * 0.013), radius * 0.32);
    context.fillStyle = '#' + biome.flagColor.toString(16).padStart(6, '0');
    context.beginPath();
    context.moveTo(x, flagY - radius * 0.31);
    context.lineTo(x + radius * 0.24, flagY - radius * 0.24);
    context.lineTo(x, flagY - radius * 0.19);
    context.fill();

    const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
    for (const creature of creatures) {
      const { image } = creature;
      if (!image.naturalWidth) continue;
      const angle = creature.angle + yaw + time * creature.speed;
      const px = Math.sin(angle) * creature.span;
      const z = Math.cos(angle) * creature.span;
      const py = creature.y * cosPitch - z * sinPitch;
      const front = creature.y * sinPitch + z * cosPitch;
      if (front < 0.03) continue;
      const offset = creature.hover + Math.sin(time * 4 + creature.angle) * 0.026;
      const s = radius * creature.scale * 0.26;
      const w = s * Math.min(1, image.naturalWidth / image.naturalHeight);
      const h = s * Math.min(1, image.naturalHeight / image.naturalWidth);
      context.drawImage(image, x + px * radius * offset - w / 2, y - py * radius * offset - h / 2, w, h);
    }
    if (stage.dataset.scene !== 'compatible') onStatus('compatible');
    if (!motion.matches) requestFrame();
  }

  const input = bindPlanetInput(canvas, {
    rotate(dx, dy) {
      yaw += dx * 0.008;
      pitch = clamp(pitch + dy * 0.008, -0.95, 1.05);
      requestFrame();
    },
    zoom: factor => setZoom(zoom * factor),
    interact: () => { lastInput = performance.now(); }
  });
  window.addEventListener('resize', resize, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopFrames();
    else requestFrame();
  }, { signal });
  if (motion.addEventListener) motion.addEventListener('change', requestFrame, { signal });
  else motion.addListener(requestFrame);

  return {
    setPlanet(planet, nextProgress) {
      const nextBiome = BIOMES[planet.biome] || BIOMES.emerald;
      const switched = id !== planet.id;
      const changed = switched || nextBiome !== biome;
      if (changed) {
        id = planet.id;
        biome = nextBiome;
        environment = ENVIRONMENTS[biome.id];
        terrain = sampleTerrain(environment, terrainSeed(hashString(id)));
        images.clear();
      }
      if (switched) {
        yaw = -0.18;
        pitch = 0.22;
        time = 0;
        setZoom(1);
      }
      if (changed || progress !== nextProgress) {
        progress = nextProgress;
        texture = colorTerrain(terrain, environment.surface, progress);
      }
      creatures = (planet.creatures || []).map(instance => {
        const species = SPECIES_MAP[instance.speciesId];
        if (!species) return null;
        const tier = SIZE_TIERS[species.sizeTier];
        const random = mulberry32(hashString(instance.uid));
        const y = (random() - 0.5) * 1.24;
        return {
          image: loadImage(species, instance.isShiny), y, span: Math.sqrt(1 - y * y),
          angle: (random() - 0.5) * 2.4, scale: tier.spriteScale,
          speed: (0.16 + random() * 0.17) * tier.pace,
          hover: (species.isAerial ? 1.19 : 1.06) + (tier.spriteScale - 1) * 0.055
        };
      }).filter(Boolean);
      requestFrame();
    },
    show() {
      if (visible) return;
      visible = true;
      resize();
    },
    hide() {
      visible = false;
      input.clear();
      stopFrames();
    },
    zoomBy: factor => setZoom(zoom * factor),
    resetZoom: () => setZoom(1),
    dispose() {
      visible = false;
      stopFrames();
      input.dispose();
      events.abort();
      if (!motion.addEventListener) motion.removeListener(requestFrame);
      images.clear();
    }
  };
}
