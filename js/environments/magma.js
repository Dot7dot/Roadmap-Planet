const volcanoes = [
  { axis: [0.303, 0.232, 0.924], radius: 0.55, rise: 0.34, caldera: 0.145 },
  { axis: [-0.614, -0.519, 0.595], radius: 0.44, rise: 0.27, caldera: 0.110 },
  { axis: [0.739, -0.489, -0.464], radius: 0.48, rise: 0.30, caldera: 0.085 },
  { axis: [-0.655, 0.430, -0.621], radius: 0.51, rise: 0.31, caldera: 0.127 },
  { axis: [0.228, 0.774, -0.591], radius: 0.36, rise: 0.20, caldera: 0.074 }
];

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function height(x, y, z, seed, noise) {
  const plates = noise(x * 1.75 + seed * 0.71, y * 1.93 + 13.6, z * 1.88 - 21.3);
  const fold = noise(x * 4.8 - 3.9, y * 4.6 + seed * 0.83, z * 4.5 + 4.7);
  const ash = noise(x * 11.1 + 16.2, y * 11.1 + 6.8, z * 11.1 + seed);
  const fault = noise(x * 2.4 + fold * 0.52 + 17.1, y * 2.2 - fold * 0.38 + seed, z * 2.6 + plates * 0.31 + 2.8);
  const rift = 1 - smoothstep(0.016, 0.235, Math.abs(fault + plates * 0.1));
  let elevation = 0.108 + plates * 0.082 + fold * 0.034 + ash * 0.012 - rift * 0.234;

  const azimuth = seed * 0.83;
  const cosine = Math.cos(azimuth);
  const sine = Math.sin(azimuth);
  const rx = x * cosine - z * sine;
  const rz = x * sine + z * cosine;

  for (const { axis, radius, rise, caldera } of volcanoes) {
    const distanceSquared = 2 - 2 * (rx * axis[0] + y * axis[1] + rz * axis[2]);
    if (distanceSquared >= radius * radius * 1.29) continue;

    // Tilted shields have a broken summit rim and gently terraced lava flows.
    const radial = Math.sqrt(Math.max(0, distanceSquared)) * (1 + fold * 0.17 + ash * 0.025);
    const skirt = 1 - smoothstep(0.09, radius, radial);
    const rim = (1 - smoothstep(0.016, 0.071, Math.abs(radial - caldera - 0.032))) * 0.047;
    const layeredSlopes = Math.sin(radial * 132 + fold * 1.8) * 0.012 * skirt;
    const crater = 1 - smoothstep(caldera * 0.55, caldera + 0.026, radial);
    elevation += skirt * (rise + rift * 0.13) + rim + layeredSlopes;
    elevation = elevation * (1 - crater) + (-0.102 + fold * 0.021) * crater;
  }

  return Math.min(0.475, elevation);
}

function columnMesh(THREE, material, columns) {
  const positions = [];
  const colors = [];
  const indices = [];
  const charcoal = new THREE.Color(0x322b36);
  const iron = new THREE.Color(0x725653);
  const tint = new THREE.Color();

  columns.forEach(({ x, z, radius, height, sides = 6, lean = 0, cap = 0.82 }, stone) => {
    const first = positions.length / 3;
    const profile = [[0, 0.94], [0.28, 1], [0.67, 0.90], [1, cap]];
    profile.forEach(([level, width], ring) => {
      for (let i = 0; i < sides; i++) {
        const angle = i * Math.PI * 2 / sides + stone * 0.47;
        const irregularity = 0.86 + 0.21 * Math.cos(stone * 1.91 + i * 4.8);
        const r = radius * width * irregularity;
        const bed = height * level + (ring ? Math.sin(i * 3.1 + stone) * radius * 0.16 : 0);
        positions.push(x + Math.sin(angle) * r + lean * level, bed, z + Math.cos(angle) * r);
        tint.copy(charcoal).lerp(iron, 0.29 + level * 0.3 + 0.16 * Math.cos(i * 2.8 + ring + stone));
        colors.push(tint.r, tint.g, tint.b);
      }
    });

    for (let ring = 0; ring < profile.length - 1; ring++) {
      for (let i = 0; i < sides; i++) {
        const a = first + ring * sides + i;
        const b = first + ring * sides + (i + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }

    const top = first + (profile.length - 1) * sides;
    for (let i = 1; i < sides - 1; i++) indices.push(top, top + i, top + i + 1);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function fumarole(THREE) {
  const positions = [];
  const indices = [];
  const sides = 9;
  const rings = [[0.154, 0], [0.117, 0.067], [0.089, 0.141], [0.071, 0.203], [0.046, 0.170], [0.038, 0.128]];

  rings.forEach(([radius, level], ring) => {
    for (let i = 0; i < sides; i++) {
      const angle = i * Math.PI * 2 / sides;
      const r = radius * (0.92 + 0.16 * Math.sin(i * 4.3 + ring * 0.26));
      const lip = ring === 0 ? 0 : 0.009 * Math.sin(i * 2.3 + ring);
      positions.push(r * Math.sin(angle) + level * 0.13, level + lip, r * Math.cos(angle));
    }
  });

  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < sides; i++) {
      const a = ring * sides + i;
      const b = ring * sides + (i + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const vent = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: 0x654146, roughness: 0.91, flatShading: true
  }));
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.039, sides), new THREE.MeshStandardMaterial({
    color: 0xff7924, emissive: 0xff3920, emissiveIntensity: 1.15, roughness: 0.84
  }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0.017, 0.135, 0);
  return new THREE.Group().add(vent, glow);
}

function createLandmark(THREE, variant) {
  if (variant === 2) return fumarole(THREE);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: variant === 0 ? 0.82 : 0.39,
    metalness: variant === 0 ? 0.04 : 0.21
  });
  const columns = variant === 0 ? [
    { x: -0.062, z: -0.068, radius: 0.055, height: 0.21 },
    { x: 0.024, z: -0.052, radius: 0.065, height: 0.30, lean: -0.026 },
    { x: 0.091, z: -0.019, radius: 0.055, height: 0.18 },
    { x: -0.093, z: 0.026, radius: 0.047, height: 0.13 },
    { x: -0.013, z: 0.031, radius: 0.052, height: 0.24, lean: 0.018 },
    { x: 0.063, z: 0.059, radius: 0.049, height: 0.11 },
    { x: -0.033, z: 0.105, radius: 0.036, height: 0.086 }
  ] : [
    { x: -0.043, z: -0.022, radius: 0.073, height: 0.404, sides: 5, lean: -0.053, cap: 0.09 },
    { x: 0.026, z: 0.012, radius: 0.064, height: 0.277, sides: 5, lean: 0.059, cap: 0.21 },
    { x: -0.058, z: 0.064, radius: 0.055, height: 0.174, sides: 5, lean: -0.056, cap: 0.15 },
    { x: 0.062, z: -0.059, radius: 0.045, height: 0.155, sides: 5, lean: 0.027, cap: 0.12 }
  ];
  return new THREE.Group().add(columnMesh(THREE, material, columns));
}

export default {
  height,
  surface: {
    low: 0x38272e,
    mid: 0x564850,
    high: 0x8e7369,
    cliff: 0x392e38,
    shore: 0x71372b,
    waterDeep: 0xc72a12,
    waterShallow: 0xffaa42,
    shoreWidth: 0.042,
    roughness: 0.88,
    waterRoughness: 0.61,
    liquid: 'lava'
  },
  sky: {
    horizon: 0xff9a61,
    zenith: 0x64506e,
    cloud: 0x6c5360,
    density: 0.56,
    coverage: 0.35,
    drift: 0.043
  },
  landmarks: { count: 37, minHeight: 0.041, maxSlope: 0.39 },
  createLandmark,
  landDetail: `
    float bedding = sin(elevation * 123.0 + grain * 2.1 + p.z * 2.0);
    float exposed = smoothstep(0.027, 0.19, slope);
    color *= 0.96 + bedding * (0.04 + exposed * 0.095) + fine * 0.11;
    float dust = smoothstep(0.13, 0.39, elevation + grain * 0.04) * (1.0 - exposed * 0.78);
    color *= mix(vec3(1.0), vec3(1.25, 1.18, 1.14), dust);
    float glass = smoothstep(0.27, 0.72, grain + fine * 0.27);
    roughness = mix(roughness, 0.43, glass * 0.65);
    float fracture = 1.0 - smoothstep(0.014, 0.046, abs(detailNoise(p * 31.0) + fine * 0.08));
    float ember = fracture * (1.0 - smoothstep(0.014, 0.068, elevation)) * smoothstep(0.16, 0.65, growth);
    color = mix(color, vec3(0.45, 0.045, 0.008), ember * 0.37);
    glow = max(glow, ember * 0.24);
  `
};
