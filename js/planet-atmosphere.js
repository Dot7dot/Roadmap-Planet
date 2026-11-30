import * as THREE from '../vendor/three/three.module.min.js';
import { PLANET_RADIUS } from './planet-terrain.js?v=mobile-1';
import { noiseGLSL, cloudShapeGLSL } from './planet-shaders.js';

export function createAtmosphere(sky, progress) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uHorizon: { value: new THREE.Color(sky.horizon) },
      uZenith: { value: new THREE.Color(sky.zenith) },
      uDensity: { value: sky.density },
      uProgress: progress
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vViewNormal;
      void main() {
        vViewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon, uZenith;
      uniform float uDensity, uProgress;
      varying vec3 vViewNormal;
      void main() {
        vec3 n = normalize(vViewNormal);
        float facing = max(0.0, n.z);
        float limb = pow(1.0 - facing, 3.1) * smoothstep(0.03, 0.43, facing);
        float sunlight = 0.30 + 0.70 * smoothstep(-0.74, 0.62, dot(n, normalize(vec3(-0.50, 0.62, 0.57))));
        vec3 color = mix(uZenith, uHorizon, pow(1.0 - facing, 2.0));
        float opacity = limb * uDensity * sunlight * mix(0.37, 1.15, smoothstep(0.0, 90.0, uProgress));
        gl_FragColor = vec4(color, opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  return new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS + 0.32, 96, 64), material);
}

export function createCloudLayer(sky, seed, time, progress, isVapor) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCloud: { value: new THREE.Color(sky.cloud) },
      uZenith: { value: new THREE.Color(sky.zenith) },
      uCoverage: { value: sky.coverage },
      uDrift: { value: sky.drift },
      uSeed: { value: seed },
      uTime: time,
      uProgress: progress,
      uCloudHeight: { value: isVapor ? 0.23 : 0.27 }
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uCloudHeight;
      varying vec3 vDirection, vViewNormal;
      void main() {
        vDirection = normal;
        vViewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uCloudHeight, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCloud, uZenith;
      uniform float uTime, uProgress, uSeed, uCoverage, uDrift;
      varying vec3 vDirection, vViewNormal;
      ${noiseGLSL}
      ${cloudShapeGLSL}
      void main() {
        vec3 n = normalize(vViewNormal);
        vec3 domain = cloudDomain(normalize(vDirection), uTime * uDrift, uSeed);
        float field = cloudField(domain);
        float edge = resolvedNoise(domain + vec3(0.3, 0.0, 1.25), 41.0);
        float cover = cloudMask(field + edge * 0.075, uCoverage);
        float life = smoothstep(27.0, 82.0, uProgress);
        float opacity = cover * life * smoothstep(0.02, 0.38, n.z) * 0.86;
        float lit = 0.39 + 0.61 * smoothstep(-0.72, 0.87, dot(n, normalize(vec3(-0.50, 0.62, 0.57))));
        float thickness = smoothstep(-0.02, 0.45, field);
        vec3 mist = mix(uZenith * 0.57, uCloud * 0.66, lit);
        vec3 color = mix(mist, uCloud * 1.30, thickness * lit);
        gl_FragColor = vec4(color, opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const cloudLayer = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS, 112, 72), material);
  cloudLayer.frustumCulled = false;
  return cloudLayer;
}

export function createPolarLights(seed, time, progress) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSeed: { value: seed }, uTime: time, uProgress: progress },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uSeed, uTime;
      varying vec2 vCurtain;
      void main() {
        vCurtain = uv;
        float longitude = uv.x * 6.2831853;
        float fold = sin(longitude * 4.0 + uSeed + uTime * 0.15) * 0.057
                   + sin(longitude * 7.0 - uSeed * 1.8 - uTime * 0.11) * 0.029;
        float latitude = 1.04 + fold + uv.y * 0.085;
        float radius = 2.45 + uv.y * 0.58;
        vec3 p = vec3(cos(latitude) * cos(longitude), sin(latitude), cos(latitude) * sin(longitude)) * radius;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSeed, uTime, uProgress;
      varying vec2 vCurtain;
      void main() {
        float phase = vCurtain.x * 6.2831853;
        float window = smoothstep(-0.36, 0.86, sin(phase * 2.0 + uSeed * 0.37));
        float folds = 0.58 + 0.29 * sin(phase * 19.0 + uTime * 0.64) + 0.13 * sin(phase * 43.0 - uTime * 0.54);
        float height = smoothstep(0.0, 0.17, vCurtain.y) * pow(1.0 - vCurtain.y, 1.55);
        vec3 hue = mix(vec3(0.09, 0.90, 0.46), vec3(0.22, 0.29, 0.88), smoothstep(0.12, 0.91, vCurtain.y));
        float opacity = window * folds * height * smoothstep(30.0, 85.0, uProgress) * 0.86;
        gl_FragColor = vec4(hue, opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const polarLights = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 128, 12), material);
  polarLights.frustumCulled = false;
  return polarLights;
}

export function createPlanetRing(biome, seed) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(biome.ringColor) },
      uSeed: { value: seed }, uStrength: { value: 0 }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vOrbit;
      void main() {
        vOrbit = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uSeed, uStrength;
      varying vec2 vOrbit;
      ${noiseGLSL}
      void main() {
        float r = length(vOrbit);
        float broadBand = smoothstep(2.73, 2.82, r) * (1.0 - smoothstep(3.02, 3.19, r));
        float narrowBand = smoothstep(2.57, 2.62, r) * (1.0 - smoothstep(2.66, 2.72, r));
        float division = 1.0 - (1.0 - smoothstep(0.008, 0.025, abs(r - 3.02))) * 0.73;
        float striae = 0.58 + 0.18 * sin(r * 149.0 + uSeed) + 0.13 * sin(r * 253.0 - uSeed * 0.6);
        float dust = detailNoise(vec3(vOrbit * 54.0, uSeed)) * 0.10 + 0.90;
        vec3 color = mix(uColor * 0.58, uColor, smoothstep(2.58, 3.12, r));
        float opacity = striae * dust * (broadBand * division + narrowBand * 0.44) * uStrength;
        gl_FragColor = vec4(color, opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.55, 3.20, 152, 26), material);
  ring.rotation.set(1.14, 0.24, -0.22);
  return ring;
}
