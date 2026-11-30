import * as THREE from '../vendor/three/three.module.min.js';

export const PLANET_RADIUS = 2.02;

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

export function createTerrainGeometry(sampleHeight, compact) {
  return {
    land: makeSurface(sampleHeight, compact ? 144 : 208, compact ? 96 : 132, true),
    liquid: makeSurface(sampleHeight, compact ? 112 : 144, compact ? 72 : 96, false)
  };
}
