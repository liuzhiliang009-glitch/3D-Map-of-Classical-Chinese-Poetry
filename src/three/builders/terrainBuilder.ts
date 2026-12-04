import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { THEME } from '../theme';
import {
  CHINA_MAINLAND_LONLAT,
  CHINA_PROVINCE_LINES_LONLAT,
  HAINAN_LONLAT,
  TAIWAN_LONLAT,
  Vec2,
  YANGTZE_RIVER_LONLAT,
  YELLOW_RIVER_LONLAT,
  fbm2D,
  lonLatToMapXZ,
  visualGroundY,
} from '../../utils/mapGeometry';
import {
  createCoastMaskTexture,
  createOceanShaderMaterial,
  createStratifiedCliffMaterial,
} from '../shaders/oceanShader';

export interface TerrainBuildResult {
  group: THREE.Group;
  oceanMaterial: THREE.ShaderMaterial;
  provinceLineMaterials: LineMaterial[];
  riverMaterial: THREE.MeshStandardMaterial;
  disposables: { dispose: () => void }[];
}

function createTerrainAlbedoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const colYoung = new THREE.Color(THEME.terrain.youngGrass);
  const colMeadow = new THREE.Color(THEME.terrain.meadowGreen);
  const colEmerald = new THREE.Color(THEME.terrain.emeraldGreen);
  const colDeep = new THREE.Color(THEME.terrain.deepGreen);
  const colPlainGold = new THREE.Color(THEME.terrain.plainGold);
  const colSand = new THREE.Color(THEME.terrain.sandEarth);
  const colShadow = new THREE.Color(THEME.terrain.shadowGreen);
  const colTibetSnow = new THREE.Color(THEME.mountains.snowWhite);
  const scratch = new THREE.Color();

  // Sample FBM continuously in world XZ space [-15..15, -12..12] so regions blend seamlessly
  for (let py = 0; py < size; py++) {
    const wz = (py / (size - 1)) * 24 - 12;
    for (let px = 0; px < size; px++) {
      const wx = (px / (size - 1)) * 30 - 15;

      const macro = fbm2D(wx * 0.22 + 11.3, wz * 0.22 + 4.7, 3);
      const mid = fbm2D(wx * 0.65 + 3.1, wz * 0.65 + 9.2, 3);
      const micro = fbm2D(wx * 2.6, wz * 2.6, 2);

      // Geographic climate blend:
      // West/North-West (wx < -3.0, wz < 1.5): warm golden plains + sandy steppe
      const nwWeight = THREE.MathUtils.smoothstep(-wx, 1.8, 8.8) * THREE.MathUtils.smoothstep(-wz, -3.5, 4.0);
      // Central/North China plain (wx in [-2.5..5.5], wz in [-3.5..1.2]): warm sunlit meadow & plain gold
      const centralPlainWeight =
        Math.exp(-Math.pow((wx - 2.2) / 4.2, 2) - Math.pow((wz + 0.8) / 3.0, 2));
      // Tibet southwest high plateau (wx < -2.2, wz in [-1.5..3.5]): alpine emerald + cool meadow
      const tibetWeight =
        Math.exp(-Math.pow((wx + 6.8) / 4.2, 2) - Math.pow((wz - 1.2) / 2.6, 2));
      // South & Southeast lush emerald forests
      const southWeight = THREE.MathUtils.smoothstep(wz, -0.5, 5.2);

      // Base vibrant meadow gradient
      scratch.copy(colMeadow).lerp(colYoung, THREE.MathUtils.clamp(macro * 1.15, 0, 1));
      scratch.lerp(colEmerald, southWeight * 0.52 + (1 - macro) * 0.22);
      scratch.lerp(colDeep, Math.max(0, 0.35 - mid) * 0.55);

      // Warm golden wheat/loess plains matching 3D game reference contrast
      const goldFactor = THREE.MathUtils.clamp(
        nwWeight * 0.78 + centralPlainWeight * 0.78 * (0.55 + mid * 0.45),
        0,
        0.92,
      );
      scratch.lerp(colPlainGold, goldFactor * 0.80);
      scratch.lerp(colSand, nwWeight * (0.38 + (1 - mid) * 0.25) * 0.58);

      // High Tibetan plateau cool tint
      if (tibetWeight > 0.08) {
        scratch.lerp(colTibetSnow, tibetWeight * 0.28 * macro);
      }

      // Micro grass blades & natural soil patches + subtle warm shadow mottling
      if (micro < 0.32) {
        scratch.lerp(colShadow, (0.32 - micro) * 0.75);
      } else if (micro > 0.72) {
        scratch.lerp(colYoung, (micro - 0.72) * 0.85);
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(scratch.r * 255);
      data[idx + 1] = Math.round(scratch.g * 255);
      data[idx + 2] = Math.round(scratch.b * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Add subtle hand-painted grass tufts & micro flower speckles across plains
  for (let i = 0; i < 950; i++) {
    const rx = ((Math.sin(i * 17.3) * 0.5 + 0.5) * size) | 0;
    const ry = ((Math.cos(i * 29.1) * 0.5 + 0.5) * size) | 0;
    ctx.fillStyle =
      i % 7 === 0
        ? 'rgba(255, 245, 198, 0.45)'
        : i % 5 === 0
          ? 'rgba(66, 138, 62, 0.28)'
          : 'rgba(184, 230, 90, 0.35)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTerrainBumpTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    const wz = (py / (size - 1)) * 24 - 12;
    for (let px = 0; px < size; px++) {
      const wx = (px / (size - 1)) * 30 - 15;
      const n = fbm2D(wx * 1.4, wz * 1.4, 3);
      const val = Math.round(n * 255);
      const idx = (py * size + px) * 4;
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function buildExtrudedLandGeo(
  lonLatRing: [number, number][],
  depth: number,
  bevelThickness: number,
  bevelSize: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  lonLatRing.forEach(([lon, lat], idx) => {
    const { x, z } = lonLatToMapXZ(lon, lat);
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 8,
  });

  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      uv.setXY(
        i,
        THREE.MathUtils.clamp((vx + 15) / 30, 0, 1),
        THREE.MathUtils.clamp(1 - (vz + 12) / 24, 0, 1),
      );
    }
    uv.needsUpdate = true;
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a ground-hugging variable-width river ribbon with cyan bank blending.
 */
function buildRiverRibbon(
  coords: [number, number][],
  baseHalfWidth: number,
  endHalfWidth: number,
): THREE.BufferGeometry {
  const pts = coords.map(([lon, lat]) => {
    const { x, z } = lonLatToMapXZ(lon, lat);
    const y = visualGroundY(lon, lat) + 0.018;
    return new THREE.Vector3(x, y, z);
  });
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 96;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bankCol = new THREE.Color(THEME.water.waterHighlight);
  const coreCol = new THREE.Color(THEME.water.riverCore);
  const temp = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const sideX = -tangent.z;
    const sideZ = tangent.x;
    const len = Math.hypot(sideX, sideZ) || 1;
    const nx = sideX / len;
    const nz = sideZ / len;

    // Gentle meander width swelling downstream
    const hw = THREE.MathUtils.lerp(baseHalfWidth, endHalfWidth, t) * (0.92 + 0.14 * Math.sin(t * 14));

    // 4 vertices across width: left bank, left core, right core, right bank
    const offsets = [-1.0, -0.58, 0.58, 1.0];
    offsets.forEach((off, k) => {
      positions.push(p.x + nx * hw * off, p.y + (k === 1 || k === 2 ? 0.008 : 0), p.z + nz * hw * off);
      uvs.push((off + 1) * 0.5, t * 8);
      temp.copy(k === 0 || k === 3 ? bankCol : coreCol);
      colors.push(temp.r, temp.g, temp.b);
    });
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 4;
    const next = (i + 1) * 4;
    for (let k = 0; k < 3; k++) {
      indices.push(row + k, next + k, row + k + 1);
      indices.push(row + k + 1, next + k, next + k + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildStylizedTerrain(
  maxAnisotropy: number,
  viewportWidth: number,
  viewportHeight: number,
): TerrainBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Ocean Shader Plane spanning full horizon
  const worldExtent = 78;
  const polysXZ: Vec2[][] = [
    CHINA_MAINLAND_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat)),
    HAINAN_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat)),
    TAIWAN_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat)),
  ];
  const coastMask = createCoastMaskTexture(polysXZ, worldExtent);
  const oceanMaterial = createOceanShaderMaterial(coastMask, worldExtent);
  const oceanGeo = new THREE.PlaneGeometry(worldExtent, worldExtent, 1, 1);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.y = 0.0;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);
  disposables.push(coastMask, oceanMaterial, oceanGeo);

  // 2. China Mainland + Islands with PBR grass albedo/bump + 4-layer stratified cliff shader
  const terrainTex = createTerrainAlbedoTexture(maxAnisotropy);
  const bumpTex = createTerrainBumpTexture();
  const landTopMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: terrainTex,
    bumpMap: bumpTex,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.02,
  });
  const cliffSideMat = createStratifiedCliffMaterial(0.0, 1.18);

  const mainlandGeo = buildExtrudedLandGeo(CHINA_MAINLAND_LONLAT, 0.98, 0.14, 0.14);
  const mainlandMesh = new THREE.Mesh(mainlandGeo, [landTopMat, cliffSideMat]);
  mainlandMesh.position.y = 0.06;
  mainlandMesh.castShadow = true;
  mainlandMesh.receiveShadow = true;
  group.add(mainlandMesh);

  // Small islands with calibrated depth (avoid tall thin pillars!)
  const hainanGeo = buildExtrudedLandGeo(HAINAN_LONLAT, 0.72, 0.10, 0.10);
  const hainanMesh = new THREE.Mesh(hainanGeo, [landTopMat, cliffSideMat]);
  hainanMesh.position.y = 0.06;
  hainanMesh.castShadow = true;
  hainanMesh.receiveShadow = true;
  group.add(hainanMesh);

  const taiwanGeo = buildExtrudedLandGeo(TAIWAN_LONLAT, 0.74, 0.10, 0.10);
  const taiwanMesh = new THREE.Mesh(taiwanGeo, [landTopMat, cliffSideMat]);
  taiwanMesh.position.y = 0.06;
  taiwanMesh.castShadow = true;
  taiwanMesh.receiveShadow = true;
  group.add(taiwanMesh);

  // 3. Elevated Tibetan Plateau 3D stepped terrace
  const tibetPoly: [number, number][] = [
    [78.8, 34.5],
    [85.0, 36.2],
    [94.5, 36.4],
    [99.8, 34.0],
    [99.5, 29.4],
    [92.0, 28.4],
    [84.5, 29.1],
    [79.5, 31.6],
  ];
  const tibetGeo = buildExtrudedLandGeo(tibetPoly, 0.40, 0.18, 0.24);
  const tibetSideMat = createStratifiedCliffMaterial(1.16, 1.78);
  const tibetMesh = new THREE.Mesh(tibetGeo, [landTopMat, tibetSideMat]);
  tibetMesh.position.y = 1.18;
  tibetMesh.castShadow = true;
  tibetMesh.receiveShadow = true;
  group.add(tibetMesh);

  disposables.push(
    terrainTex,
    bumpTex,
    landTopMat,
    cliffSideMat,
    tibetSideMat,
    mainlandGeo,
    hainanGeo,
    taiwanGeo,
    tibetGeo,
  );

  // 4. Delicate warm light-gold regional boundary lines hugging terrain (Line2)
  const provinceLineMaterials: LineMaterial[] = [];
  const lineMat = new LineMaterial({
    color: new THREE.Color(THEME.terrain.provinceBorder).getHex(),
    linewidth: 1.85,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  lineMat.resolution.set(viewportWidth, viewportHeight);
  provinceLineMaterials.push(lineMat);
  disposables.push(lineMat);

  CHINA_PROVINCE_LINES_LONLAT.forEach((chain) => {
    const curvePts = chain.map(([lon, lat]) => {
      const { x, z } = lonLatToMapXZ(lon, lat);
      const y = visualGroundY(lon, lat) + 0.014;
      return new THREE.Vector3(x, y, z);
    });
    const smoothCurve = new THREE.CatmullRomCurve3(curvePts);
    const sampled = smoothCurve.getPoints(Math.max(12, chain.length * 6));
    const flatPositions: number[] = [];
    sampled.forEach((v) => flatPositions.push(v.x, v.y, v.z));

    const lineGeo = new LineGeometry();
    lineGeo.setPositions(flatPositions);
    const line = new Line2(lineGeo, lineMat);
    line.computeLineDistances();
    line.renderOrder = 2;
    group.add(line);
    disposables.push(lineGeo);
  });

  // 5. Ground-hugging curved river ribbons (Yellow River & Yangtze River)
  const riverMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const yellowGeo = buildRiverRibbon(YELLOW_RIVER_LONLAT, 0.075, 0.145);
  const yangtzeGeo = buildRiverRibbon(YANGTZE_RIVER_LONLAT, 0.085, 0.175);
  const yellowMesh = new THREE.Mesh(yellowGeo, riverMaterial);
  const yangtzeMesh = new THREE.Mesh(yangtzeGeo, riverMaterial);
  yellowMesh.renderOrder = 1;
  yangtzeMesh.renderOrder = 1;
  group.add(yellowMesh, yangtzeMesh);
  disposables.push(riverMaterial, yellowGeo, yangtzeGeo);

  return {
    group,
    oceanMaterial,
    provinceLineMaterials,
    riverMaterial,
    disposables,
  };
}
