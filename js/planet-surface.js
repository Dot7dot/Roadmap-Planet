import * as THREE from '../vendor/three/three.module.min.js';
import { createTerrainGeometry } from './planet-terrain.js?v=mobile-1';
import { noiseGLSL, cloudShapeGLSL } from './planet-shaders.js';

const liquidModes = { ocean: 0, lake: 1, oasis: 2, ice: 3, reef: 4, lava: 5, vapor: 6, cosmic: 7 };
const colorUniform = hex => ({ value: new THREE.Color(hex) });

function applySurfaceShader(material, key, uniforms, declarations, stages) {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = /* glsl */ `
      attribute float aElevation;
      varying float vElevation;
      varying vec3 vSurface;
      varying vec3 vReliefNormal;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      vElevation = aElevation;
      vSurface = normalize(position);
      vReliefNormal = normal;
    `);
    shader.fragmentShader = /* glsl */ `
      varying float vElevation;
      varying vec3 vSurface;
      varying vec3 vReliefNormal;

      ${noiseGLSL}

      vec3 reliefNormal(vec3 n, vec3 viewPosition, float height) {
        vec3 dx = dFdx(viewPosition);
        vec3 dy = dFdy(viewPosition);
        vec3 crossX = cross(dy, n);
        vec3 crossY = cross(n, dx);
        float det = dot(dx, crossX);
        vec3 gradient = dFdx(height) * crossX + dFdy(height) * crossY;
        return normalize(n - sign(det) * gradient / max(abs(det), 0.000001));
      }

      ${declarations}
    ` + shader.fragmentShader;

    for (const [chunk, code] of Object.entries(stages)) {
      const include = `#include <${chunk}>`;
      shader.fragmentShader = shader.fragmentShader.replace(include, `${include}\n${code}`);
    }
  };
}

function createLandMaterial(environment, biome, seed, time, progress, seaLevel) {
  const { surface, sky, landDetail } = environment;
  const material = new THREE.MeshStandardMaterial({ roughness: surface.roughness, metalness: 0.025, dithering: true });
  applySurfaceShader(material, `terrain-${biome.id}`, {
    uTime: time, uProgress: progress, uSeaLevel: seaLevel,
    uSeed: { value: seed },
    uCloudCoverage: { value: sky.coverage },
    uCloudDrift: { value: sky.drift },
    uShoreWidth: { value: surface.shoreWidth },
    uShore: colorUniform(surface.shore),
    uLow: colorUniform(surface.low),
    uMid: colorUniform(surface.mid),
    uHigh: colorUniform(surface.high),
    uCliff: colorUniform(surface.cliff),
    uDry: { value: new THREE.Color(0x6c605c).lerp(new THREE.Color(surface.cliff), 0.42) },
    uAccent: colorUniform(biome.haloColor)
  }, /* glsl */ `
    uniform float uTime, uProgress, uSeaLevel, uSeed, uCloudCoverage, uCloudDrift, uShoreWidth;
    uniform vec3 uShore, uLow, uMid, uHigh, uCliff, uDry, uAccent;

    ${cloudShapeGLSL}

    void applyBiomeDetail(vec3 p, float elevation, float grain, float fine, float slope, float growth,
                          inout vec3 color, inout float roughness, inout float glow) {
      ${landDetail || ''}
    }
  `, {
    color_fragment: /* glsl */ `
      vec3 p = normalize(vSurface);
      vec3 variation = vec3(uSeed * 0.14, 2.6, -3.7);
      float grain = detailNoise(p * 31.0 + variation);
      float fine = resolvedNoise(p + variation, 122.0);
      float elevation = vElevation;
      float slope = 1.0 - max(0.0, dot(p, normalize(vReliefNormal)));
      float growth = smoothstep(2.0, 57.0, uProgress);
      float lowland = smoothstep(-0.035, 0.13, elevation + grain * 0.041);
      float highland = smoothstep(0.14, 0.45, elevation + grain * 0.035);
      vec3 ground = mix(mix(uLow, uMid, lowland), uHigh, highland);
      float outcrop = smoothstep(0.11, 0.53, slope + grain * 0.07);
      ground = mix(ground, uCliff, outcrop * 0.82);
      vec3 weathered = mix(uDry * 0.72, mix(uDry, uCliff, 0.54), smoothstep(-0.31, 0.42, elevation));
      vec3 color = mix(weathered, ground, growth);
      float shore = 1.0 - smoothstep(0.003, uShoreWidth, abs(elevation - uSeaLevel) + grain * 0.008);
      color = mix(color, uShore, shore * (1.0 - 0.62 * outcrop) * smoothstep(6.0, 23.0, uProgress) * 0.77);
      color *= 1.0 + grain * 0.16 + fine * 0.09;
      float terrainRoughness = roughness;
      float terrainGlow = 0.0;
      applyBiomeDetail(p, elevation, grain, fine, slope, growth, color, terrainRoughness, terrainGlow);
      if (uProgress > 40.0) {
        vec3 cloudP = cloudDomain(normalize(p + vec3(-0.036, 0.030, 0.024)), uTime * uCloudDrift, uSeed);
        float cover = cloudMask(cloudField(cloudP), uCloudCoverage) * smoothstep(40.0, 80.0, uProgress);
        color *= 1.0 - 0.18 * cover;
      }
      diffuseColor.rgb *= max(vec3(0.0), color);
      float terrainGrain = grain * 0.0028 + fine * 0.0017;
    `,
    roughnessmap_fragment: 'roughnessFactor = clamp(terrainRoughness, 0.06, 1.0);',
    normal_fragment_maps: 'normal = reliefNormal(normal, -vViewPosition, terrainGrain);',
    emissivemap_fragment: 'totalEmissiveRadiance += uAccent * max(terrainGlow, 0.0);'
  });
  return material;
}

function createLiquidMaterial(surface, seed, time, seaLevel) {
  const material = new THREE.MeshStandardMaterial({ roughness: surface.waterRoughness, metalness: 0.10, dithering: true });
  applySurfaceShader(material, 'planet-liquids', {
    uTime: time, uSeaLevel: seaLevel,
    uSeed: { value: seed },
    uMode: { value: liquidModes[surface.liquid] },
    uDeep: colorUniform(surface.waterDeep),
    uShallow: colorUniform(surface.waterShallow),
    uFoam: colorUniform(0xd4f8ee),
    uIce: colorUniform(0xb5e6ef),
    uHot: colorUniform(0xff7a1f),
    uSpark: colorUniform(0xffe1a1)
  }, /* glsl */ `
    uniform float uTime, uSeaLevel, uSeed;
    uniform int uMode;
    uniform vec3 uDeep, uShallow, uFoam, uIce, uHot, uSpark;

    void liquidDetail(vec3 p, float depth, out vec3 color, out float bump,
                      inout float roughness, out vec3 emission) {
      vec3 p0 = p + vec3(uSeed * 0.17, -5.1, 3.3);
      float warp = detailNoise(p0 * 12.0);
      float wave = sin(dot(p, vec3(43.0, -18.0, 52.0)) + warp * 3.0 - uTime * 0.78);
      float crossWave = sin(dot(p, vec3(-26.0, 69.0, 15.0)) - warp * 1.7 + uTime * 0.54);
      float ripples = wave * 0.65 + crossWave * 0.35;
      float resolution = 1.0 - smoothstep(0.65, 1.45, length(fwidth(p)) * 67.0);
      float flecks = resolvedNoise(p0 + vec3(uTime * 0.004, 0.0, 0.0), 92.0);
      float shelf = 1.0 - smoothstep(0.008, 0.19, depth);
      vec3 shallowColor = uShallow;
      color = mix(uDeep, shallowColor, shelf);
      emission = vec3(0.0);
      bump = (ripples * resolution * 0.0023 + flecks * 0.0006) * (0.8 + shelf * 0.2);
      float surf = (1.0 - smoothstep(0.006, 0.039, depth)) * smoothstep(0.20, 0.68, ripples * 0.50 + flecks * 0.62);
      color *= 1.0 + ripples * resolution * 0.052 + flecks * 0.05;

      if (uMode == 0) {
        color = mix(color, uFoam, surf * 0.68);
      } else if (uMode == 1) {
        color = mix(color, uFoam, surf * 0.24);
        bump *= 0.52;
      } else if (uMode == 2) {
        color = mix(color, mix(shallowColor, uFoam, 0.50), surf * 0.42);
        bump *= 0.58;
      } else if (uMode == 3) {
        float sheet = detailNoise(p0 * 24.0 + warp * 0.29);
        float ice = smoothstep(0.0, 0.62, sheet + shelf * 0.46);
        float cracks = (1.0 - smoothstep(0.018, 0.055 + fwidth(sheet), abs(sheet + 0.09))) * (0.33 + 0.67 * shelf);
        color = mix(color, uIce * (0.77 + flecks * 0.15), ice * 0.76);
        color = mix(color, uFoam, cracks * 0.25);
        roughness = mix(0.15, 0.48, ice);
        bump = flecks * 0.00058;
      } else if (uMode == 4) {
        float beds = smoothstep(-0.18, 0.66, detailNoise(p0 * 42.0 + warp * 0.24));
        color = mix(color, shallowColor * vec3(1.2, 0.70, 1.15), shelf * beds * 0.56);
        color = mix(color, uFoam, surf * 0.36);
        emission = uShallow * shelf * beds * 0.07;
      } else if (uMode == 5) {
        vec3 flow = p0 * 17.0 + vec3(uTime * 0.055, -uTime * 0.039, warp * 0.75);
        float crust = detailNoise(flow);
        float veins = 1.0 - smoothstep(0.09, 0.38, abs(crust));
        float heat = smoothstep(-0.36, 0.42, detailNoise(flow * 0.44)) * 0.63 + veins * 0.37;
        color = mix(uDeep * 0.40, uShallow, heat);
        color = mix(color, uHot, veins * 0.66);
        emission = mix(uShallow, uHot, 0.58) * (0.28 + heat * 0.84) + uSpark * veins * veins * heat * 0.18;
        roughness = mix(0.70, 0.36, heat);
        bump = crust * 0.0024;
      } else if (uMode == 6) {
        vec3 wind = p0 * 11.0 + vec3(warp * 0.58 + uTime * 0.038, -uTime * 0.017, warp);
        float billows = detailNoise(wind) * 0.60 + detailNoise(wind * 2.72) * 0.40;
        float pearl = smoothstep(-0.57, 0.55, billows + shelf * 0.26);
        color = mix(uDeep, uShallow, pearl * 0.84 + shelf * 0.14);
        emission = color * 0.12;
        roughness = 0.82;
        bump = billows * 0.005;
      } else if (uMode == 7) {
        float currents = detailNoise(p0 * 21.0 + vec3(warp * 0.35, uTime * 0.025, 0.0));
        float shimmer = smoothstep(0.42, 0.83, flecks) * (0.55 + currents * 0.45);
        color = mix(uDeep, uShallow, shelf * 0.62 + currents * 0.12 + 0.13);
        emission = uSpark * shimmer * 0.38 + uShallow * shelf * 0.11;
      }
    }
  `, {
    color_fragment: /* glsl */ `
      vec3 p = normalize(vSurface);
      float depth = max(0.0, uSeaLevel - vElevation);
      vec3 liquidColor;
      float liquidHeight;
      vec3 liquidEmission;
      float liquidRoughness = roughness;
      liquidDetail(p, depth, liquidColor, liquidHeight, liquidRoughness, liquidEmission);
      float horizon = pow(1.0 - clamp(normalize(vNormal).z, 0.0, 1.0), 4.0);
      diffuseColor.rgb *= mix(liquidColor, uFoam, horizon * 0.14);
    `,
    roughnessmap_fragment: 'roughnessFactor = clamp(liquidRoughness, 0.06, 1.0);',
    normal_fragment_maps: 'normal = reliefNormal(normal, -vViewPosition, liquidHeight);',
    emissivemap_fragment: 'totalEmissiveRadiance += liquidEmission;'
  });
  return material;
}

export function createPlanetSurface(biome, environment, sampleHeight, seed, time, progress, seaLevel, compact) {
  const geometry = createTerrainGeometry(sampleHeight, compact);
  return {
    land: new THREE.Mesh(geometry.land, createLandMaterial(environment, biome, seed, time, progress, seaLevel)),
    liquid: new THREE.Mesh(geometry.liquid, createLiquidMaterial(environment.surface, seed, time, seaLevel))
  };
}
