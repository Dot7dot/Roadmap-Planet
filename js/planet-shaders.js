export const noiseGLSL = /* glsl */ `
  float globeHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float detailNoise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(globeHash(cell), globeHash(cell + vec3(1.0, 0.0, 0.0)), f.x);
    float b = mix(globeHash(cell + vec3(0.0, 1.0, 0.0)), globeHash(cell + vec3(1.0, 1.0, 0.0)), f.x);
    float c = mix(globeHash(cell + vec3(0.0, 0.0, 1.0)), globeHash(cell + vec3(1.0, 0.0, 1.0)), f.x);
    float d = mix(globeHash(cell + vec3(0.0, 1.0, 1.0)), globeHash(cell + vec3(1.0)), f.x);
    return 2.0 * mix(mix(a, b, f.y), mix(c, d, f.y), f.z) - 1.0;
  }

  float resolvedNoise(vec3 p, float frequency) {
    return detailNoise(p * frequency) * (1.0 - smoothstep(0.55, 1.25, length(fwidth(p)) * frequency));
  }
`;

export const cloudShapeGLSL = /* glsl */ `
  vec3 cloudDomain(vec3 p, float wind, float seed) {
    float angle = wind + p.y * 0.22;
    float s = sin(angle);
    float c = cos(angle);
    return vec3(c * p.x - s * p.z, p.y * 1.40, s * p.x + c * p.z) + vec3(seed, 2.1, -seed * 0.52);
  }

  float cloudField(vec3 p) {
    float regional = detailNoise(p * 3.0);
    p += regional * vec3(0.14, -0.07, 0.19);
    return regional * 0.55 + detailNoise(p * 8.5) * 0.32 + detailNoise(p * 19.0) * 0.13;
  }

  float cloudMask(float field, float coverage) {
    float threshold = mix(0.54, 0.04, coverage);
    return smoothstep(threshold - 0.07, threshold + 0.20, field);
  }
`;
