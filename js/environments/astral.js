const impactSites = [
  [0.28, 0.37, 0.88, 0.46, 0.224, 0.128],
  [-0.77, 0.41, 0.48, 0.31, 0.162, 0.115],
  [0.62, -0.55, 0.57, 0.36, 0.196, 0.118],
  [0.84, 0.28, -0.46, 0.40, 0.212, 0.136],
  [-0.41, 0.20, -0.89, 0.41, 0.196, 0.103],
  [-0.40, -0.86, -0.32, 0.33, 0.180, 0.107],
  [-0.57, -0.49, 0.66, 0.21, 0.111, 0.085],
  [0.21, 0.91, -0.36, 0.24, 0.123, 0.074],
  [-0.95, -0.22, -0.21, 0.23, 0.132, 0.077],
  [0.19, -0.74, -0.64, 0.22, 0.111, 0.081],
  [0.77, 0.50, 0.40, 0.16, 0.073, 0.062],
  [-0.23, 0.72, 0.66, 0.17, 0.084, 0.067],
  [0.02, -0.30, 0.95, 0.16, 0.080, 0.062],
  [0.57, 0.58, -0.57, 0.14, 0.068, 0.055]
].map(([x, y, z, radius, depth, rim]) => {
  const length = Math.hypot(x, y, z);
  return { x: x / length, y: y / length, z: z / length, radius, depth, rim };
});

function smoothstep(lo, hi, value) {
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

function height(x, y, z, seed, noise) {
  const turn = seed * 0.57 + 0.72;
  const tilt = Math.sin(seed * 0.47 + 1.2) * 0.48;
  const u = x * Math.cos(turn) - z * Math.sin(turn);
  const t = x * Math.sin(turn) + z * Math.cos(turn);
  const v = y * Math.cos(tilt) - t * Math.sin(tilt);
  const w = y * Math.sin(tilt) + t * Math.cos(tilt);
  const erosion = noise(u * 9.2 + seed, v * 9.0 - 6.2, w * 9.3 + 17.4);
  const seams = noise(u * 4.7 - 13.6, v * 5.2 + 4.9, w * 4.4 - seed);
  const mantle = noise(u * 2.14 + 2.5, v * 2.38 - seed * 0.71, w * 1.97 + 13.8);
  const shelf = mantle * 0.281 + seams * 0.083 + 0.032;
  const folded = (1 - Math.abs(noise((u + v * 0.24) * 9.2 - seed, v * 3.9 + 16.6, (w - u * 0.38) * 7.9))) ** 2.6;
  const ridges = folded * smoothstep(0.010, 0.185, shelf) * (0.135 + 0.045 * erosion);
  const bedrock = shelf + ridges;
  const layer = bedrock / 0.062;
  const shelfStep = Math.floor(layer);
  const terrace = (shelfStep + smoothstep(0.16, 0.77, layer - shelfStep)) * 0.062;
  let elevation = bedrock + (terrace - bedrock) * smoothstep(0.023, 0.18, bedrock) * 0.74;

  for (const site of impactSites) {
    const chord = 2 * (1 - (u * site.x + v * site.y + w * site.z));
    const reach = site.radius * 1.57;
    if (chord >= reach * reach) continue;
    const radial = Math.sqrt(Math.max(0, chord)) / site.radius + erosion * 0.11;
    const floor = 1 - smoothstep(0.46, 0.91, radial);
    const wall = smoothstep(0.70, 0.99, radial) * (1 - smoothstep(1.01, 1.43, radial));
    const ledge = smoothstep(0.57, 0.75, radial) * (1 - smoothstep(0.82, 0.99, radial));
    const center = (1 - smoothstep(0.035, 0.29, radial)) * 0.045 * (site.radius / 0.46);
    elevation += -floor * site.depth + ledge * site.rim * 0.23 + wall * site.rim * (0.96 + erosion * 0.29) + center;
  }

  elevation += erosion * 0.013 + noise(u * 27.0 + 12.4, v * 25.3 + seed, w * 28.6 - 20.0) * 0.008;
  return Math.min(0.48, Math.max(-0.42, elevation));
}

function addGeometry(target, geometry, color, tone = 0) {
  const points = geometry.attributes.position;
  const index = geometry.index;
  for (let i = 0, amount = index ? index.count : points.count; i < amount; i++) {
    const vertex = index ? index.getX(i) : i;
    const x = points.getX(vertex);
    const y = points.getY(vertex);
    const z = points.getZ(vertex);
    const shade = 1 + tone * (y * 1.6 + Math.sin(x * 43 + z * 31 + y * 27) * 0.45 - 0.30);
    target.positions.push(x, y, z);
    target.colors.push(color.r * shade, color.g * shade, color.b * shade);
  }
  geometry.dispose();
}

function slotGeometry(THREE, target, width, height, depth, x, y, z, color) {
  addGeometry(target, new THREE.BoxGeometry(width, height, depth).translate(x, y, z), color);
}

function addDrum(THREE, target, x, z, y, height, topRadius, bottomRadius, color, sides = 8) {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides)
    .rotateY(Math.PI / sides)
    .translate(x, y + height * 0.5, z);
  addGeometry(target, geometry, color, 0.23);
}

function addArchTile(THREE, target, centerY, radius, thickness, start, end, depth, lift, color) {
  const shape = new THREE.Shape();
  for (let side = 0; side <= 1; side++) {
    for (let i = 0; i <= 3; i++) {
      const angle = side === 0 ? start + (end - start) * i / 3 : end - (end - start) * i / 3;
      const r = side === 0 ? radius : radius - thickness;
      const x = r * Math.cos(angle);
      const y = centerY + r * Math.sin(angle);
      if (side === 0 && i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, lift - depth / 2);
  addGeometry(target, geometry, color, 0.21);
}

function makeMesh(THREE, data, materialSettings) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true,
    ...materialSettings
  }));
}

function createLandmark(THREE, variant) {
  const group = new THREE.Group();
  const stone = { positions: [], colors: [] };
  const inlay = { positions: [], colors: [] };
  const footing = new THREE.Color(0x554757);
  const basalt = new THREE.Color(0x675c82);
  const weathered = new THREE.Color(0x877285);
  const gold = new THREE.Color(0xcf9b4a);

  if (variant === 0) {
    // Restored observatory obelisk with beveled terraces and a narrow inlaid seam.
    addDrum(THREE, stone, 0, 0, -0.020, 0.072, 0.113, 0.139, footing, 8);
    addDrum(THREE, stone, 0, 0, 0.048, 0.042, 0.087, 0.103, weathered, 8);
    addDrum(THREE, inlay, 0, 0, 0.080, 0.008, 0.094, 0.095, gold, 8);
    addDrum(THREE, stone, 0, 0, 0.085, 0.025, 0.079, 0.086, basalt, 4);
    addDrum(THREE, stone, 0, 0, 0.107, 0.266, 0.041, 0.077, basalt, 4);
    addDrum(THREE, stone, 0, 0, 0.371, 0.071, 0.006, 0.043, weathered, 4);
    for (const side of [-1, 1]) {
      const seam = new THREE.BoxGeometry(0.007, 0.236, 0.005)
        .rotateX(-side * 0.093)
        .translate(0, 0.233, side * 0.043);
      addGeometry(inlay, seam, gold);
      slotGeometry(THREE, inlay, 0.019, 0.009, 0.005, 0, 0.142, side * 0.051, gold);
    }
  } else if (variant === 1) {
    // A broken meridian gate whose staggered voussoirs expose the remaining gnomon.
    addDrum(THREE, stone, 0, 0, -0.018, 0.057, 0.157, 0.171, footing, 8);
    for (const side of [-1, 1]) {
      const x = side * 0.087;
      addDrum(THREE, stone, x, 0, 0.033, 0.043, 0.043, 0.055, weathered, 4);
      addDrum(THREE, stone, x, 0, 0.073, 0.145, 0.043, 0.038, basalt, 4);
      addDrum(THREE, inlay, x, 0, 0.211, 0.007, 0.042, 0.041, gold, 4);
      slotGeometry(THREE, inlay, 0.006, 0.067, 0.005, x, 0.133, 0.032, gold);
    }
    for (const segment of [0, 1, 3, 4, 5]) {
      const from = segment * Math.PI / 6 + 0.017;
      const to = (segment + 1) * Math.PI / 6 - 0.017;
      addArchTile(THREE, stone, 0.210, 0.123, 0.049, from, to, 0.061, 0, segment % 2 ? weathered : basalt);
      addArchTile(THREE, inlay, 0.210, 0.111, 0.006, from + 0.025, to - 0.025, 0.007, 0.032, gold);
    }
  } else {
    // Fragment of an armillary sphere on a stepped plinth with a fixed stone axis.
    addDrum(THREE, stone, 0, 0, -0.014, 0.063, 0.135, 0.163, footing, 8);
    addDrum(THREE, stone, 0, 0, 0.045, 0.043, 0.110, 0.129, basalt, 8);
    addDrum(THREE, stone, 0, 0, 0.085, 0.054, 0.078, 0.100, weathered, 8);
    addDrum(THREE, inlay, 0, 0, 0.105, 0.006, 0.094, 0.096, gold);
    addDrum(THREE, stone, 0, 0, 0.136, 0.132, 0.045, 0.064, basalt, 6);
    const arc = new THREE.TorusGeometry(0.092, 0.009, 6, 30, Math.PI * 1.64)
      .rotateZ(-0.83)
      .rotateX(0.28)
      .rotateY(0.44)
      .translate(0, 0.291, 0);
    addGeometry(inlay, arc, gold, 0.19);
    const lodestone = new THREE.OctahedronGeometry(0.045).scale(0.70, 1.54, 0.70).translate(0, 0.283, 0);
    addGeometry(stone, lodestone, weathered, 0.31);
    addDrum(THREE, inlay, 0, 0, 0.241, 0.014, 0.047, 0.047, gold, 6);
  }

  group.add(
    makeMesh(THREE, stone, { roughness: 0.84 }),
    makeMesh(THREE, inlay, { roughness: 0.44, metalness: 0.43, emissive: 0x775625, emissiveIntensity: 0.24 })
  );
  return group;
}

export default {
  height,
  surface: {
    low: 0x4d436b,
    mid: 0x7f6793,
    high: 0xc0a1a5,
    cliff: 0x514564,
    shore: 0xa68a89,
    waterDeep: 0x171837,
    waterShallow: 0x524981,
    shoreWidth: 0.051,
    roughness: 0.87,
    waterRoughness: 0.29,
    liquid: 'cosmic'
  },
  sky: {
    horizon: 0xbf92d5,
    zenith: 0x71549e,
    cloud: 0xe6c1a8,
    density: 0.37,
    coverage: 0.27,
    drift: 0.034
  },
  landmarks: { count: 39, minHeight: 0.048, maxSlope: 0.38 },
  createLandmark,
  landDetail: `
    float folding = detailNoise(p * 12.5 + vec3(3.2, -7.5, 19.1));
    float seamAngle = dot(p, vec3(31.0, -18.4, 35.5)) + elevation * 31.0 + folding * 7.7 + grain * 1.8;
    float ore = abs(sin(seamAngle));
    float line = 1.0 - smoothstep(0.038, 0.105 + fwidth(ore) * 0.67, ore);
    float weatheredVein = smoothstep(-0.03, 0.30, folding + fine * 0.32);
    float exposure = smoothstep(0.038, 0.24, slope) * smoothstep(0.017, 0.082, elevation);
    float gilding = line * weatheredVein * exposure * mix(0.25, 1.0, growth);
    float paleDust = smoothstep(0.13, 0.34, elevation) * (1.0 - smoothstep(0.08, 0.32, slope));
    color = mix(color, color * vec3(1.14, 1.03, 1.08), paleDust * (0.73 + fine * 0.11));
    color = mix(color, vec3(0.59, 0.34, 0.105), gilding * 0.67);
    roughness = clamp(roughness + fine * 0.055 - gilding * 0.22, 0.0, 1.0);
    glow = max(glow, gilding * 0.10);
  `
};
