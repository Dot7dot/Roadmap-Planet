function smoothstep(low, high, value) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

function height(x, y, z, seed, noise) {
  const shift = seed * 0.73;
  const u = x + noise(x * 1.7 + shift, y * 1.6 - 8.2, z * 1.9 + 3.2) * 0.24;
  const v = y + noise(x * 1.8 + 9.1, y * 1.5 + 3.1, z * 1.8 - shift) * 0.19;
  const w = z + noise(x * 1.6 - 5.3, y * 1.8 + shift, z * 1.7 + 6.7) * 0.23;

  const shelf = noise(u * 2.55 - shift, v * 2.3 + 14.8, w * 2.6 - 3.9) * 0.81
    + noise(u * 5.18 + 6.1, v * 5.04 + shift, w * 5.53 + 10.9) * 0.19;
  const knolls = noise(u * 8.2 - 11.9, v * 8.8 + shift, w * 8.5 - 10.4);
  const talus = noise(x * 23.2 - shift, y * 21.4 - 5.4, z * 24.1 + 13.1);
  // A broad, rounded shoulder gives way to a narrow, abrupt cliff and a gently raised crown.
  const shoulder = smoothstep(-0.25, 0.10, shelf) * 0.14;
  const cliffs = smoothstep(0.035, 0.145, shelf + knolls * 0.040) * 0.16;
  const crowns = smoothstep(0.26, 0.56, shelf) * (0.10 + knolls * 0.026);
  const fractured = smoothstep(-0.035, 0.055, shelf) * (1 - smoothstep(0.14, 0.25, shelf));
  const elevation = shelf * 0.135 - 0.10 + shoulder + cliffs + crowns
    + talus * (0.011 + fractured * 0.015) + knolls * 0.015;

  return Math.max(-0.35, Math.min(0.46, elevation));
}

const trees = [
  {
    bark: 0x8a8974, shaded: 0x236d57, sunlight: 0x91bd72,
    branches: [
      [[0, -0.006, 0, 0.023], [0.006, 0.11, 0, 0.018], [0.026, 0.218, 0.009, 0.014], [0.065, 0.307, -0.012, 0.010], [0.109, 0.355, -0.017, 0.004]],
      [[0.012, 0.154, 0.004, 0.012], [-0.031, 0.217, 0.021, 0.009], [-0.066, 0.279, 0.022, 0.004]],
      [[0.023, 0.225, 0.009, 0.010], [0.069, 0.256, 0.053, 0.008], [0.126, 0.282, 0.068, 0.003]],
      [[0.049, 0.284, 0.002, 0.010], [0.06, 0.310, -0.048, 0.006], [0.085, 0.337, -0.068, 0.003]]
    ],
    crowns: [
      [-0.064, 0.284, 0.021, 0.079, 0.043, 0.064], [-0.02, 0.316, 0.010, 0.091, 0.046, 0.065],
      [0.044, 0.348, -0.034, 0.086, 0.048, 0.063], [0.096, 0.374, -0.013, 0.091, 0.043, 0.065],
      [0.102, 0.294, 0.061, 0.084, 0.037, 0.056], [0.109, 0.341, -0.064, 0.076, 0.034, 0.053]
    ]
  },
  {
    bark: 0xa39e89, shaded: 0x286b69, sunlight: 0xa9cf83,
    branches: [
      [[0, -0.005, 0, 0.027], [-0.009, 0.081, 0, 0.020], [0.019, 0.138, 0.006, 0.014], [0.086, 0.187, 0.018, 0.010], [0.130, 0.218, 0.019, 0.003]],
      [[0.006, 0.080, 0, 0.015], [-0.05, 0.116, -0.014, 0.011], [-0.082, 0.178, -0.024, 0.007], [-0.092, 0.217, -0.035, 0.003]],
      [[0.021, 0.139, 0.007, 0.012], [0.035, 0.175, 0.058, 0.007], [0.068, 0.206, 0.073, 0.003]]
    ],
    crowns: [
      [-0.096, 0.223, -0.027, 0.075, 0.042, 0.071], [-0.033, 0.239, -0.031, 0.094, 0.049, 0.077],
      [0.036, 0.258, -0.021, 0.093, 0.053, 0.076], [0.102, 0.235, 0.025, 0.085, 0.041, 0.080],
      [0.047, 0.207, 0.076, 0.091, 0.04, 0.055]
    ]
  },
  {
    bark: 0x777963, shaded: 0x295646, sunlight: 0xa9c36d,
    branches: [
      [[0, -0.007, 0, 0.024], [0.018, 0.12, -0.008, 0.017], [0.009, 0.246, -0.009, 0.013], [0.069, 0.344, 0.012, 0.010], [0.102, 0.392, 0.011, 0.003]],
      [[0.012, 0.14, -0.007, 0.013], [-0.022, 0.185, -0.027, 0.009], [-0.051, 0.222, -0.053, 0.003]],
      [[0.017, 0.247, -0.005, 0.012], [0.046, 0.276, 0.052, 0.009], [0.081, 0.296, 0.084, 0.003]],
      [[0.048, 0.312, 0.001, 0.008], [0.076, 0.337, -0.052, 0.006], [0.115, 0.347, -0.061, 0.003]]
    ],
    crowns: [
      [-0.058, 0.228, -0.043, 0.068, 0.031, 0.055], [-0.009, 0.251, -0.052, 0.074, 0.035, 0.049],
      [0.073, 0.301, 0.071, 0.081, 0.037, 0.054], [0.069, 0.362, -0.034, 0.085, 0.034, 0.062],
      [0.101, 0.4, 0.01, 0.084, 0.040, 0.058], [0.123, 0.348, -0.066, 0.062, 0.032, 0.05]
    ]
  }
];

function createBark(THREE, style) {
  const sides = 7;
  const positions = [];
  const indices = [];
  const axis = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  const binormal = new THREE.Vector3();

  for (const path of style.branches) {
    const start = positions.length / 3;
    path.forEach(([x, y, z, radius], index) => {
      const previous = path[Math.max(0, index - 1)];
      const next = path[Math.min(path.length - 1, index + 1)];
      tangent.set(next[0] - previous[0], next[1] - previous[1], next[2] - previous[2]).normalize();
      across.crossVectors(tangent, axis).normalize();
      binormal.crossVectors(across, tangent);

      for (let side = 0; side < sides; side++) {
        const angle = side / sides * 2 * Math.PI;
        const width = Math.cos(angle) * radius * (1 + Math.cos(angle * 3 + index * 0.9) * 0.1);
        const depth = Math.sin(angle) * radius;
        positions.push(x + across.x * width + binormal.x * depth,
          y + across.y * width + binormal.y * depth,
          z + across.z * width + binormal.z * depth);
        if (index === 0) continue;
        const before = start + (index - 1) * sides;
        const a = before + side;
        const b = before + (side + 1) % sides;
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.scale(0.94, 1, 0.94);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: style.bark, roughness: 0.93 }));
}

function createCanopy(THREE, style) {
  const ellipsoid = new THREE.SphereGeometry(1, 11, 7);
  const directions = ellipsoid.attributes.position;
  const faces = ellipsoid.index.array;
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const normal = new THREE.Vector3();
  const shadow = new THREE.Color(style.shaded);
  const sun = new THREE.Color(style.sunlight);
  const color = new THREE.Color();

  style.crowns.forEach(([cx, cy, cz, width, height, depth], patch) => {
    const offset = positions.length / 3;
    for (let i = 0; i < directions.count; i++) {
      const x = directions.getX(i);
      const y = directions.getY(i);
      const z = directions.getZ(i);
      const lobes = Math.cos(x * 9.6 + z * 6.3 + y * 3.8 + patch) * Math.sin(z * 8.5 - y * 5.2 + patch);
      const edge = 1 + lobes * 0.15;
      positions.push(cx + (x + y * 0.20) * width * edge, cy + y * height * edge, cz + z * depth * edge);
      normal.set(x / width, y / height - 0.20 * x / height, z / depth).normalize().toArray(normals, normals.length);
      const highlight = Math.max(0.05, Math.min(0.95, 0.48 + y * 0.32 + lobes * 0.18 + Math.sin(patch * 1.9) * 0.09));
      color.copy(shadow).lerp(sun, highlight).toArray(colors, colors.length);
    }
    for (const index of faces) indices.push(offset + index);
  });
  ellipsoid.dispose();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.scale(0.94, 1, 0.94);
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 }));
}

function createLandmark(THREE, variant) {
  const group = new THREE.Group();
  const style = trees[variant];
  group.add(createBark(THREE, style), createCanopy(THREE, style));
  return group;
}

export default {
  height,
  surface: {
    low: 0x448879,
    mid: 0x4b955e,
    high: 0xa2bd76,
    cliff: 0x647f91,
    shore: 0xafcbc3,
    waterDeep: 0x376386,
    waterShallow: 0xb7e5dd,
    shoreWidth: 0.044,
    roughness: 0.88,
    waterRoughness: 0.81,
    liquid: 'vapor'
  },
  sky: {
    horizon: 0xb6f5e9,
    zenith: 0x577ebd,
    cloud: 0xe5f7f7,
    density: 0.72,
    coverage: 0.67,
    drift: 0.045
  },
  landmarks: { count: 50, minHeight: 0.065, maxSlope: 0.24 },
  createLandmark,
  landDetail: `
    float strata = sin(elevation * 113.0 + grain * 1.34 + fine * 0.69);
    float ledges = smoothstep(0.09, 0.33, slope);
    color *= mix(vec3(1.0), vec3(0.81, 0.90, 1.03) * (0.87 + 0.22 * smoothstep(-0.8, 0.55, strata)), ledges * 0.73);
    float vegetation = smoothstep(-0.43, 0.40, detailNoise(p * 20.0 + vec3(2.7, 7.3, -9.6)) + grain * 0.40);
    float meadow = growth * (1.0 - ledges) * smoothstep(0.075, 0.19, elevation);
    color *= mix(vec3(1.0), mix(vec3(0.68, 0.94, 0.83), vec3(1.24, 1.07, 0.80), vegetation), meadow * 0.72);
    roughness = clamp(roughness + ledges * 0.06 + fine * 0.035, 0.0, 1.0);
  `
};
