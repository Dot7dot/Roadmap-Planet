function lerp(a, b, t) {
  return a + (b - a) * t;
}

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

export function terrainSeed(hash) {
  return (hash % 1000003) / 1000003 * 13;
}

export function planetSeaLevel(progress) {
  const fill = Math.min(1, Math.max(0, progress / 20));
  return -0.22 * (1 - fill * fill * (3 - 2 * fill));
}
