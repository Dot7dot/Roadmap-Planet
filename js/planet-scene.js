import * as THREE from '../vendor/three/three.module.min.js';
import { getCreatureImageUrls } from './catalog.js';
import { ENVIRONMENTS } from './environments/index.js';
import { mulberry32 } from './random.js';
import { createPlanetWorld } from './planet-world.js';

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 1.60;
const DEFAULT_PITCH = 0.22;
const DEFAULT_YAW = -0.18;

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.30, '#ffffffb0');
  glow.addColorStop(0.68, '#ffffff30');
  glow.addColorStop(1, '#ffffff00');
  context.fillStyle = glow;
  context.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

function createStarfield(glowTexture) {
  const count = 390;
  const rand = mulberry32(1903);
  const vertices = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [0xa6c9f8, 0xfbe7cc, 0xdbe7ff, 0x8cebe8].map(color => new THREE.Color(color));
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    vertices[i * 3] = (rand() - 0.5) * 27;
    vertices[i * 3 + 1] = (rand() - 0.5) * 19;
    vertices[i * 3 + 2] = -8 - rand() * 13;
    tint.copy(palette[i % palette.length]).multiplyScalar(0.24 + rand() * 0.76).toArray(colors, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    map: glowTexture, size: 3.2, sizeAttenuation: false, vertexColors: true,
    transparent: true, opacity: 0.78, depthWrite: false, toneMapped: false
  }));
}

function createTextureCache(redraw) {
  const entries = new Map();
  const loader = new THREE.ImageLoader();

  return {
    get(species, isShiny) {
      const urls = getCreatureImageUrls(species, isShiny);
      const key = urls[0];
      if (entries.has(key)) return entries.get(key);

      const texture = new THREE.Texture();
      texture.colorSpace = THREE.SRGBColorSpace;
      entries.set(key, texture);
      function load(index) {
        loader.load(urls[index], image => {
          if (entries.get(key) !== texture) return;
          texture.image = image;
          texture.needsUpdate = true;
          redraw();
        }, undefined, () => {
          if (entries.get(key) === texture && index + 1 < urls.length) load(index + 1);
        });
      }
      load(0);
      return texture;
    },
    clear() {
      for (const texture of entries.values()) texture.dispose();
      entries.clear();
    }
  };
}

export function createPlanetScene({ stage, canvas, onStatus, onZoom }) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL 2 is unavailable');

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.25, 3.25, 3.25, -3.25, 0.1, 65);
  camera.position.set(0, 0.28, 10);
  const pivot = new THREE.Group();
  pivot.rotation.set(DEFAULT_PITCH, DEFAULT_YAW, 0);
  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.95);
  keyLight.position.set(-4, 6, 5);
  const rim = new THREE.DirectionalLight(0x7bcde9, 1.28);
  rim.position.set(3, 1, -5);
  const glowTexture = createGlowTexture();
  const stars = createStarfield(glowTexture);
  scene.add(pivot, keyLight, rim, stars, new THREE.HemisphereLight(0xcfe4ff, 0x454759, 1.26));

  const textures = createTextureCache(requestFrame);
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointers = new Map();
  let visible = false;
  let contextLost = false;
  let frameId = null;
  let lastFrame = null;
  let status = 'loading';
  let world;
  let worldId;
  let worldBiome;
  let targetProgress = 0;
  let visualProgress = 0;
  let targetZoom = 1;
  let targetPitch = DEFAULT_PITCH;
  let targetYaw = DEFAULT_YAW;
  let lastInteraction = -Infinity;

  function reportStatus(value) {
    if (status === value) return;
    status = value;
    onStatus(value);
  }

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    const viewSpan = 3.3 / Math.min(width, height);
    camera.left = -width * viewSpan;
    camera.right = width * viewSpan;
    camera.top = height * viewSpan;
    camera.bottom = -height * viewSpan;
    camera.updateProjectionMatrix();

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2_200_000 / (width * height)));
    if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    requestFrame();
  }

  function requestFrame() {
    if (frameId === null && visible && world && !contextLost && !document.hidden) {
      frameId = requestAnimationFrame(animate);
    }
  }

  function stopFrames() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    lastFrame = null;
  }

  function animate(now) {
    frameId = null;
    const reduced = motionPreference.matches;
    const dt = reduced || lastFrame === null ? 0 : Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    if (!reduced && pointers.size === 0 && now - lastInteraction > 2800) targetYaw += dt * 0.16;
    pivot.rotation.x = reduced ? targetPitch : THREE.MathUtils.damp(pivot.rotation.x, targetPitch, 19, dt);
    pivot.rotation.y = reduced ? targetYaw : THREE.MathUtils.damp(pivot.rotation.y, targetYaw, 19, dt);

    if (camera.zoom !== targetZoom) {
      camera.zoom = reduced || Math.abs(targetZoom - camera.zoom) < 0.001
        ? targetZoom : THREE.MathUtils.damp(camera.zoom, targetZoom, 12, dt);
      camera.updateProjectionMatrix();
    }

    if (visualProgress !== targetProgress) {
      visualProgress = reduced || Math.abs(targetProgress - visualProgress) < 0.02
        ? targetProgress : THREE.MathUtils.damp(visualProgress, targetProgress, 6.5, dt);
      world.setProgress(visualProgress);
    }

    world.animate(dt, reduced);
    renderer.render(scene, camera);
    reportStatus('ready');
    if (!reduced) requestFrame();
  }

  function setZoom(value) {
    targetZoom = THREE.MathUtils.clamp(value, MIN_ZOOM, MAX_ZOOM);
    onZoom({
      percent: Math.round(targetZoom * 100),
      atMin: targetZoom === MIN_ZOOM,
      atMax: targetZoom === MAX_ZOOM
    });
    requestFrame();
  }

  function setPlanet(planet, progress) {
    const switched = worldId !== planet.id;
    const rebuild = switched || worldBiome !== planet.biome;
    targetProgress = progress;
    if (rebuild) {
      if (world) {
        pivot.remove(world.root);
        world.dispose();
        textures.clear();
      }
      world = createPlanetWorld(planet, glowTexture, textures.get);
      worldId = planet.id;
      worldBiome = planet.biome;
      const { sky } = ENVIRONMENTS[planet.biome] || ENVIRONMENTS.emerald;
      rim.color.setHex(sky.horizon).lerp(new THREE.Color(0xc1ddff), 0.46);
      visualProgress = progress;
      world.setProgress(progress);
      pivot.add(world.root);

      if (switched) {
        targetPitch = DEFAULT_PITCH;
        targetYaw = DEFAULT_YAW;
        pivot.rotation.set(targetPitch, targetYaw, 0);
        setZoom(1);
        camera.zoom = targetZoom;
        camera.updateProjectionMatrix();
      }
    }
    world.syncCreatures(planet.creatures, !rebuild && !motionPreference.matches, pivot.rotation.y);
    requestFrame();
  }

  function pinchedDistance() {
    const [first, second] = pointers.values();
    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size === 2) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    lastInteraction = performance.now();
  });

  canvas.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const pinchStart = pointers.size === 2 ? pinchedDistance() : 0;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous.x = event.clientX;
    previous.y = event.clientY;
    lastInteraction = performance.now();
    if (pointers.size === 2) {
      if (pinchStart > 1) setZoom(targetZoom * pinchedDistance() / pinchStart);
    } else {
      targetYaw += dx * 0.008;
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.008, -0.95, 1.05);
      requestFrame();
    }
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (pointers.delete(event.pointerId)) lastInteraction = performance.now();
    });
  }

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    lastInteraction = performance.now();
    setZoom(targetZoom * Math.exp(-event.deltaY * unit * 0.0017));
  }, { passive: false });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    pointers.clear();
    stopFrames();
    reportStatus('failed');
  });

  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    reportStatus('loading');
    requestFrame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopFrames();
    else requestFrame();
  });
  motionPreference.addEventListener('change', () => {
    lastFrame = null;
    requestFrame();
  });
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);

  return {
    setPlanet,
    show() {
      if (visible) return;
      visible = true;
      resize();
    },
    hide() {
      visible = false;
      pointers.clear();
      stopFrames();
    },
    zoomBy(factor) {
      lastInteraction = performance.now();
      setZoom(targetZoom * factor);
    },
    resetZoom() {
      setZoom(1);
    }
  };
}
