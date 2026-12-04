import * as THREE from 'three';
import { Poet } from '../../data/poetryData';
import { THEME } from '../theme';
import { lonLatToMapXZ, visualGroundY } from '../../utils/mapGeometry';
import { createPeachTree, createPineTree } from './vegetationBuilder';

export type CityArchetype =
  | 'mountain_river'
  | 'classic_capital'
  | 'zen_pavilion'
  | 'literati_garden'
  | 'peach_garden'
  | 'fortress_city';

export interface SharedCityKit {
  wallMat: THREE.MeshStandardMaterial;
  wallShadowMat: THREE.MeshStandardMaterial;
  redMat: THREE.MeshStandardMaterial;
  tileMat: THREE.MeshStandardMaterial;
  selectedTileMat: THREE.MeshStandardMaterial;
  darkTileMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  courtyardMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  rockMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  shadowGeo: THREE.BufferGeometry;
  plazaGeo: THREE.BufferGeometry;
  roadGeo: THREE.BufferGeometry;
  ringGeo: THREE.BufferGeometry;
  hitGeo: THREE.BufferGeometry;
  hitMat: THREE.MeshBasicMaterial;
  poleGeo: THREE.BufferGeometry;
  flagGeo: THREE.BufferGeometry;
  pineTree: { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry };
  peachTree: { trunkGeo: THREE.BufferGeometry; canopyGeo: THREE.BufferGeometry };
  rockGeo: THREE.BufferGeometry;
  bannerMatCache: Map<string, THREE.MeshStandardMaterial>;
  disposables: { dispose: () => void }[];
}

export interface CityConfig {
  poet: Poet;
  archetype: CityArchetype;
  enableShadows: boolean;
  kit: SharedCityKit;
}

export interface AncientCityInstance {
  poet: Poet;
  poetGroup: THREE.Group;
  cityModel: THREE.Group;
  labelAnchorWorld: THREE.Vector3;
  selectionRing: THREE.Mesh;
  roofMeshes: THREE.Mesh[];
  bannerMeshes: THREE.Mesh[];
  hitProxy: THREE.Mesh;
  disposables: { dispose: () => void }[];
}

const ARCHETYPES: CityArchetype[] = [
  'mountain_river',
  'classic_capital',
  'zen_pavilion',
  'literati_garden',
  'peach_garden',
  'fortress_city',
];

export function getArchetypeForPoet(poetId: string): CityArchetype {
  switch (poetId) {
    case 'libai':
      return 'mountain_river';
    case 'dufu':
      return 'classic_capital';
    case 'wangwei':
    case 'taoyuanming':
      return 'zen_pavilion';
    case 'sushi':
    case 'baijuyi':
      return 'literati_garden';
    case 'liqingzhao':
    case 'tangyin':
      return 'peach_garden';
    case 'luyou':
    case 'xinqiji':
    case 'yuefei':
    case 'caocao':
      return 'fortress_city';
    default: {
      let hash = 0;
      for (let i = 0; i < poetId.length; i++) {
        hash = (hash * 31 + poetId.charCodeAt(i)) >>> 0;
      }
      return ARCHETYPES[hash % ARCHETYPES.length];
    }
  }
}

export function createSharedCityKit(shadowTexture: THREE.Texture): SharedCityKit {
  const wallMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.creamWall,
    roughness: 0.82,
    metalness: 0.02,
  });
  const wallShadowMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.wallShadow,
    roughness: 0.85,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.redPillar,
    roughness: 0.48,
    metalness: 0.05,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.glazedBlueTile,
    roughness: 0.32,
    metalness: 0.18,
  });
  const selectedTileMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.glazedBlueTile,
    emissive: new THREE.Color(0x1e3f78),
    emissiveIntensity: 0.48,
    roughness: 0.28,
    metalness: 0.22,
  });
  const darkTileMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.deepBlueTile,
    roughness: 0.36,
    metalness: 0.15,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: THEME.architecture.goldenEaves,
    roughness: 0.26,
    metalness: 0.72,
  });
  const courtyardMat = new THREE.MeshStandardMaterial({
    color: 0xd9cbb1,
    roughness: 0.88,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: THEME.vegetation.trunkBrown,
    roughness: 0.85,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.75,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: THEME.mountains.rockPurple,
    roughness: 0.85,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });

  const shadowGeo = new THREE.CircleGeometry(1.02, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const plazaGeo = new THREE.BoxGeometry(1.42, 0.06, 1.18);
  const roadGeo = new THREE.BoxGeometry(0.24, 0.025, 0.42);
  const ringGeo = new THREE.RingGeometry(0.68, 0.82, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const hitGeo = new THREE.CylinderGeometry(0.76, 0.76, 1.25, 10);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const poleGeo = new THREE.CylinderGeometry(0.012, 0.015, 0.44, 6);
  const flagGeo = new THREE.PlaneGeometry(0.18, 0.12, 2, 1);
  flagGeo.translate(0.09, 0, 0);

  const pineTree = createPineTree();
  const peachTree = createPeachTree();
  const rockGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const bannerMatCache = new Map<string, THREE.MeshStandardMaterial>();

  const disposables: { dispose: () => void }[] = [
    wallMat,
    wallShadowMat,
    redMat,
    tileMat,
    selectedTileMat,
    darkTileMat,
    goldMat,
    courtyardMat,
    trunkMat,
    canopyMat,
    rockMat,
    shadowMat,
    shadowGeo,
    plazaGeo,
    roadGeo,
    ringGeo,
    hitGeo,
    hitMat,
    poleGeo,
    flagGeo,
    pineTree.trunkGeo,
    pineTree.canopyGeo,
    peachTree.trunkGeo,
    peachTree.canopyGeo,
    rockGeo,
  ];

  return {
    wallMat,
    wallShadowMat,
    redMat,
    tileMat,
    selectedTileMat,
    darkTileMat,
    goldMat,
    courtyardMat,
    trunkMat,
    canopyMat,
    rockMat,
    shadowMat,
    shadowGeo,
    plazaGeo,
    roadGeo,
    ringGeo,
    hitGeo,
    hitMat,
    poleGeo,
    flagGeo,
    pineTree,
    peachTree,
    rockGeo,
    bannerMatCache,
    disposables,
  };
}

/**
 * Builds an authentic curved upturned Chinese glazed tile roof (飞檐)
 * with ridge beam, upturned corner sweep, and delicate tile rib relief.
 */
export function createChineseRoof(
  width: number,
  depth: number,
  height: number,
  tileMat: THREE.Material,
  goldMat: THREE.Material,
  darkTileMat: THREE.Material,
): { group: THREE.Group; roofMesh: THREE.Mesh; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const segU = 8;
  const segV = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const halfW = THREE.MathUtils.lerp(width * 0.28, width * 0.54, v);
    const halfD = THREE.MathUtils.lerp(0.02, depth * 0.54, v);
    const sag = Math.pow(v, 1.45) * height;
    const eaveLift = v > 0.72 ? Math.pow((v - 0.72) / 0.28, 2) * height * 0.26 : 0;
    const baseY = height - sag + eaveLift;

    const ringCount = segU * 4;
    for (let iu = 0; iu < ringCount; iu++) {
      const side = Math.floor(iu / segU);
      const t = (iu % segU) / segU;
      let rx = 0;
      let rz = 0;
      if (side === 0) {
        rx = THREE.MathUtils.lerp(-halfW, halfW, t);
        rz = halfD;
      } else if (side === 1) {
        rx = halfW;
        rz = THREE.MathUtils.lerp(halfD, -halfD, t);
      } else if (side === 2) {
        rx = THREE.MathUtils.lerp(halfW, -halfW, t);
        rz = -halfD;
      } else {
        rx = -halfW;
        rz = THREE.MathUtils.lerp(-halfD, halfD, t);
      }
      const cornerFactor = Math.pow(
        Math.abs(rx / Math.max(halfW, 0.01)) * Math.abs(rz / Math.max(halfD, 0.01)),
        1.5,
      );
      const cornerLift = cornerFactor * eaveLift * 1.15;
      positions.push(rx, baseY + cornerLift, rz);
    }
  }

  const ringCount = segU * 4;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < ringCount; iu++) {
      const nextU = (iu + 1) % ringCount;
      const a = iv * ringCount + iu;
      const b = iv * ringCount + nextU;
      const c = (iv + 1) * ringCount + iu;
      const d = (iv + 1) * ringCount + nextU;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roofGeo.setIndex(indices);
  roofGeo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(roofGeo, tileMat);
  group.add(roofMesh);
  disposables.push(roofGeo);

  const ridgeGeo = new THREE.BoxGeometry(width * 0.58, 0.045, 0.055);
  const ridge = new THREE.Mesh(ridgeGeo, goldMat);
  ridge.position.y = height + 0.02;
  group.add(ridge);
  disposables.push(ridgeGeo);

  const trimGeo = new THREE.BoxGeometry(width * 1.07, 0.026, depth * 1.07);
  const trim = new THREE.Mesh(trimGeo, darkTileMat);
  trim.position.y = height * 0.04;
  group.add(trim);
  disposables.push(trimGeo);

  return { group, roofMesh, disposables };
}

export function createCityGate(
  wallMat: THREE.Material,
  darkMat: THREE.Material,
): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const w = 0.62;
  const h = 0.36;
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, 0);
  shape.lineTo(w * 0.5, 0);
  shape.lineTo(w * 0.5, h);
  shape.lineTo(-w * 0.5, h);
  shape.closePath();

  const archHole = new THREE.Path();
  archHole.moveTo(-0.11, 0);
  archHole.lineTo(-0.11, 0.14);
  archHole.absarc(0, 0.14, 0.11, Math.PI, 0, true);
  archHole.lineTo(0.11, 0);
  archHole.closePath();
  shape.holes.push(archHole);

  const gateGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  gateGeo.translate(0, 0, -0.07);
  const gateMesh = new THREE.Mesh(gateGeo, wallMat);
  group.add(gateMesh);
  disposables.push(gateGeo);

  const doorGeo = new THREE.BoxGeometry(0.19, 0.21, 0.04);
  const door = new THREE.Mesh(doorGeo, darkMat);
  door.position.set(0, 0.105, 0);
  group.add(door);
  disposables.push(doorGeo);

  return { group, disposables };
}

export function createCityWall(
  length: number,
  height: number,
  wallMat: THREE.Material,
): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const wallGeo = new THREE.BoxGeometry(length, height, 0.11);
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = height * 0.5;
  group.add(wall);
  return { group, disposables: [wallGeo] };
}

export function createCornerTower(
  wallMat: THREE.Material,
  redMat: THREE.Material,
  tileMat: THREE.Material,
  goldMat: THREE.Material,
  darkTileMat: THREE.Material,
): { group: THREE.Group; roofMesh: THREE.Mesh; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const baseGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
  const base = new THREE.Mesh(baseGeo, wallMat);
  base.position.y = 0.17;
  group.add(base);

  const cabinGeo = new THREE.BoxGeometry(0.18, 0.16, 0.18);
  const cabin = new THREE.Mesh(cabinGeo, redMat);
  cabin.position.y = 0.41;
  group.add(cabin);

  const roof = createChineseRoof(0.28, 0.28, 0.16, tileMat, goldMat, darkTileMat);
  roof.group.position.y = 0.49;
  group.add(roof.group);

  return { group, roofMesh: roof.roofMesh, disposables: [baseGeo, cabinGeo, ...roof.disposables] };
}

export function createGateTower(
  doubleTier: boolean,
  redMat: THREE.Material,
  wallMat: THREE.Material,
  tileMat: THREE.Material,
  goldMat: THREE.Material,
  darkTileMat: THREE.Material,
): { group: THREE.Group; roofMeshes: THREE.Mesh[]; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const roofMeshes: THREE.Mesh[] = [];
  const disposables: { dispose: () => void }[] = [];

  const plinthGeo = new THREE.BoxGeometry(0.56, 0.14, 0.42);
  const plinth = new THREE.Mesh(plinthGeo, wallMat);
  plinth.position.y = 0.07;
  group.add(plinth);
  disposables.push(plinthGeo);

  const bodyGeo = new THREE.BoxGeometry(0.42, 0.24, 0.30);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 0.26;
  group.add(body);
  disposables.push(bodyGeo);

  const pillarGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.26, 6);
  [
    [-0.22, 0.16],
    [0.22, 0.16],
    [-0.22, -0.16],
    [0.22, -0.16],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(pillarGeo, redMat);
    p.position.set(px, 0.27, pz);
    group.add(p);
  });
  disposables.push(pillarGeo);

  const roof1 = createChineseRoof(0.62, 0.46, 0.20, tileMat, goldMat, darkTileMat);
  roof1.group.position.y = 0.38;
  group.add(roof1.group);
  roofMeshes.push(roof1.roofMesh);
  disposables.push(...roof1.disposables);

  if (doubleTier) {
    const upperGeo = new THREE.BoxGeometry(0.30, 0.18, 0.22);
    const upper = new THREE.Mesh(upperGeo, redMat);
    upper.position.y = 0.56;
    group.add(upper);
    disposables.push(upperGeo);

    const roof2 = createChineseRoof(0.46, 0.36, 0.18, tileMat, goldMat, darkTileMat);
    roof2.group.position.y = 0.65;
    group.add(roof2.group);
    roofMeshes.push(roof2.roofMesh);
    disposables.push(...roof2.disposables);
  }

  return { group, roofMeshes, disposables };
}

export function createAncientHouse(
  wallMat: THREE.Material,
  tileMat: THREE.Material,
  goldMat: THREE.Material,
  darkTileMat: THREE.Material,
): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const group = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(0.28, 0.16, 0.20);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 0.08;
  group.add(body);
  const roof = createChineseRoof(0.36, 0.26, 0.13, tileMat, goldMat, darkTileMat);
  roof.group.position.y = 0.16;
  group.add(roof.group);
  return { group, disposables: [bodyGeo, ...roof.disposables] };
}

export function createAncientCity(cfg: CityConfig): AncientCityInstance {
  const { poet, archetype, enableShadows, kit } = cfg;
  const poetGroup = new THREE.Group();
  const cityModel = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const roofMeshes: THREE.Mesh[] = [];
  const bannerMeshes: THREE.Mesh[] = [];

  const [lon, lat] = poet.birthCoords;
  const { x, z } = lonLatToMapXZ(lon, lat);
  const y = visualGroundY(lon, lat);
  poetGroup.position.set(x, y - 0.01, z);

  // Soft contact shadow underneath city courtyard (shared geometry & material)
  const shadowMesh = new THREE.Mesh(kit.shadowGeo, kit.shadowMat);
  shadowMesh.position.y = 0.015;
  cityModel.add(shadowMesh);

  // Stone Courtyard Plaza & Road
  const plaza = new THREE.Mesh(kit.plazaGeo, kit.courtyardMat);
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  cityModel.add(plaza);

  const road = new THREE.Mesh(kit.roadGeo, kit.wallShadowMat);
  road.position.set(0, 0.015, 0.74);
  cityModel.add(road);

  // Perimeter Walls + Front Arched Gate
  const frontGate = createCityGate(kit.wallMat, kit.wallShadowMat);
  frontGate.group.position.set(0, 0.04, 0.56);
  cityModel.add(frontGate.group);
  disposables.push(...frontGate.disposables);

  const frontWallL = createCityWall(0.36, 0.28, kit.wallMat);
  frontWallL.group.position.set(-0.48, 0.04, 0.56);
  const frontWallR = createCityWall(0.36, 0.28, kit.wallMat);
  frontWallR.group.position.set(0.48, 0.04, 0.56);
  const backWall = createCityWall(1.32, 0.28, kit.wallMat);
  backWall.group.position.set(0, 0.04, -0.54);
  const sideWallL = createCityWall(1.04, 0.28, kit.wallMat);
  sideWallL.group.rotation.y = Math.PI / 2;
  sideWallL.group.position.set(-0.66, 0.04, 0.01);
  const sideWallR = createCityWall(1.04, 0.28, kit.wallMat);
  sideWallR.group.rotation.y = Math.PI / 2;
  sideWallR.group.position.set(0.66, 0.04, 0.01);

  cityModel.add(frontWallL.group, frontWallR.group, backWall.group, sideWallL.group, sideWallR.group);
  disposables.push(
    ...frontWallL.disposables,
    ...frontWallR.disposables,
    ...backWall.disposables,
    ...sideWallL.disposables,
    ...sideWallR.disposables,
  );

  // Corner Towers
  const corners: [number, number][] =
    archetype === 'fortress_city' || archetype === 'classic_capital'
      ? [
          [-0.64, 0.55],
          [0.64, 0.55],
          [-0.64, -0.53],
          [0.64, -0.53],
        ]
      : [
          [-0.64, 0.55],
          [0.64, 0.55],
        ];
  corners.forEach(([cx, cz]) => {
    const tower = createCornerTower(kit.wallMat, kit.redMat, kit.tileMat, kit.goldMat, kit.darkTileMat);
    tower.group.position.set(cx, 0.04, cz);
    cityModel.add(tower.group);
    roofMeshes.push(tower.roofMesh);
    disposables.push(...tower.disposables);
  });

  // Central Hero Gate Tower / Scholar Hall
  const doubleTier =
    archetype === 'classic_capital' || archetype === 'mountain_river' || archetype === 'fortress_city';
  const centerHall = createGateTower(doubleTier, kit.redMat, kit.wallMat, kit.tileMat, kit.goldMat, kit.darkTileMat);
  centerHall.group.position.set(0, 0.06, -0.08);
  cityModel.add(centerHall.group);
  roofMeshes.push(...centerHall.roofMeshes);
  disposables.push(...centerHall.disposables);

  // Flanking Ancient Houses
  const houseL = createAncientHouse(kit.wallMat, kit.tileMat, kit.goldMat, kit.darkTileMat);
  houseL.group.position.set(-0.38, 0.06, -0.18);
  cityModel.add(houseL.group);
  disposables.push(...houseL.disposables);

  if (archetype !== 'zen_pavilion') {
    const houseR = createAncientHouse(kit.wallMat, kit.tileMat, kit.goldMat, kit.darkTileMat);
    houseR.group.position.set(0.38, 0.06, -0.18);
    cityModel.add(houseR.group);
    disposables.push(...houseR.disposables);
  }

  // Differentiated Archetype Details using Shared Vegetation Geometries
  if (archetype === 'literati_garden' || archetype === 'zen_pavilion') {
    const pTrunk = new THREE.Mesh(kit.pineTree.trunkGeo, kit.trunkMat);
    const pCrown = new THREE.Mesh(kit.pineTree.canopyGeo, kit.canopyMat);
    const pineGroup = new THREE.Group();
    pineGroup.add(pTrunk, pCrown);
    pineGroup.scale.setScalar(0.58);
    pineGroup.position.set(0.40, 0.06, 0.22);
    cityModel.add(pineGroup);
  }

  if (archetype === 'peach_garden') {
    const pTrunk = new THREE.Mesh(kit.peachTree.trunkGeo, kit.trunkMat);
    const pCrown = new THREE.Mesh(kit.peachTree.canopyGeo, kit.canopyMat);
    const peachGroup = new THREE.Group();
    peachGroup.add(pTrunk, pCrown);
    peachGroup.scale.setScalar(0.62);
    peachGroup.position.set(-0.38, 0.06, 0.24);
    cityModel.add(peachGroup);
  }

  if (archetype === 'zen_pavilion') {
    const spireGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.26, 6);
    const spireBase = new THREE.Mesh(spireGeo, kit.wallMat);
    spireBase.position.set(0.38, 0.19, -0.22);
    const spireRoof = createChineseRoof(0.28, 0.28, 0.16, kit.tileMat, kit.goldMat, kit.darkTileMat);
    spireRoof.group.position.set(0.38, 0.32, -0.22);
    cityModel.add(spireBase, spireRoof.group);
    disposables.push(spireGeo, ...spireRoof.disposables);
  }

  if (archetype === 'mountain_river') {
    const rock = new THREE.Mesh(kit.rockGeo, kit.rockMat);
    rock.position.set(-0.42, 0.14, 0.26);
    cityModel.add(rock);
  }

  // City Banners sharing material cache by poet accent color
  let flagMat = kit.bannerMatCache.get(poet.accentHex);
  if (!flagMat) {
    flagMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(poet.accentHex),
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    kit.bannerMatCache.set(poet.accentHex, flagMat);
    kit.disposables.push(flagMat);
  }

  const bannerPositions: [number, number][] =
    archetype === 'fortress_city'
      ? [
          [-0.36, 0.56],
          [0.36, 0.56],
        ]
      : [[-0.24, 0.56]];
  bannerPositions.forEach(([bx, bz]) => {
    const bGroup = new THREE.Group();
    const pole = new THREE.Mesh(kit.poleGeo, kit.goldMat);
    pole.position.y = 0.22;
    const flagMesh = new THREE.Mesh(kit.flagGeo, flagMat);
    flagMesh.position.set(0, 0.36, 0);
    bGroup.add(pole, flagMesh);
    bGroup.position.set(bx, 0.30, bz);
    cityModel.add(bGroup);
    bannerMeshes.push(flagMesh);
  });

  cityModel.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = enableShadows;
      obj.receiveShadow = true;
    }
  });

  // Selection Halo Ring around City Base (clones lightweight BasicMaterial per ring for opacity toggle)
  const ringMat = new THREE.MeshBasicMaterial({
    color: THEME.ui.workLineGold,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const selectionRing = new THREE.Mesh(kit.ringGeo, ringMat);
  selectionRing.position.y = 0.028;
  disposables.push(ringMat);

  // Generous clickable raycast proxy covering the entire ancient city
  const hitProxy = new THREE.Mesh(kit.hitGeo, kit.hitMat);
  hitProxy.position.y = 0.55;
  hitProxy.layers.set(1);
  hitProxy.userData = { type: 'poet', poet };

  // Scaled slightly sleeker (0.64) so neighboring cities stand crisply without clipping
  cityModel.scale.setScalar(0.64);
  poetGroup.add(cityModel, selectionRing, hitProxy);

  const labelHeightOffset = doubleTier ? 0.92 : 0.78;
  const labelAnchorWorld = new THREE.Vector3(x, y + labelHeightOffset, z);

  return {
    poet,
    poetGroup,
    cityModel,
    labelAnchorWorld,
    selectionRing,
    roofMeshes,
    bannerMeshes,
    hitProxy,
    disposables,
  };
}
