import * as THREE from '../vendor/three/three.module.min.js';
import { PLANET_RADIUS, ELEVATION_HEIGHT, computeElevation } from './planet-surface.js';

function createBiomeStructure(biome, idx) {
  const style = biome.floraStyle;
  const col = biome.treePalettes[idx % biome.treePalettes.length];
  const g = new THREE.Group();

  if (style === 'crystal' || style === 'volcanic' || style === 'astral') {
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: style === 'volcanic' || style === 'astral' ? 0.35 : 0.18,
      flatShading: true,
      roughness: 0.35,
      metalness: style === 'astral' ? 0.55 : 0.15
    });
    const h = style === 'astral' ? 0.36 : 0.28;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.072, h, style === 'astral' ? 4 : 5), mat);
    spire.position.y = h / 2;
    g.add(spire);
    if (idx % 2 === 0) {
      const side = new THREE.Mesh(new THREE.ConeGeometry(0.046, h * 0.62, 5), mat);
      side.position.set(0.058, h * 0.28, 0.02);
      side.rotation.z = -0.35;
      g.add(side);
    }
    return g;
  }

  if (style === 'coral') {
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.22, flatShading: true, roughness: 0.6 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.044, 0.17, 5), mat);
    stem.position.y = 0.085;
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), mat);
    cap.position.y = 0.2;
    cap.scale.y = 0.6;
    g.add(cap);
    return g;
  }

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.036, 0.18, 5),
    new THREE.MeshStandardMaterial({ color: style === 'aether' ? 0xe2e8f0 : 0x6b4423, flatShading: true, roughness: 0.88 })
  );
  trunk.position.y = 0.09;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: col, flatShading: true, roughness: 0.72 });
  if (idx % 2 === 0 && style !== 'sakura') {
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.23, 6), leafMat);
    c1.position.y = 0.22; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 6), leafMat);
    c2.position.y = 0.34; g.add(c2);
  } else {
    const cr1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), leafMat);
    cr1.position.y = 0.24; g.add(cr1);
    const cr2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.082, 0), leafMat);
    cr2.position.set(0.055, 0.2, 0.04); g.add(cr2);
  }
  return g;
}

function createCraterMesh(radius) {
  const geom = new THREE.TorusGeometry(radius, radius * 0.28, 5, 7);
  geom.rotateX(Math.PI / 2);
  return new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0x574e47, flatShading: true, roughness: 0.95 }));
}

function createSproutMesh(biome, rand) {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: biome.lushHigh, flatShading: true, roughness: 0.75 });
  const blades = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < blades; i++) {
    const geom = new THREE.ConeGeometry(0.032, 0.14 + rand() * 0.06, 4);
    geom.translate(0, 0.07, 0);
    const blade = new THREE.Mesh(geom, bladeMat);
    blade.rotation.z = (rand() - 0.5) * 0.65;
    blade.rotation.x = (rand() - 0.5) * 0.65;
    blade.rotation.y = (i / blades) * Math.PI * 2;
    g.add(blade);
  }
  return g;
}

function createFlowerMesh(biome, flowerCol) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.08, 4), new THREE.MeshStandardMaterial({ color: biome.lushMid, flatShading: true }));
  stem.position.y = 0.04;
  g.add(stem);
  const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), new THREE.MeshStandardMaterial({ color: flowerCol, emissive: flowerCol, emissiveIntensity: 0.28, flatShading: true }));
  head.position.y = 0.09;
  head.scale.y = 0.55;
  g.add(head);
  return g;
}

export function createCloudMesh(biome, rand) {
  const g = new THREE.Group();
  const cloudColor = biome.id === 'magma' ? 0x64748b : biome.id === 'nebula' ? 0xf5d0fe : 0xffffff;
  const mat = new THREE.MeshStandardMaterial({ color: cloudColor, transparent: true, opacity: 0.86, depthWrite: false, roughness: 0.9 });
  const puffs = [
    { x: 0, y: 0, z: 0, r: 0.15 },
    { x: 0.13, y: -0.02, z: 0.03, r: 0.115 },
    { x: -0.13, y: -0.01, z: -0.02, r: 0.11 },
    { x: 0.04, y: 0.05, z: -0.05, r: 0.1 }
  ];
  for (const p of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 12, 9), mat);
    m.position.set(p.x, p.y, p.z);
    m.rotation.set(rand() * 2, rand() * 2, 0);
    g.add(m);
  }
  return g;
}

function surfaceSlots(seed, rand) {
  const spots = [];
  const slots = 160;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < slots; i++) {
    const y = 1 - i * 2 / (slots - 1);
    const r = Math.sqrt(1 - y * y);
    const angle = goldenAngle * i + rand() * 0.45;
    const normal = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    const elevation = computeElevation(normal.x, normal.y, normal.z, seed);
    if (y < 0.88 && elevation > 0.016) spots.push({ normal, elevation });
  }
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  return spots;
}

function createBatch(root, template, items, scaleAtProgress) {
  const meshes = template.children.map(part => {
    part.updateMatrix();
    part.geometry.applyMatrix4(part.matrix);
    const batch = new THREE.InstancedMesh(part.geometry, part.material, items.length);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    root.add(batch);
    return batch;
  });
  const pose = new THREE.Object3D();

  return progress => {
    let count = 0;
    for (const item of items) {
      const scale = item.baseScale * scaleAtProgress(progress, item);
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

export function createSurfaceDecorations(root, biome, seed, rand) {
  const spots = surfaceSlots(seed, rand);
  const updates = [];
  const up = new THREE.Vector3(0, 1, 0);

  function addBatches(placements, variations, createParts, start, span, fade = false) {
    const itemsByVariation = Array.from({ length: variations }, () => []);
    placements.forEach(({ normal, elevation }, index) => {
      const position = normal.clone().multiplyScalar(PLANET_RADIUS + elevation * ELEVATION_HEIGHT - 0.016);
      const spin = new THREE.Quaternion().setFromAxisAngle(up, rand() * Math.PI * 2);
      const orientation = new THREE.Quaternion().setFromUnitVectors(up, normal).multiply(spin);
      itemsByVariation[index % variations].push({
        position, orientation, baseScale: 0.72 + rand() * 0.52,
        threshold: start + (index / placements.length) * span
      });
    });

    itemsByVariation.forEach((items, i) => {
      if (!items.length) return;
      const update = createBatch(root, createParts(i), items, (progress, item) => {
        const grown = THREE.MathUtils.smoothstep(progress, item.threshold, item.threshold + 12);
        return fade ? 1 - grown : grown;
      });
      updates.push(update);
    });
  }

  addBatches(spots.slice(0, 14), 1, () => new THREE.Group().add(createCraterMesh(0.142)), 5, 17, true);
  addBatches(spots.slice(0, 34), 2, () => createSproutMesh(biome, rand), 22, 19);
  addBatches(spots.slice(10, 57), 6, i => createBiomeStructure(biome, i), 36, 30);
  addBatches(spots.slice(20, 52), biome.flowerColors.length, i => createFlowerMesh(biome, biome.flowerColors[i]), 60, 22);

  return progress => updates.forEach(update => update(progress));
}

export function createRoadmapFlag(biome, seed) {
  const group = new THREE.Group();
  const poleRadius = Math.max(PLANET_RADIUS, PLANET_RADIUS + computeElevation(0, 1, 0, seed) * ELEVATION_HEIGHT);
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
