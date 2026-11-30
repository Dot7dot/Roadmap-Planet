import * as THREE from '../vendor/three/three.module.min.js';

export const PLANET_RADIUS = 2.02;
export const ELEVATION_HEIGHT = 0.23;
export const WATER_RADIUS = PLANET_RADIUS - 0.009;

function latticeValue(x, y, z) {
  let hash = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(z, 2798796415);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return ((hash ^ (hash >>> 16)) >>> 0) * (2 / 0xffffffff) - 1;
}

function terrainNoise(x, y, z) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = THREE.MathUtils.smoothstep(x - i, 0, 1);
  const v = THREE.MathUtils.smoothstep(y - j, 0, 1);
  const w = THREE.MathUtils.smoothstep(z - k, 0, 1);
  const { lerp } = THREE.MathUtils;
  const near = lerp(
    lerp(latticeValue(i, j, k), latticeValue(i + 1, j, k), u),
    lerp(latticeValue(i, j + 1, k), latticeValue(i + 1, j + 1, k), u), v
  );
  const far = lerp(
    lerp(latticeValue(i, j, k + 1), latticeValue(i + 1, j, k + 1), u),
    lerp(latticeValue(i, j + 1, k + 1), latticeValue(i + 1, j + 1, k + 1), u), v
  );
  return lerp(near, far, w);
}

export function computeElevation(x, y, z, seed) {
  const continents = terrainNoise(x * 1.93 + seed, y * 1.93 + 4.4, z * 1.93 + 7.3);
  const hills = terrainNoise(x * 4.7 - 4.2, y * 4.7 + seed, z * 4.7 - 6.1);
  const ridges = terrainNoise(x * 9.5 + 9.4, y * 9.5 - 5, z * 9.5 + seed);
  return continents * 0.86 + hills * 0.34 + ridges * 0.12 + Math.max(0, y - 0.78) * 0.53;
}

function createSurfaceGeometry(seed) {
  const land = new THREE.SphereGeometry(PLANET_RADIUS, 88, 56);
  const waterScale = WATER_RADIUS / PLANET_RADIUS;
  const water = land.clone().scale(waterScale, waterScale, waterScale);
  const { position, normal } = land.attributes;
  const elevations = new Float32Array(position.count);
  const unit = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();
  const sample = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const sideways = new THREE.Vector3(1, 0, 0);
  const epsilon = 0.001;

  for (let i = 0; i < position.count; i++) {
    unit.fromBufferAttribute(normal, i).normalize();
    const elevation = computeElevation(unit.x, unit.y, unit.z, seed);
    const radius = PLANET_RADIUS + elevation * ELEVATION_HEIGHT;
    elevations[i] = elevation;
    position.setXYZ(i, unit.x * radius, unit.y * radius, unit.z * radius);

    // Differentiate along the sphere to keep the displaced normals continuous at the UV seam.
    tangent.crossVectors(Math.abs(unit.y) > 0.95 ? sideways : up, unit).normalize();
    bitangent.crossVectors(unit, tangent);
    sample.copy(unit).addScaledVector(tangent, epsilon).normalize();
    const slopeU = (computeElevation(sample.x, sample.y, sample.z, seed) - elevation) * ELEVATION_HEIGHT / epsilon;
    sample.copy(unit).addScaledVector(bitangent, epsilon).normalize();
    const slopeV = (computeElevation(sample.x, sample.y, sample.z, seed) - elevation) * ELEVATION_HEIGHT / epsilon;
    sample.copy(unit).multiplyScalar(radius).addScaledVector(tangent, -slopeU).addScaledVector(bitangent, -slopeV).normalize();
    normal.setXYZ(i, sample.x, sample.y, sample.z);
  }

  const elevation = new THREE.BufferAttribute(elevations, 1);
  land.setAttribute('aElevation', elevation);
  water.setAttribute('aElevation', elevation);
  land.computeBoundingSphere();
  return { land, water };
}

function applySurfaceShader(material, uniforms, fragmentUniforms, surfaceColor, surfaceNormal = '') {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `
      attribute float aElevation;
      varying float vElevation;
      varying vec3 vSurface;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vElevation = aElevation;
      vSurface = normalize(position);
    `);
    shader.fragmentShader = `
      varying float vElevation;
      varying vec3 vSurface;
      ${fragmentUniforms}
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${surfaceColor}
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      ${surfaceNormal}
    `);
  };
}

export function createPlanetSurface(biome, seed, time, progress) {
  const geometry = createSurfaceGeometry(seed);
  const landMaterial = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.03 });
  landMaterial.customProgramCacheKey = () => 'planet-land';
  applySurfaceShader(landMaterial, {
    uProgress: progress,
    uSand: { value: new THREE.Color(biome.lushMid).lerp(new THREE.Color(0xe7d7a4), 0.6) },
    uLow: { value: new THREE.Color(biome.lushLow) },
    uMid: { value: new THREE.Color(biome.lushMid) },
    uHigh: { value: new THREE.Color(biome.lushHigh) },
    uDry: { value: new THREE.Color(0x60566b) },
    uRock: { value: new THREE.Color(0xa29391) }
  }, `
    uniform float uProgress;
    uniform vec3 uSand, uLow, uMid, uHigh, uDry, uRock;
  `, `
    float grain = sin(vSurface.x * 98.0 + sin(vSurface.z * 57.0))
                  * sin(vSurface.y * 101.0 - vSurface.z * 73.0);
    float height = vElevation + grain * 0.018;
    vec3 dry = mix(uDry, uRock, smoothstep(-0.37, 0.75, height));
    vec3 land = mix(uLow, uMid, smoothstep(-0.05, 0.36, height));
    land = mix(land, uHigh, smoothstep(0.38, 0.80, height));
    float shoreline = (1.0 - smoothstep(0.06, 0.19, height)) * smoothstep(6.0, 23.0, uProgress);
    land = mix(land, uSand, shoreline * 0.77);
    diffuseColor.rgb *= mix(dry, land, smoothstep(0.0, 47.0, uProgress)) * (0.97 + grain * 0.045);
  `);

  const waterMaterial = new THREE.MeshStandardMaterial({
    color: biome.waterColor,
    emissive: biome.waterEmissive,
    emissiveIntensity: biome.id === 'magma' ? 0.45 : 0.22,
    roughness: biome.id === 'magma' ? 0.48 : 0.25,
    metalness: 0.11
  });
  waterMaterial.customProgramCacheKey = () => 'planet-water';
  applySurfaceShader(waterMaterial, {
    uTime: time,
    uShallows: { value: new THREE.Color(biome.waterColor).lerp(new THREE.Color(0xdaf9ef), 0.55) }
  }, `
    uniform float uTime;
    uniform vec3 uShallows;
  `, `
    float wave = sin(vSurface.x * 56.0 + vSurface.z * 62.0 + sin(vSurface.y * 23.0) * 2.5 - uTime * 1.06);
    float ripple = cos(vSurface.y * 76.0 - vSurface.z * 58.0 + sin(vSurface.x * 29.0) * 2.0 + uTime * 0.68);
    float shallow = smoothstep(-0.46, 0.035, vElevation);
    diffuseColor.rgb = mix(diffuseColor.rgb * 0.53, mix(diffuseColor.rgb, uShallows, 0.43), shallow);
    diffuseColor.rgb *= 0.98 + (wave + ripple) * 0.016;
  `, `
    normal = normalize(normal + vec3(wave * 0.015, ripple * 0.016, 0.0));
  `);

  return {
    land: new THREE.Mesh(geometry.land, landMaterial),
    water: new THREE.Mesh(geometry.water, waterMaterial)
  };
}

export function createAtmosphere(biome) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(biome.haloColor) }, uStrength: { value: 0.26 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vNormal;
      void main() {
        float depth = max(0.0, normalize(vNormal).z);
        float rim = pow(1.0 - depth, 2.8) * smoothstep(0.0, 0.39, depth);
        gl_FragColor = vec4(uColor, rim * uStrength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  return new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS * 1.12, 72, 48), material);
}

export function createPlanetRing(biome) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(biome.ringColor) }, uStrength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying float vRadius;
      void main() {
        vRadius = length(position.xy);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength;
      varying float vRadius;
      void main() {
        float outerBand = smoothstep(2.58, 2.76, vRadius) * (1.0 - smoothstep(2.91, 3.16, vRadius));
        float innerBand = smoothstep(2.44, 2.50, vRadius) * (1.0 - smoothstep(2.52, 2.58, vRadius));
        float filaments = 0.7 + 0.30 * sin(vRadius * 65.0);
        gl_FragColor = vec4(uColor, (outerBand * filaments + innerBand * 0.56) * uStrength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.42, 3.16, 96, 24), material);
  ring.rotation.set(1.14, 0.24, -0.22);
  return ring;
}
