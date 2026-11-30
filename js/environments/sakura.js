function smoothstep(min, max, value) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

function height(x, y, z, seed, noise) {
  const land = noise(x * 1.52 + seed, y * 1.52 + 6.9, z * 1.52 - seed * 0.28);
  const hills = noise(x * 3.78 + 4.7, y * 3.78 - seed, z * 3.78 + 6.2);
  const foothills = noise(x * 8.6 + 1.8, y * 8.6 + 5.2, z * 8.6 + seed);
  const channel = noise(x * 2.93 + seed * 0.61, y * 2.93 + 11.2 + hills * 0.22, z * 2.93 - 8.1);
  const lakeValley = 1 - smoothstep(0.014, 0.19, Math.abs(channel + 0.033 + foothills * 0.03));
  const ridged = 1 - Math.abs(noise(x * 5.2 + 7.3, y * 5.2 + seed * 0.84, z * 5.2 + 3.8));
  const uplands = Math.pow(ridged, 2.5) * smoothstep(0.17, 0.72, land);
  const hillside = 0.021 + land * 0.237 + hills * 0.104 + foothills * 0.035 + uplands * 0.144;
  const terrace = 0.011 * Math.sin(hillside * 36 + foothills * 0.76) * smoothstep(0.02, 0.17, hillside);
  const bedrock = noise(x * 18.9 - 5.7, y * 18.9 + 8.7, z * 18.9 + seed) * 0.012;
  return Math.max(-0.40, Math.min(0.46, hillside + terrace + bedrock - lakeValley * (0.125 + 0.07 * (1 - uplands))));
}

const treeForms = [
  { leanX: -0.032, leanZ: 0.008, width: 1.04, height: 0.92, blossom: 0xdf7597, shade: 0x9b4776 },
  { leanX: 0.034, leanZ: -0.018, width: 0.91, height: 1.09, blossom: 0xf34f8e, shade: 0xa44169 },
  { leanX: 0.014, leanZ: 0.040, width: 1.02, height: 1.00, blossom: 0xf3a8b9, shade: 0xbd628c }
];

const canopySectors = [
  [0.004, 0.346, -0.008, 0.073, 0.052, 0.067],
  [-0.079, 0.302, 0.020, 0.069, 0.056, 0.061],
  [0.066, 0.319, -0.045, 0.067, 0.056, 0.065],
  [-0.041, 0.327, -0.062, 0.064, 0.053, 0.065],
  [0.049, 0.291, 0.061, 0.070, 0.048, 0.064],
  [-0.047, 0.293, 0.064, 0.059, 0.045, 0.053],
  [0.077, 0.277, 0.012, 0.053, 0.045, 0.050]
];

function mergeParts(THREE, parts, material) {
  const count = parts.reduce((total, part) => total + (part.index?.count ?? part.attributes.position.count), 0);
  const attributes = {
    position: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    color: new Float32Array(count * 3)
  };
  let offset = 0;
  for (const part of parts) {
    const triangles = part.index ? part.toNonIndexed() : part;
    for (const [name, buffer] of Object.entries(attributes)) buffer.set(triangles.attributes[name].array, offset);
    offset += triangles.attributes.position.count * 3;
    if (triangles !== part) triangles.dispose();
    part.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, buffer] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(buffer, 3));
  }
  return new THREE.Mesh(geometry, material);
}

function createLandmark(THREE, variant) {
  const form = treeForms[variant];
  const branchParts = [];
  const blossomParts = [];
  const up = new THREE.Vector3(0, 1, 0);
  const bark = new THREE.Color(0x4e3841);
  const barkRim = new THREE.Color(0x96706b);
  const palePetal = new THREE.Color(0xffd9d8);
  const litPetal = new THREE.Color(form.blossom);
  const shadowPetal = new THREE.Color(form.shade);
  const tint = new THREE.Color();

  function addBranch(start, end, baseRadius, tipRadius) {
    const offset = new THREE.Vector3().subVectors(end, start);
    const center = new THREE.Vector3().lerpVectors(start, end, 0.5);
    const geometry = new THREE.CylinderGeometry(tipRadius, baseRadius, offset.length(), 7);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, offset.normalize()));
    geometry.translate(center.x, center.y, center.z);
    const pos = geometry.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const band = Math.sin(pos.getY(i) * 184 + pos.getX(i) * 42) * 0.14;
      const light = 0.28 + 0.18 * Math.sin(pos.getZ(i) * 92 + pos.getX(i) * 36) + band;
      tint.lerpColors(bark, barkRim, light).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    branchParts.push(geometry);
  }

  function addBlossoms(x, y, z, rx, ry, rz, detail, phase, edge) {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const pos = geometry.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const lobe = Math.sin(px * 7.2 + pz * 4.7 + phase) * Math.cos(py * 5.7 - pz * 2.4);
      const blotch = Math.sin(px * 19.4 + py * 12.1 + phase) * Math.cos(pz * 16.4 - py * 9.3);
      const bulge = 1 + lobe * 0.16 + blotch * 0.036;
      pos.setXYZ(i, px * bulge, py * bulge, pz * bulge);
      tint.lerpColors(shadowPetal, litPetal, 0.55 + py * 0.24 + lobe * 0.14)
        .lerp(palePetal, 0.11 + edge * 0.23 + smoothstep(0.12, 0.86, py + blotch * 0.3) * 0.31)
        .toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.scale(rx, ry, rz);
    geometry.translate(x, y, z);
    blossomParts.push(geometry);
  }

  const point = (x, y, z) => new THREE.Vector3(x + form.leanX * y * 3, y * form.height, z + form.leanZ * y * 3);
  const root = new THREE.Vector3(0, -0.013, 0);
  const heel = point(0.004, 0.061, 0.003);
  const trunk = point(-0.006, 0.127, -0.003);
  const fork = point(0.003, 0.207, 0.009);
  const crown = point(-0.003, 0.304, -0.012);
  addBranch(root, heel, 0.027, 0.021);
  addBranch(heel, trunk, 0.021, 0.015);
  addBranch(trunk, fork, 0.015, 0.010);
  addBranch(fork, crown, 0.010, 0.003);

  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3 + variant * 0.56;
    addBranch(heel, new THREE.Vector3(Math.cos(angle) * 0.053, -0.008, Math.sin(angle) * 0.053), 0.014, 0.004);
  }

  for (const [i, [x, y, z, rx, ry, rz]] of canopySectors.entries()) {
    const center = point(x * form.width, y, z * form.width);
    addBlossoms(center.x, center.y, center.z, rx * form.width, ry, rz * form.width, 1, i * 1.9 + variant, 0);
    if (i === 0) continue;

    const start = i % 2 === 0 ? fork : trunk;
    const reach = new THREE.Vector3().lerpVectors(start, center, 0.61).add(new THREE.Vector3(0, -0.008, 0));
    addBranch(start, reach, 0.011, 0.006);
    addBranch(reach, center, 0.006, 0.0028);

    for (const sign of [-1, 1]) {
      const phase = i * 4.21 + sign * 1.73 + variant;
      const px = center.x + Math.cos(phase) * rx * 0.71;
      const py = center.y + (0.3 + Math.sin(phase * 1.7) * 0.38) * ry;
      const pz = center.z + Math.sin(phase) * rz * 0.69;
      addBlossoms(px, py, pz, rx * 0.44, ry * 0.51, rz * 0.46, 0, phase, 1);
    }
  }

  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const petals = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  return new THREE.Group().add(mergeParts(THREE, branchParts, wood), mergeParts(THREE, blossomParts, petals));
}

export default {
  height,
  surface: {
    low: 0x416d58,
    mid: 0x728c61,
    high: 0xb5989d,
    cliff: 0x68616b,
    shore: 0xcfab92,
    waterDeep: 0x1b416e,
    waterShallow: 0x54a2a0,
    shoreWidth: 0.048,
    roughness: 0.87,
    waterRoughness: 0.24,
    liquid: 'lake'
  },
  sky: {
    horizon: 0xf2a9c9,
    zenith: 0x8f6dba,
    cloud: 0xffdfeb,
    density: 0.44,
    coverage: 0.46,
    drift: 0.038
  },
  landmarks: { count: 47, minHeight: 0.035, maxSlope: 0.48 },
  createLandmark,
  landDetail: `
    float grove = detailNoise(p * 18.0 + vec3(2.7, -8.1, 4.0));
    float flowerLitter = smoothstep(0.03, 0.63, grove + grain * 0.27)
      * smoothstep(0.031, 0.10, elevation) * (1.0 - smoothstep(0.15, 0.31, elevation))
      * (1.0 - smoothstep(0.09, 0.25, slope)) * growth;
    color = mix(color, vec3(0.51, 0.22, 0.26), flowerLitter * (0.30 + 0.12 * fine));
    float slateGrain = cos(elevation * 171.0 + grain * 2.2);
    float fissures = smoothstep(0.26, 0.80, slateGrain) * smoothstep(0.08, 0.38, slope);
    color *= 1.0 - fissures * 0.14;
    roughness = clamp(roughness + 0.07 * fissures - 0.09 * flowerLitter, 0.62, 0.99);
  `
};
