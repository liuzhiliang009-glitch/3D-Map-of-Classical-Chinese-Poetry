import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Poet } from '../../data/poetryData';
import { QualityProfile, THEME } from '../theme';
import {
  CHINA_MAINLAND_LONLAT,
  HAINAN_LONLAT,
  TAIWAN_LONLAT,
  Vec2,
  YANGTZE_RIVER_LONLAT,
  YELLOW_RIVER_LONLAT,
  createSeededRng,
  distanceToPolygonEdgeXZ,
  distanceToPolylineXZ,
  lonLatToMapXZ,
  pointInPolygonXZ,
  visualGroundY,
} from '../../utils/mapGeometry';

export interface VegetationBuildResult {
  group: THREE.Group;
  swayTargets: THREE.InstancedMesh[];
  disposables: { dispose: () => void }[];
}

function colorizeByHeight(
  geo: THREE.BufferGeometry,
  colBottom: THREE.Color,
  colMid: THREE.Color,
  colTop: THREE.Color,
  yMin: number,
  yMax: number,
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  const span = Math.max(yMax - yMin, 0.001);

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y - yMin) / span, 0, 1);
    // Slight upper-left directional boost
    const sun = THREE.MathUtils.clamp((-x - z) * 0.35 + 0.5, 0, 1);
    const tSun = THREE.MathUtils.clamp(t * 0.78 + sun * 0.22, 0, 1);
    if (tSun < 0.48) {
      tmp.copy(colBottom).lerp(colMid, tSun / 0.48);
    } else {
      tmp.copy(colMid).lerp(colTop, (tSun - 0.48) / 0.52);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function buildCurvedTrunk(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 10, radiusStart, 6, false);
  const pos = geo.attributes.position;
  // Taper along height roughly
  const maxY = points[points.length - 1].y || 1;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / maxY, 0, 1);
    const pt = curve.getPointAt(t);
    const s = THREE.MathUtils.lerp(1, radiusEnd / radiusStart, t);
    pos.setXYZ(
      i,
      pt.x + (pos.getX(i) - pt.x) * s,
      pos.getY(i),
      pt.z + (pos.getZ(i) - pt.z) * s,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Chinese bonsai-style Pine Tree with curved trunk, branch forks, and layered cloud pads.
 */
export function createPineTree(): {
  trunkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const mainTrunk = buildCurvedTrunk(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, 0.22, 0.03),
      new THREE.Vector3(-0.04, 0.48, -0.02),
      new THREE.Vector3(0.02, 0.72, 0.02),
    ],
    0.055,
    0.024,
  );
  const branchL = buildCurvedTrunk(
    [
      new THREE.Vector3(-0.02, 0.38, 0),
      new THREE.Vector3(-0.16, 0.48, 0.04),
      new THREE.Vector3(-0.24, 0.54, 0.06),
    ],
    0.028,
    0.015,
  );
  const branchR = buildCurvedTrunk(
    [
      new THREE.Vector3(0.01, 0.46, 0),
      new THREE.Vector3(0.15, 0.56, -0.03),
      new THREE.Vector3(0.22, 0.62, -0.04),
    ],
    0.025,
    0.014,
  );
  const trunkGeo = mergeGeometries([mainTrunk, branchL, branchR]);
  mainTrunk.dispose();
  branchL.dispose();
  branchR.dispose();

  const pads: THREE.BufferGeometry[] = [];
  const padSpecs: [number, number, number, number, number][] = [
    [0.02, 0.78, 0.02, 0.28, 0.12],
    [-0.24, 0.58, 0.06, 0.21, 0.09],
    [0.23, 0.65, -0.04, 0.20, 0.09],
    [0.06, 0.86, -0.06, 0.17, 0.08],
  ];
  padSpecs.forEach(([px, py, pz, rx, ry]) => {
    const g = new THREE.SphereGeometry(1, 10, 8);
    g.scale(rx, ry, rx * 0.92);
    g.translate(px, py, pz);
    pads.push(g);
  });

  const canopyGeo = mergeGeometries(pads);
  pads.forEach((g) => g.dispose());
  colorizeByHeight(
    canopyGeo,
    new THREE.Color(THEME.vegetation.canopyDeep),
    new THREE.Color(THEME.vegetation.canopyMain),
    new THREE.Color(THEME.vegetation.canopyBright),
    0.48,
    0.94,
  );
  return { trunkGeo, canopyGeo };
}

/**
 * Multi-branch Broadleaf Tree with irregular clustered rounded foliage puffs.
 */
export function createBroadleafTree(): {
  trunkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const mainTrunk = buildCurvedTrunk(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.03, 0.18, 0.02),
      new THREE.Vector3(0.02, 0.36, -0.02),
    ],
    0.052,
    0.025,
  );
  const branch1 = buildCurvedTrunk(
    [
      new THREE.Vector3(0, 0.24, 0),
      new THREE.Vector3(-0.12, 0.38, 0.06),
    ],
    0.024,
    0.012,
  );
  const branch2 = buildCurvedTrunk(
    [
      new THREE.Vector3(0.01, 0.26, -0.01),
      new THREE.Vector3(0.13, 0.39, -0.05),
    ],
    0.024,
    0.012,
  );
  const trunkGeo = mergeGeometries([mainTrunk, branch1, branch2]);
  mainTrunk.dispose();
  branch1.dispose();
  branch2.dispose();

  const puffs: THREE.BufferGeometry[] = [];
  const puffSpecs: [number, number, number, number][] = [
    [0, 0.56, 0, 0.24],
    [-0.16, 0.45, 0.08, 0.18],
    [0.16, 0.47, -0.07, 0.19],
    [0.05, 0.52, 0.14, 0.16],
    [-0.06, 0.65, -0.05, 0.15],
  ];
  puffSpecs.forEach(([px, py, pz, r]) => {
    const g = new THREE.DodecahedronGeometry(r, 1);
    g.scale(1.06, 0.88, 1.0);
    g.translate(px, py, pz);
    puffs.push(g);
  });
  const canopyGeo = mergeGeometries(puffs);
  puffs.forEach((g) => g.dispose());
  colorizeByHeight(
    canopyGeo,
    new THREE.Color(THEME.vegetation.canopyDeep),
    new THREE.Color(THEME.vegetation.canopyMain),
    new THREE.Color(THEME.vegetation.canopyBright),
    0.30,
    0.78,
  );
  return { trunkGeo, canopyGeo };
}

/**
 * Peach Blossom Tree with gnarled brown trunk and layered pink/light-pink/white blossom clusters.
 */
export function createPeachTree(): {
  trunkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const mainTrunk = buildCurvedTrunk(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.06, 0.16, -0.02),
      new THREE.Vector3(-0.04, 0.34, 0.03),
    ],
    0.048,
    0.02,
  );
  const branchL = buildCurvedTrunk(
    [
      new THREE.Vector3(0.02, 0.24, 0),
      new THREE.Vector3(-0.15, 0.37, 0.07),
    ],
    0.024,
    0.012,
  );
  const branchR = buildCurvedTrunk(
    [
      new THREE.Vector3(-0.01, 0.26, 0.02),
      new THREE.Vector3(0.16, 0.40, -0.06),
    ],
    0.024,
    0.012,
  );
  const trunkGeo = mergeGeometries([mainTrunk, branchL, branchR]);
  mainTrunk.dispose();
  branchL.dispose();
  branchR.dispose();

  const puffs: THREE.BufferGeometry[] = [];
  const specs: [number, number, number, number][] = [
    [0.0, 0.50, 0.0, 0.22],
    [-0.18, 0.42, 0.08, 0.17],
    [0.18, 0.44, -0.06, 0.17],
    [0.06, 0.58, -0.04, 0.14],
    [-0.08, 0.54, -0.10, 0.13],
    [0.10, 0.39, 0.12, 0.12],
  ];
  specs.forEach(([px, py, pz, r]) => {
    const g = new THREE.DodecahedronGeometry(r, 1);
    g.scale(1.12, 0.78, 1.05);
    g.translate(px, py, pz);
    puffs.push(g);
  });
  const canopyGeo = mergeGeometries(puffs);
  puffs.forEach((g) => g.dispose());
  colorizeByHeight(
    canopyGeo,
    new THREE.Color('#D95F95'),
    new THREE.Color(THEME.vegetation.peachPink),
    new THREE.Color(THEME.vegetation.peachBright),
    0.28,
    0.70,
  );
  return { trunkGeo, canopyGeo };
}

export function createBush(): THREE.BufferGeometry {
  const p1 = new THREE.DodecahedronGeometry(0.11, 1);
  p1.scale(1.15, 0.78, 1.1);
  p1.translate(0, 0.07, 0);
  const p2 = new THREE.DodecahedronGeometry(0.08, 1);
  p2.translate(-0.08, 0.055, 0.03);
  const p3 = new THREE.DodecahedronGeometry(0.075, 1);
  p3.translate(0.08, 0.05, -0.02);
  const geo = mergeGeometries([p1, p2, p3]);
  p1.dispose();
  p2.dispose();
  p3.dispose();
  colorizeByHeight(
    geo,
    new THREE.Color(THEME.vegetation.canopyDeep),
    new THREE.Color(THEME.vegetation.canopyMain),
    new THREE.Color(THEME.vegetation.canopyBright),
    0.0,
    0.16,
  );
  return geo;
}

function buildGrassTuftGeo(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  const angles = [0, 1.2, 2.5, 3.8, 5.1];
  angles.forEach((ang, idx) => {
    const h = 0.10 + (idx % 3) * 0.03;
    const g = new THREE.ConeGeometry(0.024, h, 3);
    g.translate(0, h * 0.5, 0);
    g.rotateZ((idx % 2 === 0 ? 1 : -1) * 0.24);
    g.rotateY(ang);
    g.translate(Math.cos(ang) * 0.03, 0, Math.sin(ang) * 0.03);
    blades.push(g);
  });
  const geo = mergeGeometries(blades);
  blades.forEach((b) => b.dispose());
  colorizeByHeight(
    geo,
    new THREE.Color(THEME.terrain.emeraldGreen),
    new THREE.Color(THEME.terrain.meadowGreen),
    new THREE.Color(THEME.terrain.youngGrass),
    0,
    0.15,
  );
  return geo;
}

function buildFlowerClusterGeo(): THREE.BufferGeometry {
  const petals: THREE.BufferGeometry[] = [];
  const offsets: [number, number, number][] = [
    [0, 0.06, 0],
    [-0.045, 0.045, 0.03],
    [0.045, 0.05, -0.025],
    [0.015, 0.04, 0.05],
  ];
  offsets.forEach(([ox, oy, oz]) => {
    const g = new THREE.OctahedronGeometry(0.028, 0);
    g.scale(1.2, 0.55, 1.2);
    g.translate(ox, oy, oz);
    petals.push(g);
  });
  const geo = mergeGeometries(petals);
  petals.forEach((p) => p.dispose());
  return geo;
}

function buildRockGeo(): THREE.BufferGeometry {
  const r1 = new THREE.DodecahedronGeometry(0.18, 0);
  const pos = r1.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const jitter = 0.85 + 0.26 * Math.abs(Math.sin(x * 13.7 + z * 9.1));
    pos.setXYZ(i, x * jitter * 1.2, Math.max(0, y * 0.78 + 0.08), z * jitter);
  }
  r1.computeVertexNormals();
  return r1;
}

export function buildVegetationAndProps(
  poets: Poet[],
  profile: QualityProfile,
): VegetationBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const swayTargets: THREE.InstancedMesh[] = [];

  const mainlandXZ = CHINA_MAINLAND_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));
  const hainanXZ = HAINAN_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));
  const taiwanXZ = TAIWAN_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));
  const yellowXZ = YELLOW_RIVER_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));
  const yangtzeXZ = YANGTZE_RIVER_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));

  const exclusionPoints: Vec2[] = poets.map((p) =>
    lonLatToMapXZ(p.birthCoords[0], p.birthCoords[1]),
  );

  const isInsideAnyLand = (x: number, z: number): boolean => {
    if (pointInPolygonXZ(x, z, mainlandXZ) && distanceToPolygonEdgeXZ(x, z, mainlandXZ) > 0.35) {
      return true;
    }
    if (pointInPolygonXZ(x, z, hainanXZ) && distanceToPolygonEdgeXZ(x, z, hainanXZ) > 0.18) {
      return true;
    }
    if (pointInPolygonXZ(x, z, taiwanXZ) && distanceToPolygonEdgeXZ(x, z, taiwanXZ) > 0.16) {
      return true;
    }
    return false;
  };

  const isClearOfRiversAndCities = (x: number, z: number, minCityDist = 0.72): boolean => {
    if (distanceToPolylineXZ(x, z, yellowXZ) < 0.40) return false;
    if (distanceToPolylineXZ(x, z, yangtzeXZ) < 0.44) return false;
    const clampedDist = Math.min(minCityDist, 0.78);
    for (const ep of exclusionPoints) {
      if (Math.hypot(x - ep.x, z - ep.z) < clampedDist) return false;
    }
    return true;
  };

  // Approximate lon/lat back from map XZ for ground height lookup
  const groundAtXZ = (x: number, z: number): number => {
    const lon = 104.25 + x / 0.36;
    const lat = 35.8 - z / 0.44;
    return visualGroundY(lon, lat);
  };

  const rng = createSeededRng(2026051);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Sample valid spots deterministically
  const sampleLandSpots = (
    targetCount: number,
    minCityDist: number,
    filter?: (x: number, z: number) => boolean,
  ): { x: number; y: number; z: number; scale: number; rot: number }[] => {
    const spots: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    let attempts = 0;
    while (spots.length < targetCount && attempts < targetCount * 28) {
      attempts++;
      const x = (rng() - 0.5) * 24;
      const z = (rng() - 0.5) * 19;
      if (!isInsideAnyLand(x, z)) continue;
      if (!isClearOfRiversAndCities(x, z, minCityDist)) continue;
      if (filter && !filter(x, z)) continue;
      spots.push({
        x,
        y: groundAtXZ(x, z) - 0.015,
        z,
        scale: 0.78 + rng() * 0.36,
        rot: rng() * Math.PI * 2,
      });
    }
    return spots;
  };

  const trunkMat = new THREE.MeshStandardMaterial({
    color: THEME.vegetation.trunkBrown,
    roughness: 0.88,
    metalness: 0.02,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.02,
  });
  disposables.push(trunkMat, canopyMat);

  // 1. Pine Trees (northern, mountain slopes, classic Jiangnan)
  const pine = createPineTree();
  const pineCount = Math.round(28 * profile.treeDensity);
  const pineSpots = sampleLandSpots(pineCount, 1.35, (x, z) => z < 2.8 && x > -5.5);
  if (pineSpots.length > 0) {
    const pineTrunks = new THREE.InstancedMesh(pine.trunkGeo, trunkMat, pineSpots.length);
    const pineCrowns = new THREE.InstancedMesh(pine.canopyGeo, canopyMat, pineSpots.length);
    pineCrowns.castShadow = profile.enableShadows;
    pineCrowns.receiveShadow = true;
    pineSpots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.setScalar(s.scale * 1.15);
      dummy.updateMatrix();
      pineTrunks.setMatrixAt(i, dummy.matrix);
      pineCrowns.setMatrixAt(i, dummy.matrix);
    });
    pineTrunks.instanceMatrix.needsUpdate = true;
    pineCrowns.instanceMatrix.needsUpdate = true;
    pineTrunks.computeBoundingSphere();
    pineCrowns.computeBoundingSphere();
    group.add(pineTrunks, pineCrowns);
    swayTargets.push(pineCrowns);
  }
  disposables.push(pine.trunkGeo, pine.canopyGeo);

  // 2. Broadleaf Trees (eastern & southern lush areas)
  const broadleaf = createBroadleafTree();
  const broadCount = Math.round(34 * profile.treeDensity);
  const broadSpots = sampleLandSpots(broadCount, 1.3, (x) => x > -3.5);
  if (broadSpots.length > 0) {
    const broadTrunks = new THREE.InstancedMesh(broadleaf.trunkGeo, trunkMat, broadSpots.length);
    const broadCrowns = new THREE.InstancedMesh(broadleaf.canopyGeo, canopyMat, broadSpots.length);
    broadCrowns.castShadow = profile.enableShadows;
    broadCrowns.receiveShadow = true;
    broadSpots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.setScalar(s.scale * 1.18);
      dummy.updateMatrix();
      broadTrunks.setMatrixAt(i, dummy.matrix);
      broadCrowns.setMatrixAt(i, dummy.matrix);
    });
    broadTrunks.instanceMatrix.needsUpdate = true;
    broadCrowns.instanceMatrix.needsUpdate = true;
    broadTrunks.computeBoundingSphere();
    broadCrowns.computeBoundingSphere();
    group.add(broadTrunks, broadCrowns);
    swayTargets.push(broadCrowns);
  }
  disposables.push(broadleaf.trunkGeo, broadleaf.canopyGeo);

  // 3. Peach Blossom Trees (vibrant poetic pink groves in Jiangnan, Bashu, Shandong, Northeast)
  const peach = createPeachTree();
  const peachCount = Math.round(18 * profile.treeDensity);
  const peachSpots = sampleLandSpots(peachCount, 1.25, (x, z) => x > -4.8 && z > -2.5);
  if (peachSpots.length > 0) {
    const peachTrunks = new THREE.InstancedMesh(peach.trunkGeo, trunkMat, peachSpots.length);
    const peachCrowns = new THREE.InstancedMesh(peach.canopyGeo, canopyMat, peachSpots.length);
    peachCrowns.castShadow = profile.enableShadows;
    peachCrowns.receiveShadow = true;
    peachSpots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.setScalar(s.scale * 1.22);
      dummy.updateMatrix();
      peachTrunks.setMatrixAt(i, dummy.matrix);
      peachCrowns.setMatrixAt(i, dummy.matrix);
    });
    peachTrunks.instanceMatrix.needsUpdate = true;
    peachCrowns.instanceMatrix.needsUpdate = true;
    peachTrunks.computeBoundingSphere();
    peachCrowns.computeBoundingSphere();
    group.add(peachTrunks, peachCrowns);
    swayTargets.push(peachCrowns);
  }
  disposables.push(peach.trunkGeo, peach.canopyGeo);

  // 4. Ground Bushes
  const bushGeo = createBush();
  const bushSpots = sampleLandSpots(Math.round(28 * profile.treeDensity), 1.05);
  if (bushSpots.length > 0) {
    const bushes = new THREE.InstancedMesh(bushGeo, canopyMat, bushSpots.length);
    bushSpots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
    });
    bushes.instanceMatrix.needsUpdate = true;
    bushes.computeBoundingSphere();
    group.add(bushes);
  }
  disposables.push(bushGeo);

  // 5. Grass Tufts (InstancedMesh)
  if (profile.grassCount > 0) {
    const grassGeo = buildGrassTuftGeo();
    const grassSpots = sampleLandSpots(profile.grassCount, 0.85, (x) => x > -7.5);
    if (grassSpots.length > 0) {
      const grassMesh = new THREE.InstancedMesh(grassGeo, canopyMat, grassSpots.length);
      grassSpots.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rot, 0);
        dummy.scale.setScalar(0.85 + (i % 4) * 0.14);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
      });
      grassMesh.instanceMatrix.needsUpdate = true;
      grassMesh.computeBoundingSphere();
      group.add(grassMesh);
    }
    disposables.push(grassGeo);
  }

  // 6. Wildflower Clusters (white, yellow, pink, blue-purple)
  if (profile.flowerCount > 0) {
    const flowerGeo = buildFlowerClusterGeo();
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
    });
    const flowerSpots = sampleLandSpots(profile.flowerCount, 0.9, (x) => x > -5.5);
    if (flowerSpots.length > 0) {
      const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
      const palette = ['#FFFDF7', '#FFE56B', '#FF9AC6', '#A799FF'];
      flowerSpots.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rot, 0);
        dummy.scale.setScalar(0.9 + (i % 3) * 0.18);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(i, dummy.matrix);
        color.set(palette[i % palette.length]);
        flowerMesh.setColorAt(i, color);
      });
      flowerMesh.instanceMatrix.needsUpdate = true;
      if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
      flowerMesh.computeBoundingSphere();
      group.add(flowerMesh);
    }
    disposables.push(flowerGeo, flowerMat);
  }

  // 7. Sculpted Slate-Blue / Purple Rocks
  if (profile.rockCount > 0) {
    const rockGeo = buildRockGeo();
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.04,
    });
    const rockSpots = sampleLandSpots(profile.rockCount, 1.05);
    if (rockSpots.length > 0) {
      const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
      rockMesh.castShadow = profile.enableShadows;
      rockMesh.receiveShadow = true;
      const rockCols = ['#6E7A9C', '#8279BD', '#5B7D82', '#7E88A6'];
      rockSpots.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, s.rot, 0);
        dummy.scale.setScalar(s.scale * (0.65 + (i % 3) * 0.25));
        dummy.updateMatrix();
        rockMesh.setMatrixAt(i, dummy.matrix);
        color.set(rockCols[i % rockCols.length]);
        rockMesh.setColorAt(i, color);
      });
      rockMesh.instanceMatrix.needsUpdate = true;
      if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
      rockMesh.computeBoundingSphere();
      group.add(rockMesh);
    }
    disposables.push(rockGeo, rockMat);
  }

  return { group, swayTargets, disposables };
}
