import * as THREE from 'three';
import { THEME } from '../theme';
import { Vec2, distanceToPolygonEdgeXZ, pointInPolygonXZ } from '../../utils/mapGeometry';

/**
 * Generates an offline 256x256 distance-to-coast mask texture for shallow-water
 * turquoise transition and subtle shoreline contact shadow without per-frame polygon tests.
 */
export function createCoastMaskTexture(
  polygonsXZ: Vec2[][],
  worldExtent = 68,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const half = worldExtent * 0.5;
  for (let py = 0; py < size; py++) {
    const wz = (py / (size - 1)) * worldExtent - half;
    for (let px = 0; px < size; px++) {
      const wx = (px / (size - 1)) * worldExtent - half;
      let inside = false;
      let minDist = Infinity;
      for (const poly of polygonsXZ) {
        if (pointInPolygonXZ(wx, wz, poly)) {
          inside = true;
        }
        const d = distanceToPolygonEdgeXZ(wx, wz, poly);
        if (d < minDist) minDist = d;
      }

      // Shallow water falloff within 2.5 world units of coast
      const shallow = inside ? 1.0 : Math.max(0, 1 - minDist / 2.5);
      const foam = inside ? 0.5 : Math.max(0, 1 - minDist / 0.72);
      const idx = (py * size + px) * 4;
      data[idx] = Math.round(Math.pow(shallow, 1.35) * 255);
      data[idx + 1] = Math.round(Math.pow(foam, 1.5) * 255);
      data[idx + 2] = inside ? 255 : 0;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createOceanShaderMaterial(
  coastMaskTex: THREE.Texture,
  worldExtent = 68,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoastMask: { value: coastMaskTex },
      uWorldExtent: { value: worldExtent },
      uDeepSea: { value: new THREE.Color(THEME.water.deepSea) },
      uOceanMain: { value: new THREE.Color(THEME.water.oceanMain) },
      uShallowSea: { value: new THREE.Color(THEME.water.shallowSea) },
      uHighlight: { value: new THREE.Color(THEME.water.waterHighlight) },
      uSunDir: { value: new THREE.Vector3(-0.55, 0.72, -0.42).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vMaskUv;
      uniform float uWorldExtent;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vMaskUv = vec2(
          (wp.x + uWorldExtent * 0.5) / uWorldExtent,
          (wp.z + uWorldExtent * 0.5) / uWorldExtent
        );
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      varying vec2 vMaskUv;

      uniform float uTime;
      uniform sampler2D uCoastMask;
      uniform vec3 uDeepSea;
      uniform vec3 uOceanMain;
      uniform vec3 uShallowSea;
      uniform vec3 uHighlight;
      uniform vec3 uSunDir;

      // Lightweight smooth 2D hash noise for organic non-repeating water waves
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 mask = texture2D(uCoastMask, clamp(vMaskUv, 0.0, 1.0)).rgb;
        float shallow = mask.r;
        float foamEdge = mask.g;

        // Multi-directional low-amplitude waves
        vec2 p1 = vWorldPos.xz * 0.34 + vec2(uTime * 0.14, uTime * 0.09);
        vec2 p2 = vWorldPos.xz * 0.62 + vec2(-uTime * 0.11, uTime * 0.16);
        float w1 = sin(p1.x * 2.1 + p1.y * 1.4 + noise(p1) * 2.5);
        float w2 = cos(p2.x * 1.6 - p2.y * 2.2 + noise(p2) * 2.1);
        float wave = (w1 * 0.55 + w2 * 0.45) * 0.5 + 0.5;

        // Depth radial gradient from central China toward open sea
        float radial = clamp(length(vWorldPos.xz) / 28.0, 0.0, 1.0);
        vec3 baseWater = mix(uOceanMain, uDeepSea, radial * 0.72);
        baseWater = mix(baseWater, uShallowSea, shallow * 0.82);

        // Subtle dappled wave shading
        baseWater = mix(baseWater, baseWater * 1.09, smoothstep(0.45, 0.88, wave) * 0.45);

        // Soft shoreline turquoise-white foam ring & subtle island contact shadow
        float rippleRing = sin(shallow * 20.0 - uTime * 1.4) * 0.5 + 0.5;
        float coastGlow = smoothstep(0.28, 0.92, foamEdge) * (0.65 + 0.35 * rippleRing);
        baseWater = mix(baseWater, uHighlight, coastGlow * 0.55);
        baseWater *= 1.0 - smoothstep(0.65, 1.0, foamEdge) * 0.14;

        // Gentle restrained sun glints on wave crests
        float glintNoise = noise(vWorldPos.xz * 1.1 + vec2(uTime * 0.22, -uTime * 0.15));
        float sunZone = smoothstep(26.0, 4.0, length(vWorldPos.xz - vec2(-8.0, -7.0)));
        float glint = smoothstep(0.79, 0.94, wave * 0.55 + glintNoise * 0.45) * sunZone;
        baseWater = mix(baseWater, uHighlight, glint * 0.38);

        gl_FragColor = vec4(baseWater, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Extends MeshStandardMaterial via onBeforeCompile to render the 4-layer
 * geological cliff strata on China's extruded sidewalls:
 *   Top Grass (#83CF42) -> Mid Teal Rock (#39A984) -> Deep Green (#287E77) -> Base Blue-Purple (#7778B9)
 * with subtle vertical rock striations, upper rim highlight, and waterline contact shadow.
 */
export function createStratifiedCliffMaterial(
  minY = 0.0,
  maxY = 0.92,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMinY = { value: minY };
    shader.uniforms.uMaxY = { value: maxY };
    shader.uniforms.uColTop = { value: new THREE.Color(THEME.cliffs.topGrass) };
    shader.uniforms.uColMid = { value: new THREE.Color(THEME.cliffs.midTealRock) };
    shader.uniforms.uColLow = { value: new THREE.Color(THEME.cliffs.lowerDeepGreen) };
    shader.uniforms.uColBase = { value: new THREE.Color(THEME.cliffs.bottomBluePurple) };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vCliffWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vCliffWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vCliffWorldPos;
         uniform float uMinY;
         uniform float uMaxY;
         uniform vec3 uColTop;
         uniform vec3 uColMid;
         uniform vec3 uColLow;
         uniform vec3 uColBase;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float hNorm = clamp((vCliffWorldPos.y - uMinY) / max(uMaxY - uMinY, 0.01), 0.0, 1.0);
         float striation = sin(vCliffWorldPos.x * 7.5 + vCliffWorldPos.z * 7.5) * 0.055
                         + sin(vCliffWorldPos.x * 19.0 - vCliffWorldPos.z * 15.0) * 0.03;
         float hPerturbed = clamp(hNorm + striation * 0.45, 0.0, 1.0);

         vec3 strataCol = uColBase;
         strataCol = mix(strataCol, uColLow, smoothstep(0.14, 0.36, hPerturbed));
         strataCol = mix(strataCol, uColMid, smoothstep(0.38, 0.68, hPerturbed));
         strataCol = mix(strataCol, uColTop, smoothstep(0.72, 0.90, hPerturbed));

         // Vertical rocky groove shading
         strataCol *= 0.92 + striation * 1.1;

         // Crisp upper grass lip highlight & bottom waterline shadow
         strataCol += vec3(0.06, 0.09, 0.02) * smoothstep(0.88, 1.0, hNorm);
         strataCol *= 0.72 + 0.28 * smoothstep(0.0, 0.22, hNorm);

         diffuseColor.rgb *= strataCol;`,
      );
  };

  mat.customProgramCacheKey = () => `stratified-cliff-${minY}-${maxY}`;
  return mat;
}
