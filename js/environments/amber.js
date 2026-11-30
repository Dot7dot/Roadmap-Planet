function smoothRange(from, to, value) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function height(x, y, z, seed, noise) {
  const erosion = noise(x * 3.1 + seed * 0.45, y * 3.1 + 9.2, z * 3.1 - 4.8);
  const basin = noise(x * 2.0 + erosion * 0.35 + seed, y * 2.0 - 6.3, z * 2.0 + 11.7);
  const foothills = noise(x * 4.9 - 7.2, y * 4.9 + seed * 0.7, z * 4.9 + 13.7);
  const ground = 0.047 + basin * 0.31 + foothills * 0.092;
  const dryBelt = smoothRange(-0.006, 0.14, ground);

  // Flatten the top of each plateau and let the rims transition into the desert.
  const sandstone = noise(x * 3.7 + 17.2, y * 3.7 - erosion * 0.28 + seed, z * 3.7 - 5.4);
  const plateau = smoothRange(0.12, 0.53, sandstone);
  const mesa = plateau * (0.095 + 0.135 * smoothRange(0.07, 0.29, ground)) * dryBelt;

  // A sharper lee slope and a gentler windward slope make the dunes directional.
  const wind = x * 17.6 - y * 6.8 + z * 10.4 + erosion * 2.35 + seed * 0.6;
  const crescent = Math.sin(wind) * 0.76 + Math.sin(2 * wind + 0.9) * 0.24;
  const dunes = crescent * dryBelt * (1 - plateau * 0.65) * 0.049;
  const gullies = noise(x * 11.0 + seed, y * 11.0 + 21.4, z * 11.0 - 3.4) * 0.027;

  return Math.max(-0.4, Math.min(0.46, ground + mesa + dunes + gullies));
}

// Closed, irregular cross sections with vertex colors give rocks and wood layered surfaces.
function createLayeredGeometry(THREE, rings, sides) {
  const positions = [];
  const colors = [];
  const indices = [];
  for (const { y, radius, x, z, color, irregularity } of rings) {
    for (let side = 0; side < sides; side++) {
      const angle = side * Math.PI * 2 / sides;
      const contour = 1 + irregularity * (Math.sin(side * 7.38) + Math.cos(side * 2.45)) * 0.5;
      positions.push(x + Math.cos(angle) * radius * contour, y, z + Math.sin(angle) * radius * contour);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const a = ring * sides + side;
      const b = ring * sides + (side + 1) % sides;
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const top = (rings.length - 1) * sides;
  for (let side = 1; side < sides - 1; side++) {
    indices.push(top, top + side + 1, top + side);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createPalm(THREE) {
  const root = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  const barkLight = new THREE.Color(0x8c603a);
  const barkDark = new THREE.Color(0x4c352a);
  const trunk = Array.from({ length: 19 }, (_, i) => {
    const fraction = i / 18;
    return {
      y: -0.014 + fraction * 0.32,
      radius: (0.019 - fraction * 0.008) * (i % 3 === 1 ? 1.14 : 1),
      x: 0.034 * fraction * fraction,
      z: -0.014 * fraction,
      color: barkLight.clone().lerp(barkDark, i % 3 === 2 ? 0.62 : 0.16),
      irregularity: 0.08
    };
  });
  root.add(new THREE.Mesh(createLayeredGeometry(THREE, trunk, 7), bark));

  const positions = [];
  const colors = [];
  const indices = [];
  const green = new THREE.Color(0x476739);
  const leafTip = new THREE.Color(0xb6bd68);
  const segments = 10;
  for (let branch = 0; branch < 9; branch++) {
    const angle = branch * 2.399963;
    const length = 0.114 + 0.035 * Math.cos(branch * 2.13);
    const rise = 0.044 + 0.030 * Math.sin(branch * 3.2);
    const tipHeight = 0.028 * Math.cos(branch * 1.8);
    const first = positions.length / 3;
    for (let step = 0; step <= segments; step++) {
      const t = step / segments;
      const distance = t * length;
      const spread = Math.sin(t * Math.PI) ** 0.78 * 0.026 * (step % 2 ? 1 : 0.75);
      const centerY = 0.303 + Math.sin(t * Math.PI * 0.82) * rise + tipHeight * t - 0.045 * t * t;
      for (const side of [-1, 0, 1]) {
        const taper = spread * side;
        positions.push(
          0.034 + Math.cos(angle) * distance - Math.sin(angle) * taper,
          centerY - Math.abs(taper) * 0.51,
          -0.014 + Math.sin(angle) * distance + Math.cos(angle) * taper
        );
        const shade = green.clone().lerp(leafTip, 0.20 + t * 0.48 + (side === 0 ? 0.19 : 0));
        colors.push(shade.r, shade.g, shade.b);
      }
    }
    for (let step = 0; step < segments; step++) {
      const a = first + step * 3;
      indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
    }
  }
  const fronds = new THREE.BufferGeometry();
  fronds.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  fronds.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  fronds.setIndex(indices);
  fronds.computeVertexNormals();
  root.add(new THREE.Mesh(fronds, new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.76
  })));
  return root;
}

function createSandstone(THREE, material, scale, x, z, rotation) {
  const levels = [
    [-0.018, 0.104, 0x86583d], [0.035, 0.098, 0xbb8a54], [0.065, 0.077, 0xb07448],
    [0.080, 0.081, 0x8e563b], [0.098, 0.079, 0xcf995e], [0.154, 0.068, 0xcb8b55],
    [0.177, 0.078, 0xa26746], [0.190, 0.082, 0xe0aa68], [0.216, 0.073, 0xd29a64]
  ];
  const rings = levels.map(([y, radius, color], i) => ({
    y, radius,
    x: y * 0.15 + Math.sin(i * 1.9) * 0.004,
    z: y * -0.065,
    color: new THREE.Color(color),
    irregularity: 0.26
  }));
  const mesh = new THREE.Mesh(createLayeredGeometry(THREE, rings, 9), material);
  mesh.scale.setScalar(scale);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = rotation;
  return mesh;
}

function createAmberCrystal(THREE, material, size, radius, x, z, inclination) {
  const levels = [
    [-0.018, 0.77, 0xa05220],
    [0.12, 1.00, 0xf4a139],
    [0.74, 0.81, 0xe48929],
    [0.90, 0.47, 0xffd260],
    [1.00, 0.04, 0xffe295]
  ];
  const rings = levels.map(([fraction, spread, color]) => ({
    y: fraction * size,
    radius: spread * radius,
    x: fraction * inclination,
    z: -fraction * 0.04,
    color: new THREE.Color(color),
    irregularity: 0.21
  }));
  const mesh = new THREE.Mesh(createLayeredGeometry(THREE, rings, 5), material);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = x * 24 + z * 19;
  return mesh;
}

function createLandmark(THREE, variant) {
  if (variant === 0) return createPalm(THREE);

  const root = new THREE.Group();
  const sediment = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
  if (variant === 1) {
    root.add(
      createSandstone(THREE, sediment, 1.42, -0.035, 0.012, 0.15),
      createSandstone(THREE, sediment, 0.73, 0.093, -0.035, 1.2),
      createSandstone(THREE, sediment, 0.46, 0.076, 0.081, 2.02)
    );
  } else {
    const resin = new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 0.29, metalness: 0.11,
      emissive: 0x9a3910, emissiveIntensity: 0.14
    });
    root.add(
      createSandstone(THREE, sediment, 0.48, 0.074, -0.041, 2.52),
      createAmberCrystal(THREE, resin, 0.26, 0.044, 0.005, 0.016, 0.052),
      createAmberCrystal(THREE, resin, 0.17, 0.037, -0.044, 0.013, -0.032),
      createAmberCrystal(THREE, resin, 0.14, 0.032, 0.050, -0.039, 0.046)
    );
  }
  return root;
}

export default {
  height,
  surface: {
    low: 0xb37c40,
    mid: 0xcf9954,
    high: 0xe7bb7e,
    cliff: 0x8e5540,
    shore: 0xd5c592,
    waterDeep: 0x11636b,
    waterShallow: 0x68d9ba,
    shoreWidth: 0.068,
    roughness: 0.87,
    waterRoughness: 0.30,
    liquid: 'oasis'
  },
  sky: {
    horizon: 0xe59b58,
    zenith: 0x8aa8ba,
    cloud: 0xf4d7ae,
    density: 0.37,
    coverage: 0.26,
    drift: 0.031
  },
  landmarks: { count: 38, minHeight: 0.012, maxSlope: 0.28 },
  createLandmark,
  landDetail: `
    float windLines = dot(p, vec3(72.0, -27.0, 46.0)) + grain * 1.45;
    float ripple = sin(windLines) * (1.0 - smoothstep(0.6, 2.2, fwidth(windLines)));
    float stoneFace = smoothstep(0.07, 0.36, slope) * smoothstep(0.06, 0.19, elevation);
    float bed = elevation * 104.0 + 0.52 * grain;
    float sediment = sin(bed) * (1.0 - smoothstep(0.6, 2.2, fwidth(bed)));
    vec3 stoneTone = mix(vec3(0.81, 0.66, 0.52), vec3(1.12, 0.96, 0.85), sediment * 0.5 + 0.5);
    color *= mix(vec3(1.0 + ripple * 0.095 + fine * 0.046), stoneTone, stoneFace);
    float springMargin = smoothstep(-0.007, 0.014, elevation) * (1.0 - smoothstep(0.022, 0.064, elevation));
    float dampSand = springMargin * (0.32 + 0.14 * grain) * growth;
    color = mix(color, color * vec3(0.68, 0.82, 0.58), dampSand);
    roughness = mix(roughness, 0.72, stoneFace * 0.72 + dampSand * 0.27);
  `
};
