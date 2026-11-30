function smoothstep(lo, hi, value) {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

function height(x, y, z, seed, noise) {
  const shift = seed * 0.81;
  const u = x + noise(x * 1.83 + shift, y * 1.91 + 3.8, z * 1.77 - 8.3) * 0.21;
  const w = z + noise(x * 1.67 + 7.1, y * 1.87 - shift, z * 1.79 + 3.4) * 0.21;
  const shelf = noise(u * 1.94 + shift + 11.6, y * 1.84 + 1.7, w * 1.92 - 6.4) * 0.33
    + noise(u * 4.1 - 8.2, y * 4.3 - shift, w * 4.4 + 3.6) * 0.105
    + 0.006;
  const inland = smoothstep(0.015, 0.17, shelf);
  const range = smoothstep(-0.47, 0.52, noise(u * 3.8 - 1.6, y * 3.6 + 9.3, w * 3.2 + shift));
  const fold = noise((u + y * 0.32) * 10.4 + 7.8, y * 5.5 + shift, (w - u * 0.43) * 9.4 - 1.4);
  const ridgeline = (1 - Math.abs(fold)) ** 3.4;
  const talus = noise(x * 24.6 - shift, y * 23.8 - 5.3, z * 25.2 + 9.5);
  return Math.max(-0.42, Math.min(0.48, shelf + inland * (ridgeline * range * 0.21 + talus * 0.022)));
}

const conifers = [
  { height: 0.43, width: 0.118, stem: 0.019, needle: 0x214732, tip: 0x5c8645 },
  { height: 0.36, width: 0.137, stem: 0.023, needle: 0x285039, tip: 0x79974f },
  { height: 0.31, width: 0.097, stem: 0.014, needle: 0x314f43, tip: 0x769d76 }
];

const boughs = [
  [0.12, 0.99], [0.18, 0.87], [0.32, 0.51], [0.31, 0.80],
  [0.38, 0.69], [0.50, 0.40], [0.49, 0.66], [0.57, 0.54],
  [0.68, 0.28], [0.66, 0.47], [0.72, 0.39], [0.86, 0.15],
  [0.83, 0.27], [0.89, 0.16], [1, 0.008]
];

function createLandmark(THREE, variant) {
  const tree = new THREE.Group();
  const style = conifers[variant];
  const trunkHeight = style.height * 0.58;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(style.stem * 0.39, style.stem, trunkHeight, 8),
    new THREE.MeshStandardMaterial({ color: 0x594839, roughness: 0.94 })
  );
  trunk.position.y = trunkHeight * 0.5 - 0.007;

  const points = boughs.map(([level, width], index) => new THREE.Vector2(
    style.width * width * (1 + 0.09 * Math.sin(index * 2.9 + variant * 4.0)),
    style.height * level
  ));
  points.unshift(new THREE.Vector2(0, style.height * 0.11));
  const geometry = new THREE.LatheGeometry(points, 16);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const needles = new THREE.Color(style.needle);
  const tips = new THREE.Color(style.tip);
  const color = new THREE.Color();

  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(x, z);
    const level = y / style.height;
    const lobes = Math.cos(angle * 5 - level * 16 + variant);
    const spray = Math.sin(angle * 3 + level * 21 - variant);
    const edge = 1 + lobes * 0.14 + spray * 0.065;
    position.setXYZ(i, x * edge + variant * level * level * 0.01, y + lobes * 0.017 * Math.hypot(x, z) / style.width, z * edge);
    const highlight = 0.21 + level * 0.28 + lobes * 0.13 + spray * 0.065;
    color.copy(needles).lerp(tips, highlight).toArray(colors, 3 * i);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const canopy = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91
  }));
  tree.add(trunk, canopy);
  return tree;
}

export default {
  height,
  surface: {
    low: 0x305542,
    mid: 0x4c7544,
    high: 0x9caa91,
    cliff: 0x747f76,
    shore: 0xd2be92,
    waterDeep: 0x10344f,
    waterShallow: 0x4aabaf,
    shoreWidth: 0.052,
    roughness: 0.87,
    waterRoughness: 0.22,
    liquid: 'ocean'
  },
  sky: {
    horizon: 0x82cbd5,
    zenith: 0x3f78ad,
    cloud: 0xf1f8f8,
    density: 0.56,
    coverage: 0.49,
    drift: 0.027
  },
  landmarks: { count: 55, minHeight: 0.026, maxSlope: 0.34 },
  createLandmark,
  landDetail: `
    float forestPatches = detailNoise(p * 17.0 + vec3(5.8, 2.1, 9.3));
    float valleys = smoothstep(0.018, 0.08, elevation)
                  * (1.0 - smoothstep(0.20, 0.34, elevation))
                  * (1.0 - smoothstep(0.09, 0.25, slope));
    float wooded = smoothstep(-0.19, 0.38, forestPatches + grain * 0.34) * valleys * growth;
    color *= mix(vec3(1.0), vec3(0.58, 0.83, 0.63), wooded * 0.78);
    float highRidges = smoothstep(0.25, 0.44, elevation) * (1.0 - smoothstep(0.14, 0.34, slope));
    color = mix(color, color * vec3(1.28, 1.24, 1.17), highRidges * (0.72 + fine * 0.18));
    roughness = clamp(roughness + wooded * 0.088 + grain * 0.026, 0.0, 1.0);
  `
};
