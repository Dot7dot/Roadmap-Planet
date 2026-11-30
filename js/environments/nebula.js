function smooth(low, high, value) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

// The reef crests surround shallow lagoons. Beyond each crest the outer shelf
// descends in two terraces, leaving deep passages between the reef systems.
function reef(distance, radius, wave, channels, uplift) {
  const band = distance - radius + wave;
  const inner = 1 - smooth(-radius, -0.07, band);
  const edge = Math.abs(band);
  const shelf = 1 - smooth(0.17, 0.34, edge);
  const terrace = 1 - smooth(0.095, 0.20, edge);
  const crest = 1 - smooth(0.036, 0.16, edge);
  const inlet = smooth(0.29, 0.67, channels);
  return -0.295 + inner * 0.214 + shelf * 0.097 + terrace * 0.155 +
    crest * (0.27 + uplift) - inlet * (0.04 * shelf + 0.12 * terrace + 0.155 * crest);
}

function height(x, y, z, seed, noise) {
  const longitude = seed * 0.79;
  const east = Math.cos(longitude);
  const north = Math.sin(longitude);
  const a = x * east + z * north;
  const c = z * east - x * north;

  const broad = noise(a * 2.8 + seed + 13.5, y * 2.8 - 7.5, c * 2.8 + 4.8);
  const ridges = noise(a * 6.4 - 2.1, y * 6.4 + seed + 8.1, c * 6.4 - 6.8);
  const channels = noise(a * 9.5 + 9.6, y * 9.5 - 1.2, c * 9.5 + seed + 3.8);
  const weathering = noise(a * 19.5 + 18.7, y * 19.5 + 5.8, c * 19.5 - seed - 13.8);
  const wave = ridges * 0.098 + broad * 0.072;
  const uplift = broad * 0.094 + ridges * 0.048;

  const westLagoon = reef(Math.hypot(a, y - 0.28, c - 0.96), 0.58, wave, channels, uplift);
  const eastLagoon = reef(Math.hypot(a - 0.82, y + 0.48, c + 0.31), 0.49, -wave, -channels, uplift);
  const northLagoon = reef(Math.hypot(a + 0.67, y - 0.65, c + 0.36), 0.45, wave, channels, -uplift);
  const southLagoon = reef(Math.hypot(a + 0.49, y + 0.69, c + 0.53), 0.35, -wave, -channels, uplift);

  const pinnacleDistance = Math.hypot(a - 0.72, y - 0.53, c - 0.44);
  const pinnacle = -0.24 + (1 - smooth(0.12, 0.48, pinnacleDistance + wave)) * (0.51 + uplift);
  const seafloor = -0.275 + broad * 0.074;
  const relief = Math.max(seafloor, westLagoon, eastLagoon, northLagoon, southLagoon, pinnacle);
  return relief + weathering * 0.024 + ridges * 0.025;
}

function coralBranch(THREE, group, material, knots, radius, tipRadius) {
  const path = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const segments = 5;
  const ringSize = 7;
  const shape = new THREE.TubeGeometry(path, segments, radius, ringSize - 1);
  const points = shape.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = path.getPointAt(t);
    const taper = THREE.MathUtils.lerp(1, tipRadius / radius, t);
    for (let j = 0; j < ringSize; j++) {
      const vertex = i * ringSize + j;
      point.fromBufferAttribute(points, vertex).lerp(center, 1 - taper);
      points.setXYZ(vertex, point.x, point.y, point.z);
    }
  }
  group.add(new THREE.Mesh(shape, material));
}

function branchTips(THREE, group, material, tips, radius) {
  for (const [x, y, z] of tips) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 0), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
  }
}

function createStaghorn(THREE, group, body, accents) {
  const branches = [
    [[0, 0.01, 0], [0.008, 0.09, 0], [-0.008, 0.16, 0.006], [0.009, 0.23, 0.015]],
    [[-0.008, 0.11, 0], [-0.065, 0.15, 0.018], [-0.098, 0.205, 0.038], [-0.094, 0.29, 0.047]],
    [[-0.064, 0.155, 0.019], [-0.074, 0.214, 0.009], [-0.058, 0.253, -0.018]],
    [[-0.093, 0.21, 0.037], [-0.129, 0.247, 0.05], [-0.145, 0.282, 0.038]],
    [[0, 0.143, 0.005], [0.051, 0.168, -0.035], [0.087, 0.224, -0.041], [0.106, 0.321, -0.031]],
    [[0.066, 0.197, -0.037], [0.071, 0.254, -0.023], [0.056, 0.286, -0.007]],
    [[0.083, 0.219, -0.041], [0.12, 0.245, -0.067], [0.15, 0.287, -0.071]],
    [[0.001, 0.201, 0.014], [-0.018, 0.255, 0.008], [-0.029, 0.333, 0.015], [-0.014, 0.374, 0.022]],
    [[0.005, 0.212, 0.012], [0.029, 0.257, 0.034], [0.037, 0.299, 0.054]],
    [[0.007, 0.109, 0.004], [0.037, 0.158, 0.07], [0.059, 0.212, 0.088], [0.052, 0.25, 0.105]],
    [[-0.014, 0.275, 0.01], [-0.052, 0.309, -0.021], [-0.058, 0.354, -0.026]]
  ];
  branches.forEach((knots, i) => coralBranch(THREE, group, body, knots, i === 0 ? 0.031 : 0.014, i === 0 ? 0.012 : 0.004));
  branchTips(THREE, group, accents, branches.slice(1).map(knots => knots.at(-1)), 0.009);
}

function createSeaFan(THREE, group, body, accents) {
  const stalk = [[0, 0.01, 0], [-0.015, 0.092, -0.002], [0.007, 0.16, 0.008], [0.029, 0.226, 0.018]];
  coralBranch(THREE, group, body, stalk, 0.022, 0.008);

  const tips = [];
  for (let i = -3; i <= 3; i++) {
    const edge = Math.abs(i);
    const target = [i * 0.048 + 0.013, 0.374 - edge * edge * 0.011, Math.sin(i * 1.15) * 0.043];
    const elbow = [target[0] * 0.52, target[1] * 0.68, target[2] * 0.55 + 0.012];
    coralBranch(THREE, group, body, [stalk[1], elbow, target], 0.011, 0.003);
    tips.push(target);

    const fork = [target[0] + (i < 0 ? 0.024 : -0.024), target[1] - 0.015, target[2] + 0.017];
    coralBranch(THREE, group, accents, [elbow, [fork[0] * 0.91, fork[1] - 0.025, fork[2]], fork], 0.005, 0.0025);
    tips.push(fork);
  }
  branchTips(THREE, group, accents, tips, 0.006);
}

function createCoralPlate(THREE, radius, phase) {
  const geometry = new THREE.SphereGeometry(1, 22, 7);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const angle = Math.atan2(z, x);
    const radial = x * x + z * z;
    const lobe = 1 + Math.sin(angle * 5 + phase) * 0.11 + Math.cos(angle * 8 - phase) * 0.055;
    const cupped = radial * (0.024 + Math.sin(angle * 4 + phase) * 0.009);
    points.setXYZ(i, x * radius * lobe, y * 0.014 + cupped, z * radius * lobe);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createPlateCoral(THREE, group, body, accents) {
  coralBranch(THREE, group, body, [[0, 0, 0], [0.008, 0.12, -0.013], [-0.011, 0.25, 0.021]], 0.035, 0.015);
  const shelves = [
    { x: -0.031, y: 0.08, z: -0.011, radius: 0.114, tilt: 0.15, phase: 1.1 },
    { x: 0.022, y: 0.152, z: 0.008, radius: 0.117, tilt: -0.2, phase: 3.35 },
    { x: -0.008, y: 0.24, z: 0.018, radius: 0.092, tilt: 0.11, phase: 0.72 }
  ];
  shelves.forEach(({ x, y, z, radius, tilt, phase }, i) => {
    const plate = new THREE.Mesh(createCoralPlate(THREE, radius, phase), i === 0 ? body : accents);
    plate.position.set(x, y, z);
    plate.rotation.set(tilt, phase, -tilt * 0.7);
    group.add(plate);
  });
}

function createLandmark(THREE, variant) {
  const group = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({
    color: [0xa75584, 0x8559a0, 0x905b9c][variant], roughness: 0.78
  });
  const accentColor = [0xebaa9f, 0x8cd8ca, 0xcf96c4][variant];
  const accents = new THREE.MeshStandardMaterial({
    color: accentColor, emissive: accentColor, emissiveIntensity: 0.065, roughness: 0.63
  });
  const bed = new THREE.Mesh(new THREE.IcosahedronGeometry(0.078, 1), body);
  bed.position.y = 0.015;
  bed.scale.set(1, 0.32, 0.81);
  group.add(bed);

  if (variant === 0) createStaghorn(THREE, group, body, accents);
  else if (variant === 1) createSeaFan(THREE, group, body, accents);
  else createPlateCoral(THREE, group, body, accents);
  return group;
}

export default {
  height,
  surface: {
    low: 0x627990, mid: 0x866694, high: 0xc2a0bd, cliff: 0x483750,
    shore: 0xc6ded2, waterDeep: 0x1c1743, waterShallow: 0x53cfc1,
    shoreWidth: 0.049, roughness: 0.83, waterRoughness: 0.28, liquid: 'reef'
  },
  sky: {
    horizon: 0xa3bbef, zenith: 0x68529b, cloud: 0xbbacd5,
    density: 0.43, coverage: 0.32, drift: 0.031
  },
  landmarks: { count: 51, minHeight: 0.016, maxSlope: 0.50 },
  createLandmark,
  landDetail: `
    float reefMottling = detailNoise(p * 24.0 + vec3(4.7, 7.5, -3.2));
    float reefShelf = (1.0 - smoothstep(0.048, 0.125, elevation)) * (1.0 - smoothstep(0.18, 0.48, slope));
    float reefLamina = 0.5 + 0.5 * cos(elevation * 131.0 + grain * 1.55 + fine * 0.35);
    color *= mix(0.95, 1.065, reefLamina * 0.70 + 0.30) + reefMottling * 0.09;
    color = mix(color, color * vec3(0.76, 1.14, 1.08), reefShelf * 0.30 * growth);
    float reefPolyps = smoothstep(0.33, 0.67, reefMottling) * smoothstep(0.12, 0.52, fine);
    roughness = clamp(roughness + 0.072 * reefMottling - reefShelf * 0.06, 0.42, 0.97);
    glow = max(glow, reefShelf * reefPolyps * growth * 0.083);
  `
};
