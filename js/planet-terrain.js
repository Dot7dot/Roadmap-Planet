import * as THREE from '../vendor/three/three.module.min.js';

export const PLANET_RADIUS = 2.02;

function latticeValue(x, y, z) {
  let hash = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(z, 2798796415);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return ((hash ^ (hash >>> 16)) >>> 0) * (2 / 0xffffffff) - 1;
}

export function terrainNoise(x, y, z) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const tx = x - i;
  const ty = y - j;
  const tz = z - k;
  const u = tx * tx * (3 - 2 * tx);
  const v = ty * ty * (3 - 2 * ty);
  const w = tz * tz * (3 - 2 * tz);
  const { lerp } = THREE.MathUtils;
  const near = lerp(
    lerp(latticeValue(i, j, k), latticeValue(i + 1, j, k), u),
    lerp(latticeValue(i, j + 1, k), latticeValue(i + 1, j + 1, k), u), v
  );
  const far = lerp(
    lerp(latticeValue(i, j, k + 1), latticeValue(i + 1, j, k + 1), u),
    lerp(latticeValue(i, j + 1, k + 1), latticeValue(i + 1, j + 1, k + 1), u), v
  );
  return lerp(near, far, w);
}

export function terrainSampler(environment, seed) {
  return (x, y, z) => environment.height(x, y, z, seed, terrainNoise);
}

// SphereGeometry duplicates vertices at the meridian and poles for UVs.
function smoothSphereNormals(geometry, width, height) {
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const rowLength = width + 1;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let row = 1; row < height; row++) {
    const first = row * rowLength;
    const last = first + width;
    a.fromBufferAttribute(normals, first).add(b.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, a.x, a.y, a.z);
    normals.setXYZ(last, a.x, a.y, a.z);
  }

  for (const row of [0, height]) {
    const first = row * rowLength;
    a.set(0, 0, 0);
    for (let i = 0; i < rowLength; i++) a.add(b.fromBufferAttribute(normals, first + i));
    a.normalize();
    for (let i = 0; i < rowLength; i++) normals.setXYZ(first + i, a.x, a.y, a.z);
  }
}

function makeSurface(sampleHeight, width, height, elevated) {
  const geometry = new THREE.SphereGeometry(PLANET_RADIUS, width, height);
  const { normal, position } = geometry.attributes;
  const elevations = new Float32Array(position.count);

  for (let i = 0; i < position.count; i++) {
    const x = normal.getX(i), y = normal.getY(i), z = normal.getZ(i);
    const elevation = sampleHeight(x, y, z);
    elevations[i] = elevation;
    if (elevated) {
      const radius = PLANET_RADIUS + elevation;
      position.setXYZ(i, x * radius, y * radius, z * radius);
    }
  }

  geometry.setAttribute('aElevation', new THREE.BufferAttribute(elevations, 1));
  if (elevated) smoothSphereNormals(geometry, width, height);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createTerrainGeometry(sampleHeight) {
  return {
    land: makeSurface(sampleHeight, 208, 132, true),
    liquid: makeSurface(sampleHeight, 144, 96, false)
  };
}
