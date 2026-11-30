import * as THREE from '../vendor/three/three.module.min.js';
import { PLANET_RADIUS } from './planet-terrain.js?v=mobile-1';
import { terrainNoise } from './terrain-field.js';

function surfaceSlots(sampleHeight, seed, rand) {
  const spots = [];
  const slots = 420;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();
  const nearby = new THREE.Vector3();
  const step = 0.016;
  for (let i = 0; i < slots; i++) {
    const y = 1 - (i + 0.5) * 2 / slots;
    if (y > 0.89) continue;
    const radius = Math.sqrt(1 - y * y);
    const angle = goldenAngle * i + rand() * 0.17;
    const normal = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const elevation = sampleHeight(normal.x, normal.y, normal.z);
    if (elevation < 0.014) continue;

    tangent.set(normal.z, 0, -normal.x).normalize();
    bitangent.crossVectors(normal, tangent);
    nearby.copy(normal).addScaledVector(tangent, step).normalize();
    const u = sampleHeight(nearby.x, nearby.y, nearby.z) - elevation;
    nearby.copy(normal).addScaledVector(bitangent, step).normalize();
    const v = sampleHeight(nearby.x, nearby.y, nearby.z) - elevation;
    const slope = 1 - 1 / Math.hypot(1, u / (step * PLANET_RADIUS), v / (step * PLANET_RADIUS));
    const density = terrainNoise(normal.x * 5.6 + seed, normal.y * 5.6, normal.z * 5.6 - seed);
    spots.push({ normal, elevation, slope, rank: rand() + density * 0.55 });
  }
  return spots.sort((a, b) => b.rank - a.rank);
}

function collectParts(template) {
  const byMaterial = new Map();
  const originals = new Set();
  template.updateMatrixWorld(true);
  template.traverse(part => {
    if (!part.isMesh) return;
    originals.add(part.geometry);
    const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
    const parts = byMaterial.get(part.material) || [];
    parts.push(geometry);
    byMaterial.set(part.material, parts);
  });
  originals.forEach(geometry => geometry.dispose());
  return byMaterial;
}

function mergeParts(parts, vertexColors) {
  if (parts.length === 1) return parts[0];

  const vertexCount = parts.reduce((total, geometry) => total + geometry.attributes.position.count, 0);
  const indexCount = parts.reduce((total, geometry) => total + (geometry.index?.count ?? geometry.attributes.position.count), 0);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(positions.length);
  const colors = vertexColors ? new Float32Array(positions.length).fill(1) : null;
  const indices = new Uint16Array(indexCount);
  let vertexOffset = 0;
  let indexOffset = 0;

  for (const geometry of parts) {
    const { position, normal, color } = geometry.attributes;
    positions.set(position.array, vertexOffset * 3);
    normals.set(normal.array, vertexOffset * 3);
    if (colors && color) colors.set(color.array, vertexOffset * 3);
    const count = geometry.index?.count ?? position.count;
    for (let i = 0; i < count; i++) {
      indices[indexOffset + i] = vertexOffset + (geometry.index?.getX(i) ?? i);
    }
    vertexOffset += position.count;
    indexOffset += count;
    geometry.dispose();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (colors) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

function createBatch(root, template, items) {
  const meshes = [];
  for (const [material, parts] of collectParts(template)) {
    const geometry = mergeParts(parts, material.vertexColors);
    const batch = new THREE.InstancedMesh(geometry, material, items.length);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    root.add(batch);
    meshes.push(batch);
  }
  const pose = new THREE.Object3D();

  return progress => {
    let count = 0;
    for (const item of items) {
      const growth = THREE.MathUtils.smoothstep(progress, item.threshold, item.threshold + 12);
      const scale = item.baseScale * THREE.MathUtils.lerp(item.initialScale, 1, growth);
      if (scale <= 0.01) continue;
      pose.position.copy(item.position);
      pose.quaternion.copy(item.orientation);
      pose.scale.setScalar(scale);
      pose.updateMatrix();
      for (const mesh of meshes) mesh.setMatrixAt(count, pose.matrix);
      count++;
    }

    for (const mesh of meshes) {
      mesh.visible = count > 0;
      mesh.count = count;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

function createRock(environment, variation) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const mineral = new THREE.Color(environment.surface.cliff);
  const sediment = new THREE.Color(environment.surface.high);
  const tint = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const shape = terrainNoise(x * 2.6 + variation * 3.3, y * 2.5, z * 2.5) * 0.23 + 0.84;
    points.setXYZ(i, x * 0.061 * shape, (y + 0.52) * 0.044 * shape, z * (0.053 + variation * 0.014) * shape);
    tint.lerpColors(mineral, sediment, THREE.MathUtils.clamp((y + shape) * 0.33, 0, 0.56));
    tint.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Group().add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    roughness: 0.90, flatShading: true, vertexColors: true
  })));
}

export function createSurfaceDecorations(root, environment, sampleHeight, seed, rand) {
  const spots = surfaceSlots(sampleHeight, seed, rand);
  const { count, minHeight, maxSlope } = environment.landmarks;
  const landmarkSpots = spots.filter(spot => spot.elevation > minHeight && spot.slope < maxSlope).slice(0, count);
  const landmarkSet = new Set(landmarkSpots);
  const rockSpots = spots.filter(spot => !landmarkSet.has(spot)).slice(0, 72);
  const up = new THREE.Vector3(0, 1, 0);
  const updates = [];

  function addBatches(placements, variants, createModel, start, span, initialScale) {
    const batches = Array.from({ length: variants }, () => []);
    placements.forEach(({ normal, elevation }, i) => {
      const spin = new THREE.Quaternion().setFromAxisAngle(up, rand() * Math.PI * 2);
      batches[i % variants].push({
        position: normal.clone().multiplyScalar(PLANET_RADIUS + elevation - 0.018),
        orientation: new THREE.Quaternion().setFromUnitVectors(up, normal).multiply(spin),
        baseScale: 0.50 + rand() ** 1.5 * 0.79,
        threshold: start + i / placements.length * span,
        initialScale
      });
    });
    batches.forEach((items, index) => {
      if (items.length) updates.push(createBatch(root, createModel(index), items));
    });
  }

  addBatches(rockSpots, 2, index => createRock(environment, index), 8, 31, 0.53);
  addBatches(landmarkSpots, 3, index => environment.createLandmark(THREE, index), 26, 40, 0);

  return progress => updates.forEach(update => update(progress));
}

export function createRoadmapFlag(biome, sampleHeight) {
  const group = new THREE.Group();
  const poleRadius = Math.max(PLANET_RADIUS, PLANET_RADIUS + sampleHeight(0, 1, 0));
  group.position.y = poleRadius - 0.035;

  const silver = new THREE.Color(0xe2e8f0);
  const gold = new THREE.Color(0xfbbf24);
  const poleMaterial = new THREE.MeshStandardMaterial({ color: silver, roughness: 0.35, metalness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.78, 8), poleMaterial);
  pole.position.y = 0.39;
  group.add(pole);

  const finialMaterial = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.42 });
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), finialMaterial);
  finial.position.y = 0.81;
  group.add(finial);

  const width = 0.62;
  const fabric = new THREE.PlaneGeometry(width, 0.29, 14, 4);
  fabric.translate(width / 2, 0, 0);
  const positions = fabric.attributes.position;
  positions.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, positions.getY(i) * (1 - (positions.getX(i) / width) * 0.45));
  }

  const material = new THREE.MeshStandardMaterial({
    color: biome.flagColor, emissive: biome.flagColor, emissiveIntensity: 0.19,
    side: THREE.DoubleSide, flatShading: true, roughness: 0.58
  });
  const cloth = new THREE.Mesh(fabric, material);
  cloth.position.set(0.018, 0.60, 0);
  group.add(cloth);

  return {
    group,
    setProgress(progress) {
      const complete = THREE.MathUtils.smoothstep(progress, 94, 100);
      poleMaterial.color.lerpColors(silver, gold, complete);
      finialMaterial.emissiveIntensity = 0.25 + complete * 0.95;
    },
    animate(time) {
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        positions.setZ(i, Math.sin(time * 4.2 - x * 8.5) * x * 0.16);
      }
      positions.needsUpdate = true;
    }
  };
}
