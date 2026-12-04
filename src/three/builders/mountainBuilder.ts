import * as THREE from 'three';
import { THEME } from '../theme';
import { fbm2D, lonLatToMapXZ, visualGroundY } from '../../utils/mapGeometry';

export interface MountainOptions {
  radius: number;
  height: number;
  seed: number;
  isSnow?: boolean;
  radialSegments?: number;
  heightRings?: number;
}

function buildSculptedPeakGeometry(opts: MountainOptions): THREE.BufferGeometry {
  const {
    radius,
    height,
    seed,
    isSnow = false,
    radialSegments = 22,
    heightRings = 10,
  } = opts;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const colLightGreen = new THREE.Color(THEME.mountains.peakLightGreen);
  const colBodyMain = new THREE.Color(THEME.mountains.bodyMain);
  const colBodyDark = new THREE.Color(THEME.mountains.bodyDark);
  const colShadowBlue = new THREE.Color(THEME.mountains.shadowBlue);
  const colRockPurple = new THREE.Color(THEME.mountains.rockPurple);
  const colSnowWhite = new THREE.Color(THEME.mountains.snowWhite);
  const colSnowShadow = new THREE.Color(THEME.mountains.snowShadow);
  const c = new THREE.Color();

  const ridgeCount = 4 + (seed % 3);
  const ridgePhase = seed * 1.37;

  // Build radial rings from base (rIdx=0) to near-peak (rIdx=heightRings-1)
  for (let rIdx = 0; rIdx <= heightRings; rIdx++) {
    const v = rIdx / heightRings; // 0 = base, 1 = summit
    const taper = Math.pow(1 - v, 0.82);

    for (let aIdx = 0; aIdx < radialSegments; aIdx++) {
      const theta = (aIdx / radialSegments) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Multi-directional angular ridges + organic noise
      const ridge =
        Math.pow(Math.abs(Math.cos(theta * ridgeCount * 0.5 + ridgePhase)), 1.6) * 0.28;
      const noiseVal = fbm2D(cosT * 1.8 + seed * 3.1, sinT * 1.8 + v * 2.2, 3);
      const radialScale = taper * (0.76 + ridge + noiseVal * 0.34);

      const x = cosT * radius * radialScale;
      const z = sinT * radius * radialScale;
      const y =
        v === 1
          ? height
          : v * height * (0.94 + noiseVal * 0.12) + (v > 0.05 ? ridge * height * 0.08 : 0);

      positions.push(x, y, z);

      // Sun-direction shading (upper-left key light) + irregular height & snowline color
      const sunFacing = (-cosT * 0.65 - sinT * 0.55) * 0.5 + 0.5;
      if (isSnow) {
        const snowLine = 0.48 + (noiseVal - 0.5) * 0.18 + ridge * 0.12;
        if (v >= snowLine) {
          c.copy(colSnowShadow).lerp(colSnowWhite, THREE.MathUtils.clamp(sunFacing * 0.85 + 0.25, 0, 1));
        } else {
          c.copy(colRockPurple).lerp(colShadowBlue, v * 0.65);
          c.lerp(colBodyMain, THREE.MathUtils.clamp(sunFacing * 0.65 * (1 - v), 0, 1));
        }
      } else {
        c.copy(colBodyDark).lerp(colBodyMain, THREE.MathUtils.clamp(v * 0.65 + sunFacing * 0.45, 0, 1));
        c.lerp(colLightGreen, THREE.MathUtils.clamp((1 - v) * sunFacing * 0.72, 0, 1));
        if (sunFacing < 0.42) {
          c.lerp(colShadowBlue, (0.42 - sunFacing) * 0.85);
        }
        if (v < 0.28) {
          c.lerp(colRockPurple, (0.28 - v) * 0.65);
        }
      }
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let rIdx = 0; rIdx < heightRings; rIdx++) {
    for (let aIdx = 0; aIdx < radialSegments; aIdx++) {
      const nextA = (aIdx + 1) % radialSegments;
      const curr = rIdx * radialSegments + aIdx;
      const currNext = rIdx * radialSegments + nextA;
      const up = (rIdx + 1) * radialSegments + aIdx;
      const upNext = (rIdx + 1) * radialSegments + nextA;

      indices.push(curr, currNext, up);
      indices.push(currNext, upNext, up);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createMountain(
  opts: Omit<MountainOptions, 'isSnow'>,
  material: THREE.Material,
): THREE.Mesh {
  const geo = buildSculptedPeakGeometry({ ...opts, isSnow: false });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createSnowMountain(
  opts: Omit<MountainOptions, 'isSnow'>,
  material: THREE.Material,
): THREE.Mesh {
  const geo = buildSculptedPeakGeometry({ ...opts, isSnow: true });
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createHill(
  radius: number,
  height: number,
  seed: number,
  material: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(THEME.terrain.youngGrass);
  const cMid = new THREE.Color(THEME.mountains.peakLightGreen);
  const cShadow = new THREE.Color(THEME.mountains.bodyMain);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = fbm2D(vx * 1.2 + seed, vz * 1.2 + seed * 0.7, 2);
    pos.setXYZ(i, vx * (0.9 + n * 0.2), (vy / radius) * height * (0.85 + n * 0.28), vz * (0.9 + n * 0.2));
    const hNorm = THREE.MathUtils.clamp(vy / radius, 0, 1);
    tmp.copy(cShadow).lerp(cMid, hNorm * 0.75).lerp(cTop, Math.max(0, hNorm - 0.35));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

export interface MountainClusterConfig {
  lon: number;
  lat: number;
  isSnow?: boolean;
  scale?: number;
  seed: number;
}

export function createMountainCluster(
  cfg: MountainClusterConfig,
  material: THREE.Material,
): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const scale = cfg.scale ?? 1.0;

  const { x, z } = lonLatToMapXZ(cfg.lon, cfg.lat);
  const y = visualGroundY(cfg.lon, cfg.lat);
  group.position.set(x, y - 0.03, z);

  // Primary peak
  const mainPeak = cfg.isSnow
    ? createSnowMountain({ radius: 1.08 * scale, height: 1.95 * scale, seed: cfg.seed }, material)
    : createMountain({ radius: 0.92 * scale, height: 1.38 * scale, seed: cfg.seed }, material);
  group.add(mainPeak);
  disposables.push(mainPeak.geometry);

  // Secondary shoulder peak
  const secPeak = cfg.isSnow
    ? createSnowMountain({ radius: 0.72 * scale, height: 1.35 * scale, seed: cfg.seed + 11 }, material)
    : createMountain({ radius: 0.65 * scale, height: 0.95 * scale, seed: cfg.seed + 11 }, material);
  secPeak.position.set(0.68 * scale, 0, 0.36 * scale);
  group.add(secPeak);
  disposables.push(secPeak.geometry);

  // Rolling foothill
  const hill = createHill(0.58 * scale, 0.46 * scale, cfg.seed + 23, material);
  hill.position.set(-0.66 * scale, 0, 0.42 * scale);
  group.add(hill);
  disposables.push(hill.geometry);

  return { group, disposables };
}

export function buildAllMountainRanges(enableShadows: boolean): {
  group: THREE.Group;
  disposables: { dispose: () => void }[];
} {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.03,
    flatShading: false,
  });
  disposables.push(mountainMat);

  // Geographically grounded mountain clusters across China
  const clusters: MountainClusterConfig[] = [
    // Himalayas & Tibetan Plateau snow peaks
    { lon: 84.8, lat: 29.5, isSnow: true, scale: 1.25, seed: 101 },
    { lon: 89.2, lat: 30.8, isSnow: true, scale: 1.15, seed: 102 },
    { lon: 93.8, lat: 30.2, isSnow: true, scale: 1.05, seed: 103 },
    // Kunlun & Tianshan snow ranges
    { lon: 82.0, lat: 35.8, isSnow: true, scale: 1.05, seed: 104 },
    { lon: 84.5, lat: 43.2, isSnow: true, scale: 1.12, seed: 105 },
    { lon: 90.2, lat: 43.6, isSnow: false, scale: 0.92, seed: 106 },
    // Hengduan / Sichuan West
    { lon: 100.8, lat: 30.6, isSnow: true, scale: 0.88, seed: 107 },
    // Qinling Mountains
    { lon: 107.6, lat: 33.8, isSnow: false, scale: 0.82, seed: 108 },
    // Taihang Mountains
    { lon: 113.5, lat: 37.6, isSnow: false, scale: 0.78, seed: 109 },
    // Mount Tai (Taishan)
    { lon: 117.1, lat: 36.1, isSnow: false, scale: 0.72, seed: 110 },
    // Southern Hills (Huangshan / Lushan / Wuyi)
    { lon: 116.1, lat: 29.5, isSnow: false, scale: 0.72, seed: 111 },
    { lon: 118.2, lat: 29.8, isSnow: false, scale: 0.70, seed: 112 },
    { lon: 117.6, lat: 26.8, isSnow: false, scale: 0.74, seed: 113 },
    // Changbai Northeast & Taiwan Central Range
    { lon: 127.6, lat: 42.2, isSnow: false, scale: 0.88, seed: 114 },
    { lon: 121.0, lat: 23.7, isSnow: false, scale: 0.62, seed: 115 },
    // Yungui Plateau hills
    { lon: 103.8, lat: 25.4, isSnow: false, scale: 0.76, seed: 116 },
  ];

  clusters.forEach((cfg) => {
    const res = createMountainCluster(cfg, mountainMat);
    res.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = enableShadows;
        obj.receiveShadow = true;
      }
    });
    group.add(res.group);
    disposables.push(...res.disposables);
  });

  return { group, disposables };
}
