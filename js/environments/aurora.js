function unitInterval(value, from, to) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function glacierHeight(x, y, z, seed, noise) {
  const shelf = noise(x * 1.65 + seed, y * 1.5 - 3.5, z * 1.65 + 9.1);
  const drift = noise(x * 2.3 + 8.7, y * 2.3 + seed, z * 2.3 - 9.4);
  const fold = 1 - Math.abs(noise(x * 5.4 + drift * 0.9, y * 3.9 - 7.2, z * 4.7 + seed));
  const coast = unitInterval(shelf + Math.abs(y) * 0.18, -0.24, 0.36);
  const iceSheet = unitInterval(Math.abs(y), 0.36, 0.93) * (0.12 + 0.13 * drift);
  const upland = coast * (0.018 + fold * fold * 0.19);

  // Glacial troughs cut into coastal ranges and taper into the ice sheets.
  const troughField = Math.abs(noise(x * 4.1 + seed * 0.71, y * 2.4 + drift * 0.8, z * 4.7 - 6.5));
  const fjord = (1 - unitInterval(troughField, 0.025, 0.24)) *
    unitInterval(shelf, -0.32, -0.04) * (1 - unitInterval(shelf, 0.26, 0.57));
  const crests = noise(x * 12.1 - 1.4, y * 11.1 + 7.8, z * 10.4 + seed) * (0.022 + coast * 0.035);
  const elevation = shelf * 0.39 - 0.047 + iceSheet + upland + crests - fjord * 0.16;
  const peak = Math.max(0, elevation - 0.36);
  return Math.max(-0.42, Math.min(elevation, 0.36) + 0.12 * peak / (0.12 + peak));
}

function addSerac(THREE, group, material, x, z, width, height, lean, angle) {
  const geometry = new THREE.CylinderGeometry(width * 0.34, width, height, 5, 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = (position.getY(i) + height / 2) / height;
    const crest = position.getX(i) * 0.58 - Math.abs(position.getZ(i)) * 0.48;
    position.setX(i, position.getX(i) + lean * t * t);
    position.setY(i, position.getY(i) + t * t * crest);
  }
  geometry.computeVertexNormals();
  const tower = new THREE.Mesh(geometry, material);
  tower.rotation.y = angle;
  tower.position.set(x, height / 2 - 0.017, z);
  group.add(tower);
}

function addMoraineStone(THREE, group, material, x, z, width, height, angle) {
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), material);
  stone.scale.set(width, height, width * 0.71);
  stone.position.set(x, height * 0.38, z);
  stone.rotation.set(0.21, angle, 0.13);
  group.add(stone);
}

function addSnowPine(THREE, group, foliage, snow, x, z, scale) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.009 * scale, 0.016 * scale, 0.24 * scale, 6), foliage);
  trunk.position.set(x, 0.104 * scale, z);
  group.add(trunk);

  for (const [radius, base, height] of [[0.091, 0.061, 0.169], [0.073, 0.145, 0.159], [0.053, 0.223, 0.18]]) {
    const needles = new THREE.Mesh(new THREE.ConeGeometry(radius * scale, height * scale, 8), foliage);
    needles.position.set(x, (base + height / 2) * scale, z);
    needles.rotation.y = base * 5;
    group.add(needles);

    const snowpack = new THREE.Mesh(new THREE.ConeGeometry(radius * scale * 0.81, height * scale * 0.89, 8), snow);
    snowpack.position.set(x - 0.007 * scale, (base + height * 0.62) * scale, z);
    snowpack.rotation.y = needles.rotation.y;
    snowpack.rotation.z = 0.07;
    group.add(snowpack);
  }
}

function createLandmark(THREE, variant) {
  const group = new THREE.Group();

  if (variant === 2) {
    const foliage = new THREE.MeshStandardMaterial({ color: 0x264e5a, roughness: 0.89, flatShading: true });
    const snow = new THREE.MeshStandardMaterial({ color: 0xd5eaf4, roughness: 0.66, flatShading: true });
    addSnowPine(THREE, group, foliage, snow, -0.036, -0.027, 1);
    addSnowPine(THREE, group, foliage, snow, 0.083, 0.047, 0.62);
    return group;
  }

  const ice = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0x80d9e7 : 0x4c9fd0,
    roughness: 0.29,
    metalness: 0.06,
    flatShading: true
  });
  const moraine = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0xb5d6e8 : 0x596d86,
    roughness: 0.82,
    flatShading: true
  });

  if (variant === 0) {
    addSerac(THREE, group, ice, 0.016, -0.023, 0.071, 0.338, 0.033, 0.6);
    addSerac(THREE, group, ice, -0.063, 0.018, 0.057, 0.236, -0.035, 1.9);
    addSerac(THREE, group, ice, 0.059, 0.053, 0.046, 0.163, 0.048, 0.1);
    addMoraineStone(THREE, group, moraine, -0.01, 0.067, 0.1, 0.067, 0.9);
  } else {
    addSerac(THREE, group, ice, 0.03, -0.023, 0.073, 0.239, -0.044, 0.7);
    addSerac(THREE, group, ice, -0.069, -0.025, 0.043, 0.155, 0.027, 2.1);
    addMoraineStone(THREE, group, moraine, 0.069, 0.048, 0.082, 0.096, 1.7);
    addMoraineStone(THREE, group, moraine, -0.041, 0.052, 0.061, 0.055, 0.2);
  }
  return group;
}

export default {
  height: glacierHeight,
  surface: {
    low: 0x8bb8cf, mid: 0xc1dce6, high: 0xf4f8fb, cliff: 0x54758a, shore: 0xafdaeb,
    waterDeep: 0x153453, waterShallow: 0x68c5d7,
    shoreWidth: 0.058, roughness: 0.78, waterRoughness: 0.28, liquid: 'ice'
  },
  sky: {
    horizon: 0x83e4df, zenith: 0x777eea, cloud: 0xe5f2ff,
    density: 0.56, coverage: 0.43, drift: 0.021
  },
  landmarks: { count: 43, minHeight: 0.046, maxSlope: 0.42 },
  createLandmark,
  landDetail: `
    float iceField = detailNoise(p * vec3(19.0, 49.0, 24.0) + vec3(9.4, -3.8, 7.2));
    float split = abs(iceField + grain * 0.09);
    float lineWidth = clamp(fwidth(split), 0.012, 0.26);
    float visibleFracture = (1.0 - smoothstep(0.016, 0.095 + lineWidth, split))
      * (1.0 - smoothstep(0.10, 0.26, lineWidth));
    float bareIce = smoothstep(0.012, 0.082, elevation) * (1.0 - smoothstep(0.16, 0.30, elevation));
    bareIce *= growth * (0.30 + 0.70 * smoothstep(0.018, 0.22, slope));
    color *= mix(vec3(1.0), vec3(0.64, 0.87, 0.99), visibleFracture * bareIce);
    color *= 1.0 + growth * fine * (0.027 + bareIce * 0.023);
    roughness = mix(roughness, 0.34, bareIce * 0.68);
  `
};
