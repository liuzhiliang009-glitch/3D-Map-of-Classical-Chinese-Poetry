import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { DynastyId, Poem, Poet } from '../data/poetryData';
import {
  buildArcPoints,
  computeStaggeredProgress,
  createSeededRng,
  lonLatToMapXZ,
  samplePolylineAt,
  visualGroundY,
} from '../utils/mapGeometry';
import { QualityProfile, QualityTier, THEME, getQualityProfile } from './theme';
import { buildStylizedTerrain } from './builders/terrainBuilder';
import { buildAllMountainRanges } from './builders/mountainBuilder';
import { buildVegetationAndProps } from './builders/vegetationBuilder';
import {
  AncientCityInstance,
  SharedCityKit,
  createAncientCity,
  createGateTower,
  getArchetypeForPoet,
  createSharedCityKit,
} from './builders/ancientCityBuilder';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  progress: number;
}

export interface SceneCallbacks {
  onSelectPoet: (poet: Poet) => void;
  onSelectPoem: (poem: Poem) => void;
  onBackgroundClick: () => void;
  onProjectUpdate: (
    poets: Record<string, ProjectedLabel>,
    poems: Record<string, ProjectedLabel>,
    cameraDistance: number,
  ) => void;
}

interface RouteAnimationItem {
  poem: Poem;
  arcPoints: { x: number; y: number; z: number }[];
  tubeMesh: THREE.Mesh;
  totalIndices: number;
  beadMesh: THREE.Group;
  pinGroup: THREE.Group;
  anchorWorld: THREE.Vector3;
}

interface PetalParticle {
  x: number;
  y: number;
  z: number;
  speed: number;
  drift: number;
  phase: number;
  scale: number;
}

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(18, 38, 30, 0.52)');
  grad.addColorStop(0.55, 'rgba(18, 38, 30, 0.20)');
  grad.addColorStop(1, 'rgba(18, 38, 30, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftMistTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.5, 'rgba(232, 247, 255, 0.34)');
  grad.addColorStop(1, 'rgba(232, 247, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSunbeamTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const radial = ctx.createRadialGradient(36, 36, 6, 36, 36, 220);
  radial.addColorStop(0, 'rgba(255, 246, 206, 0.72)');
  radial.addColorStop(0.35, 'rgba(255, 236, 178, 0.28)');
  radial.addColorStop(1, 'rgba(255, 236, 178, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, size, size);

  // Diagonal soft light rays
  ctx.save();
  ctx.translate(20, 20);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate(0.18 + i * 0.16);
    const rayGrad = ctx.createLinearGradient(0, 0, 220, 0);
    rayGrad.addColorStop(0, 'rgba(255, 248, 214, 0.32)');
    rayGrad.addColorStop(1, 'rgba(255, 248, 214, 0)');
    ctx.fillStyle = rayGrad;
    ctx.fillRect(0, -8, 220, 16);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CartoonChinaScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private profile: QualityProfile;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private pointerVec = new THREE.Vector2();
  private interactables: THREE.Object3D[] = [];

  private poetAnchors = new Map<string, AncientCityInstance>();
  private poetModels = new Map<string, Poet>();

  private activeRoutes: RouteAnimationItem[] = [];
  private routeGroup = new THREE.Group();
  private routeAnimStartTime = 0;
  private routeAnimating = false;

  private oceanMaterial: THREE.ShaderMaterial | null = null;
  private provinceLineMaterials: LineMaterial[] = [];
  private swayTargets: THREE.InstancedMesh[] = [];
  private swayBaseMatrices: Map<THREE.InstancedMesh, THREE.Matrix4[]> = new Map();
  private bannerMeshes: THREE.Mesh[] = [];

  private clouds: { group: THREE.Group; basePos: THREE.Vector3; speed: number; phase: number }[] = [];
  private petalMesh: THREE.InstancedMesh | null = null;
  private petals: PetalParticle[] = [];

  private shadowTex: THREE.CanvasTexture;
  private cityKit!: SharedCityKit;
  private sharedDisposables: { dispose: () => void }[] = [];

  private cameraTargetPos = new THREE.Vector3();
  private cameraTargetLook = new THREE.Vector3();
  private cameraTransitioning = false;
  private cameraLerpRate = 4.6;
  private defaultCameraPos = new THREE.Vector3(0.5, 42, 44);
  private defaultCameraLook = new THREE.Vector3(0.3, 0.7, 0.3);
  private defaultDist = 60;
  private blankTiltStep = 0;

  private startTimeMs = performance.now();
  private lastTickMs = performance.now();
  private elapsedSec = 0;
  private paused = false;

  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;

  private activeDynastyId: DynastyId = 'chutang_shengtang';
  private dynastyCameraLook = new THREE.Vector3(0.6, 0.85, 0.4);
  private dynastyCameraDist = 42;
  private activePoetId: string | null = null;
  private activePoemId: string | null = null;

  constructor(
    container: HTMLElement,
    poets: Poet[],
    callbacks: SceneCallbacks,
    qualityTier: QualityTier = 'high',
    initialDynasty: DynastyId = 'chutang_shengtang',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.activeDynastyId = initialDynasty;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.profile = getQualityProfile(qualityTier, this.isSoftwareGl);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 480);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = THEME.lighting.exposure;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.profile.maxPixelRatio),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = this.profile.enableShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const horizonHex = 0x26a8e5;
    this.scene.background = new THREE.Color(horizonHex);
    this.scene.fog = new THREE.Fog(0x32b5ec, 82, 175);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.28;
    this.sharedDisposables.push(envRT);
    pmrem.dispose();

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.5, 320);
    this.updateDefaultCameraForAspect(aspect);
    this.camera.position.copy(this.defaultCameraPos);
    this.camera.lookAt(this.defaultCameraLook);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.defaultCameraLook);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.14;
    this.controls.minDistance = 13;
    this.controls.maxDistance = 104;
    this.controls.enablePan = true;

    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    this.shadowTex = createContactShadowTexture();
    this.sharedDisposables.push(this.shadowTex);

    this.raycaster.layers.set(1);

    this.setupLights();
    this.buildWorld(width, height, poets);
    this.scene.add(this.routeGroup);
    this.setDynastyFilter(this.activeDynastyId, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.requestRender();

    if (!this.isSoftwareGl) {
      this.startLoop();
    }
  }

  private updateDefaultCameraForAspect(aspect: number) {
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTan = Math.tan(fovRad / 2);
    const targetVisibleWidth = 22.8;
    const neededDist = targetVisibleWidth / (2 * halfTan * Math.max(aspect, 0.38));
    const clampedDist = THREE.MathUtils.clamp(neededDist, 28, 56);
    this.defaultDist = clampedDist;
    this.defaultCameraPos.set(1.2, clampedDist * 0.56, clampedDist * 0.80);
    this.defaultCameraLook.set(0.6, 0.85, 0.4);
  }

  private setupLights() {
    const hemi = new THREE.HemisphereLight(
      THEME.lighting.hemiSky,
      THEME.lighting.hemiGround,
      0.86,
    );
    this.scene.add(hemi);

    const ambient = new THREE.AmbientLight(THEME.lighting.ambientColor, 0.16);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(THEME.lighting.keyColor, 1.54);
    keyLight.position.set(-18, 26, -13);
    keyLight.castShadow = this.profile.enableShadows;
    keyLight.shadow.mapSize.set(this.profile.shadowMapSize, this.profile.shadowMapSize);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Subtle cool sky fill from opposite sea horizon for depth without washout
    const fillLight = new THREE.DirectionalLight(0x8fd6ff, 0.36);
    fillLight.position.set(16, 11, 18);
    this.scene.add(fillLight);
  }

  private buildWorld(width: number, height: number, poets: Poet[]) {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Seamless outer open-sea disc beneath shader plane so zoomed-out portrait edges never clip
    const horizonGeo = new THREE.CircleGeometry(155, 48);
    horizonGeo.rotateX(-Math.PI / 2);
    const horizonMat = new THREE.MeshBasicMaterial({ color: 0x0b8ad9 });
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.position.y = -0.03;
    this.scene.add(horizonMesh);
    this.sharedDisposables.push(horizonGeo, horizonMat);

    // 1. Stylized Terrain, 4-Layer Stratified Cliffs, Province Gold Lines & Rivers
    const terrain = buildStylizedTerrain(maxAniso, width, height);
    this.scene.add(terrain.group);
    this.oceanMaterial = terrain.oceanMaterial;
    this.provinceLineMaterials = terrain.provinceLineMaterials;
    this.sharedDisposables.push(...terrain.disposables);

    // 2. Sculpted Cartoon Mountain Ranges & Snow Peaks
    const mountains = buildAllMountainRanges(this.profile.enableShadows);
    this.scene.add(mountains.group);
    this.sharedDisposables.push(...mountains.disposables);

    // 3. Multi-Species Vegetation, Wildflowers, Grass Tufts & Slate Rocks
    const veg = buildVegetationAndProps(poets, this.profile);
    this.scene.add(veg.group);
    this.swayTargets = veg.swayTargets;
    this.sharedDisposables.push(...veg.disposables);

    if (this.profile.enableWindSway) {
      this.swayTargets.forEach((im) => {
        const list: THREE.Matrix4[] = [];
        for (let i = 0; i < im.count; i++) {
          const mat = new THREE.Matrix4();
          im.getMatrixAt(i, mat);
          list.push(mat);
        }
        this.swayBaseMatrices.set(im, list);
      });
    }

    // 4. Ancient Chinese Cities for Each Poet's Birthplace (using shared materials & geometry kit)
    this.cityKit = createSharedCityKit(this.shadowTex);
    this.sharedDisposables.push(...this.cityKit.disposables);

    poets.forEach((poet) => {
      this.poetModels.set(poet.id, poet);
      const city = createAncientCity({
        poet,
        archetype: getArchetypeForPoet(poet.id),
        enableShadows: this.profile.enableShadows,
        kit: this.cityKit,
      });
      this.scene.add(city.poetGroup);
      this.interactables.push(city.hitProxy);
      this.bannerMeshes.push(...city.bannerMeshes);
      this.poetAnchors.set(poet.id, city);
      this.sharedDisposables.push(...city.disposables);
    });

    // 5. Scenic Hilltop Pavilions & East Sea Junk Boat
    this.buildScenicLandmarks();

    // 6. Outer Cartoon Clouds, Mountain Mist & Upper-Left Sunbeam Rays
    if (this.profile.enableClouds) {
      this.buildAtmosphericDetails();
    }

    // 7. Gentle Floating Peach Blossom Petals (High tier only)
    if (this.profile.enablePetals) {
      this.buildFloatingPetals();
    }
  }

  private buildScenicLandmarks() {
    const wallMat = new THREE.MeshStandardMaterial({ color: THEME.architecture.creamWall, roughness: 0.8 });
    const redMat = new THREE.MeshStandardMaterial({ color: THEME.architecture.redPillar, roughness: 0.48 });
    const tileMat = new THREE.MeshStandardMaterial({
      color: THEME.architecture.glazedBlueTile,
      roughness: 0.32,
      metalness: 0.18,
    });
    const darkTileMat = new THREE.MeshStandardMaterial({
      color: THEME.architecture.deepBlueTile,
      roughness: 0.38,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: THEME.architecture.goldenEaves,
      roughness: 0.25,
      metalness: 0.72,
    });
    this.sharedDisposables.push(wallMat, redMat, tileMat, darkTileMat, goldMat);

    // Picturesque hilltop pavilions in scenic Northeast & Southwest corners (matching reference art)
    const scenicSpots: [number, number, number][] = [
      [127.4, 43.2, 0.85], // Changbai / Northeast Pavilion
      [99.6, 26.2, 0.82], // Southwest Yunnan / Hengduan Pavilion
    ];
    scenicSpots.forEach(([lon, lat, sc]) => {
      const { x, z } = lonLatToMapXZ(lon, lat);
      const y = visualGroundY(lon, lat);
      const pav = createGateTower(false, redMat, wallMat, tileMat, goldMat, darkTileMat);
      pav.group.position.set(x, y - 0.01, z);
      pav.group.scale.setScalar(sc);
      pav.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = this.profile.enableShadows;
          obj.receiveShadow = true;
        }
      });
      this.scene.add(pav.group);
      this.sharedDisposables.push(...pav.disposables);
    });

    // Traditional sailing junk boat on the East China Sea
    const boatPos = lonLatToMapXZ(126.2, 27.6);
    const boatGroup = new THREE.Group();
    boatGroup.position.set(boatPos.x, 0.04, boatPos.z);
    boatGroup.rotation.y = -0.5;

    const hullGeo = new THREE.BoxGeometry(0.84, 0.20, 0.34);
    const hullMat = new THREE.MeshStandardMaterial({ color: THEME.vegetation.trunkBrown, roughness: 0.68 });
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.08;

    const cabinGeo = new THREE.BoxGeometry(0.30, 0.16, 0.24);
    const cabin = new THREE.Mesh(cabinGeo, redMat);
    cabin.position.set(-0.12, 0.22, 0);

    const mastGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.86, 6);
    const mast = new THREE.Mesh(mastGeo, hullMat);
    mast.position.set(0.14, 0.48, 0);

    const sailGeo = new THREE.BoxGeometry(0.035, 0.56, 0.42);
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xfbf6e8, roughness: 0.72 });
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(0.16, 0.54, 0);

    boatGroup.add(hull, cabin, mast, sail);
    this.scene.add(boatGroup);
    this.sharedDisposables.push(hullGeo, hullMat, cabinGeo, mastGeo, sailGeo, sailMat);
  }

  private buildAtmosphericDetails() {
    // 1. Puffy Cartoon Clouds along outer ocean margins (never occluding China cities)
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    });
    const sphereGeo = new THREE.SphereGeometry(0.75, 14, 12);

    const cloudConfigs = [
      { pos: new THREE.Vector3(-15.5, 3.2, -9.8), scale: 1.35, speed: 0.24, phase: 0.4 },
      { pos: new THREE.Vector3(14.8, 3.6, -9.2), scale: 1.25, speed: 0.20, phase: 1.8 },
      { pos: new THREE.Vector3(-14.2, 2.8, 9.6), scale: 1.30, speed: 0.22, phase: 3.1 },
      { pos: new THREE.Vector3(14.0, 3.1, 9.2), scale: 1.40, speed: 0.18, phase: 4.5 },
      { pos: new THREE.Vector3(2.5, 4.2, -12.6), scale: 1.15, speed: 0.16, phase: 2.3 },
    ];

    cloudConfigs.forEach(({ pos, scale, speed, phase }) => {
      const group = new THREE.Group();
      const puffs: [number, number, number, number][] = [
        [0, 0.16, 0, 1.0],
        [-0.74, 0, 0.08, 0.78],
        [0.78, -0.02, -0.06, 0.82],
        [0.14, 0.34, 0.14, 0.74],
      ];
      puffs.forEach(([px, py, pz, ps]) => {
        const mesh = new THREE.Mesh(sphereGeo, cloudMat);
        mesh.position.set(px, py, pz);
        mesh.scale.set(ps * 1.18, ps * 0.70, ps * 0.92);
        group.add(mesh);
      });
      group.position.copy(pos);
      group.scale.setScalar(scale);
      this.scene.add(group);
      this.clouds.push({ group, basePos: pos.clone(), speed, phase });
    });
    this.sharedDisposables.push(sphereGeo, cloudMat);

    // 2. Soft Mountain Foot Mist Sprites (non-intrusive translucent wisps)
    const mistTex = createSoftMistTexture();
    const mistMat = new THREE.SpriteMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
    });
    const mistCoords: [number, number, number][] = [
      [86.5, 29.0, 3.2],
      [92.0, 30.2, 2.8],
      [107.6, 33.4, 2.2],
      [127.2, 41.8, 2.4],
    ];
    mistCoords.forEach(([lon, lat, sc]) => {
      const { x, z } = lonLatToMapXZ(lon, lat);
      const y = visualGroundY(lon, lat) + 0.36;
      const sprite = new THREE.Sprite(mistMat);
      sprite.position.set(x, y, z);
      sprite.scale.set(sc, sc * 0.52, 1);
      this.scene.add(sprite);
    });
    this.sharedDisposables.push(mistTex, mistMat);

    // 3. Subtle Upper-Left Warm Sunbeam Glow (strictly in upper-left sky corner, zero haze over land)
    const sunTex = createSunbeamTexture();
    const sunMat = new THREE.SpriteMaterial({
      map: sunTex,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sunSprite = new THREE.Sprite(sunMat);
    sunSprite.position.set(-16.5, 13.5, -21.0);
    sunSprite.scale.set(14, 14, 1);
    this.scene.add(sunSprite);
    this.sharedDisposables.push(sunTex, sunMat);
  }

  private buildFloatingPetals() {
    const count = 24;
    const petalGeo = new THREE.PlaneGeometry(0.11, 0.08);
    petalGeo.rotateX(-Math.PI * 0.35);
    const petalMat = new THREE.MeshBasicMaterial({
      color: THEME.vegetation.peachBright,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(petalGeo, petalMat, count);
    const rng = createSeededRng(5151);

    for (let i = 0; i < count; i++) {
      const p: PetalParticle = {
        x: -2 + rng() * 11,
        y: 1.4 + rng() * 2.2,
        z: -4 + rng() * 9,
        speed: 0.22 + rng() * 0.18,
        drift: 0.35 + rng() * 0.3,
        phase: rng() * Math.PI * 2,
        scale: 0.75 + rng() * 0.55,
      };
      this.petals.push(p);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.petalMesh = mesh;
    this.scene.add(mesh);
    this.sharedDisposables.push(petalGeo, petalMat);
  }

  public setDynastyFilter(dynastyId: DynastyId, immediate = false) {
    this.activeDynastyId = dynastyId;
    this.clearRoutes(false);
    this.setSelectedPoet(null);

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let count = 0;

    this.poetAnchors.forEach((city) => {
      const visible = city.poet.dynastyId === dynastyId;
      city.poetGroup.visible = visible;
      city.hitProxy.layers.set(visible ? 1 : 2);
      if (visible) {
        count++;
        const p = city.poetGroup.position;
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z);
        maxZ = Math.max(maxZ, p.z);
      }
    });

    if (count === 0) {
      this.dynastyCameraLook.copy(this.defaultCameraLook);
      this.dynastyCameraDist = this.defaultDist;
      this.resetCamera();
    } else {
      const centerX = (minX + maxX) * 0.5;
      const centerZ = (minZ + maxZ) * 0.5;
      const spanX = Math.max(maxX - minX + 5.0, 10.5);
      const spanZ = Math.max(maxZ - minZ + 5.0, 9.5);
      const aspect = Math.max(this.camera.aspect, 0.38);
      const halfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
      const distX = spanX / (2 * halfTan * aspect);
      const distZ = spanZ / (2 * halfTan * 0.72);
      const targetDist = THREE.MathUtils.clamp(
        Math.max(distX, distZ, this.defaultDist * 0.62),
        24,
        this.defaultDist * 1.05,
      );
      const lookX = centerX * 0.68;
      const lookZ = centerZ * 0.68;
      const targetPos = new THREE.Vector3(
        lookX + 0.8,
        targetDist * 0.56,
        lookZ + targetDist * 0.80,
      );
      const targetLook = new THREE.Vector3(lookX, 0.85, lookZ);
      this.dynastyCameraLook.copy(targetLook);
      this.dynastyCameraDist = targetDist;

      if (immediate) {
        this.cameraTransitioning = false;
        this.camera.position.copy(targetPos);
        this.controls.target.copy(targetLook);
        this.camera.lookAt(targetLook);
      } else {
        this.cameraLerpRate = 4.2;
        this.flyCameraTo(targetPos, targetLook);
      }
    }

    this.requestRender();
  }

  public setSelectedPoet(poetId: string | null) {
    this.activePoetId = poetId;
    this.poetAnchors.forEach((city, id) => {
      const selected = id === poetId;
      const ringMat = city.selectionRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = selected ? 0.92 : 0.0;
      city.selectionRing.scale.setScalar(selected ? 1.16 : 1.0);
      const roofMat = selected ? this.cityKit.selectedTileMat : this.cityKit.tileMat;
      city.roofMeshes.forEach((m) => {
        m.material = roofMat;
      });
    });

    if (poetId) {
      const city = this.poetAnchors.get(poetId);
      if (city) {
        const pos = city.poetGroup.position;
        const zoomDist = THREE.MathUtils.clamp(this.defaultDist * 0.32, 13.8, 19.5);
        this.cameraLerpRate = 4.2;
        this.flyCameraTo(
          new THREE.Vector3(
            pos.x + 0.35,
            pos.y + zoomDist * 0.56,
            pos.z + zoomDist * 0.78 + 0.45,
          ),
          new THREE.Vector3(pos.x, pos.y + 0.35, pos.z + 0.45),
        );
      }
    }
    this.requestRender();
  }

  public setSelectedPoem(poemId: string | null) {
    this.activePoemId = poemId;
    this.activeRoutes.forEach((route) => {
      const isSelected = route.poem.id === poemId;
      route.pinGroup.scale.setScalar(isSelected ? 1.38 : 1.0);
    });
    this.requestRender();
  }

  /**
   * Zooms OUT smoothly so all animated poem lines across China are visible at once,
   * then draws arcs in sequence and rhythmically pops out each poem title tag.
   */
  public showPoetWorks(poet: Poet) {
    this.clearRoutes(false);
    this.activePoetId = poet.id;

    // Highlight selected poet city ring
    this.poetAnchors.forEach((city, id) => {
      const selected = id === poet.id;
      (city.selectionRing.material as THREE.MeshBasicMaterial).opacity = selected ? 0.92 : 0.0;
    });

    const [bLon, bLat] = poet.birthCoords;
    const bXZ = lonLatToMapXZ(bLon, bLat);
    const bY = visualGroundY(bLon, bLat) + 0.96;
    const birthPos = { x: bXZ.x, y: bY, z: bXZ.z };

    const lineColor = new THREE.Color(THEME.ui.workLineRed);

    let minX = bXZ.x;
    let maxX = bXZ.x;
    let minZ = bXZ.z;
    let maxZ = bXZ.z;

    poet.poems.forEach((poem) => {
      const [pLon, pLat] = poem.coords;
      const pXZ = lonLatToMapXZ(pLon, pLat);
      const pY = visualGroundY(pLon, pLat);
      const destPos = { x: pXZ.x, y: pY + 0.22, z: pXZ.z };

      minX = Math.min(minX, pXZ.x);
      maxX = Math.max(maxX, pXZ.x);
      minZ = Math.min(minZ, pXZ.z);
      maxZ = Math.max(maxZ, pXZ.z);

      const arcPoints = buildArcPoints(birthPos, destPos, 48, 0.36);
      const curvePts = arcPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(curvePts);

      const tubularSegments = 48;
      const radialSegments = 8;
      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, 0.115, radialSegments, false);
      const totalIndices = tubeGeo.index ? tubeGeo.index.count : tubularSegments * radialSegments * 6;
      tubeGeo.setDrawRange(0, 0);

      const tubeMat = new THREE.MeshStandardMaterial({
        color: lineColor,
        emissive: lineColor,
        emissiveIntensity: 0.65,
        roughness: 0.22,
        metalness: 0.1,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      this.routeGroup.add(tubeMesh);

      // Luminous traveling spark bead
      const beadGroup = new THREE.Group();
      const beadCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe6b8 }),
      );
      const beadHalo = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 12),
        new THREE.MeshBasicMaterial({
          color: lineColor,
          transparent: true,
          opacity: 0.56,
        }),
      );
      beadGroup.add(beadCore, beadHalo);
      beadGroup.position.set(birthPos.x, birthPos.y, birthPos.z);
      beadGroup.visible = false;
      this.routeGroup.add(beadGroup);

      // Destination Poem Seal Pin
      const pinGroup = new THREE.Group();
      pinGroup.position.set(pXZ.x, pY - 0.01, pXZ.z);
      pinGroup.scale.setScalar(0.001);

      const shadowMesh = new THREE.Mesh(
        new THREE.CircleGeometry(0.38, 16).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: this.shadowTex,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        }),
      );
      shadowMesh.position.y = 0.02;

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8f3e3, roughness: 0.48 }),
      );
      disc.position.y = 0.07;

      const stamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.26, 8),
        new THREE.MeshStandardMaterial({
          color: lineColor,
          emissive: lineColor,
          emissiveIntensity: 0.32,
          roughness: 0.3,
        }),
      );
      stamp.position.y = 0.22;

      const capOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 12, 10),
        new THREE.MeshStandardMaterial({
          color: THEME.architecture.goldenEaves,
          roughness: 0.22,
          metalness: 0.62,
        }),
      );
      capOrb.position.y = 0.42;

      const pinHit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 1.15, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      pinHit.position.y = 0.45;
      pinHit.layers.set(1);
      pinHit.userData = { type: 'poem', poem };
      this.interactables.push(pinHit);

      pinGroup.add(shadowMesh, disc, stamp, capOrb, pinHit);
      this.routeGroup.add(pinGroup);

      this.activeRoutes.push({
        poem,
        arcPoints,
        tubeMesh,
        totalIndices,
        beadMesh: beadGroup,
        pinGroup,
        anchorWorld: new THREE.Vector3(pXZ.x, pY + 0.68, pXZ.z),
      });
    });

    this.frameWorksOverview(poet);

    this.routeAnimStartTime = this.elapsedSec;
    this.routeAnimating = true;
    this.requestRender();
  }

  public zoomOutToWorks(poet: Poet) {
    this.setSelectedPoem(null);
    this.frameWorksOverview(poet);
  }

  private frameWorksOverview(poet: Poet) {
    const [bLon, bLat] = poet.birthCoords;
    const bXZ = lonLatToMapXZ(bLon, bLat);

    let minX = bXZ.x;
    let maxX = bXZ.x;
    let minZ = bXZ.z;
    let maxZ = bXZ.z;
    poet.poems.forEach((poem) => {
      const pXZ = lonLatToMapXZ(poem.coords[0], poem.coords[1]);
      minX = Math.min(minX, pXZ.x);
      maxX = Math.max(maxX, pXZ.x);
      minZ = Math.min(minZ, pXZ.z);
      maxZ = Math.max(maxZ, pXZ.z);
    });

    const centerX = (minX + maxX) * 0.5;
    const centerZ = (minZ + maxZ) * 0.5;
    const spanX = Math.max(maxX - minX + 7.5, 16.0);
    const spanZ = Math.max(maxZ - minZ + 7.5, 14.0);
    const aspect = Math.max(this.camera.aspect, 0.38);
    const halfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const distForX = spanX / (2 * halfTan * aspect);
    const distForZ = spanZ / (2 * halfTan * 0.72);
    const zoomedOutDist = THREE.MathUtils.clamp(
      Math.max(distForX, distForZ, this.defaultDist * 1.28),
      54,
      80,
    );

    const lookX = centerX * 0.45;
    const lookZ = centerZ * 0.45;
    this.cameraLerpRate = 4.2;
    this.flyCameraTo(
      new THREE.Vector3(lookX + 0.6, zoomedOutDist * 0.62, lookZ + zoomedOutDist * 0.76),
      new THREE.Vector3(lookX, 0.85, lookZ),
    );
  }

  /**
   * Silky smooth camera zoom IN onto a clicked poem's creation site.
   */
  public focusPoem(poem: Poem) {
    this.setSelectedPoem(poem.id);
    const [lon, lat] = poem.coords;
    const { x, z } = lonLatToMapXZ(lon, lat);
    const y = visualGroundY(lon, lat);

    const zoomDist = THREE.MathUtils.clamp(this.defaultDist * 0.38, 16, 23);
    this.cameraLerpRate = 3.0; // extra silky zoom-in easing
    this.flyCameraTo(
      new THREE.Vector3(x + 1.2, y + zoomDist * 0.66, z + zoomDist * 0.72),
      new THREE.Vector3(x, y + 0.35, z + 0.55),
    );
  }

  /**
   * Zooms & tilts camera smoothly on blank background click to restore panoramic poet view.
   */
  public handleBlankClickCamera() {
    this.blankTiltStep = (this.blankTiltStep + 1) % 3;
    const angles = [0.22, -0.20, 0.04];
    const yaw = angles[this.blankTiltStep];
    const dist = this.dynastyCameraDist * (this.blankTiltStep === 2 ? 1.0 : 0.96);

    const radiusZ = dist * 0.80;
    const posY = dist * 0.56;
    const look = this.dynastyCameraLook;
    const offsetX = look.x + Math.sin(yaw) * radiusZ + 0.8;
    const offsetZ = look.z + Math.cos(yaw) * radiusZ;

    this.cameraLerpRate = 3.8;
    this.flyCameraTo(
      new THREE.Vector3(offsetX, posY, offsetZ),
      look.clone(),
    );
  }

  public clearRoutes(resetSelection = true) {
    this.interactables = this.interactables.filter(
      (obj) => obj.userData?.type !== 'poem',
    );

    this.routeGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
    this.routeGroup.clear();
    this.activeRoutes = [];
    this.routeAnimating = false;
    this.activePoemId = null;

    if (resetSelection) {
      this.setSelectedPoet(null);
    }
    this.requestRender();
  }

  public resetCamera() {
    this.cameraLerpRate = 4.6;
    this.flyCameraTo(this.defaultCameraPos.clone(), this.defaultCameraLook.clone());
  }

  private flyCameraTo(pos: THREE.Vector3, look: THREE.Vector3) {
    this.cameraTargetPos.copy(pos);
    this.cameraTargetLook.copy(look);
    this.cameraTransitioning = true;
    this.requestRender();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y,
      );
      if (dist > 6) return;

      const rect = dom.getBoundingClientRect();
      this.pointerVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointerVec, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);

      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (data?.type === 'poet' && data.poet) {
          this.callbacks.onSelectPoet(data.poet);
          return;
        }
        if (data?.type === 'poem' && data.poem) {
          this.callbacks.onSelectPoem(data.poem);
          return;
        }
      } else {
        this.callbacks.onBackgroundClick();
      }
    };

    const onVisibilityChange = () => {
      this.paused = document.hidden;
      if (!this.paused) {
        this.lastTickMs = performance.now();
        this.requestRender();
      }
    };

    const onResize = () => this.resize();

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    this.sharedDisposables.push({
      dispose: () => {
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      },
    });
  }

  public resize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 480);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.updateDefaultCameraForAspect(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.provinceLineMaterials.forEach((mat) => mat.resolution.set(width, height));
    this.requestRender();
  }

  private afterDraw(cb: () => void) {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 75);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      if (!this.paused) {
        this.stepAndRender();
      }
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private requestRender() {
    if (this.disposed || this.paused) return;
    if (!this.isSoftwareGl) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const keepGoing = this.stepAndRender();
      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty || keepGoing) {
          this.requestRender();
        }
      };
      this.afterDraw(done);
    });
  }

  private stepAndRender(): boolean {
    const now = performance.now();
    const delta = Math.min((now - this.lastTickMs) / 1000, 0.1);
    this.lastTickMs = now;
    this.elapsedSec += delta;
    const elapsed = this.elapsedSec;
    let activeMotion = false;

    // 1. Camera fly-to damping
    if (this.cameraTransitioning) {
      const alpha = 1 - Math.exp(-this.cameraLerpRate * delta);
      this.camera.position.lerp(this.cameraTargetPos, alpha);
      this.controls.target.lerp(this.cameraTargetLook, alpha);
      if (
        this.camera.position.distanceTo(this.cameraTargetPos) < 0.08 &&
        this.controls.target.distanceTo(this.cameraTargetLook) < 0.05
      ) {
        this.camera.position.copy(this.cameraTargetPos);
        this.controls.target.copy(this.cameraTargetLook);
        this.cameraTransitioning = false;
      } else {
        activeMotion = true;
      }
    }

    this.controls.update();

    // 2. Ocean shader time & subtle cloth/cloud/foliage motion
    if (this.oceanMaterial && this.profile.enableWaterShaderAnim) {
      this.oceanMaterial.uniforms.uTime.value = elapsed;
    }

    this.clouds.forEach((c) => {
      c.group.position.x = c.basePos.x + Math.sin(elapsed * c.speed + c.phase) * 0.45;
      c.group.position.y = c.basePos.y + Math.cos(elapsed * c.speed * 1.4 + c.phase) * 0.14;
    });

    if (this.profile.enableWindSway) {
      this.bannerMeshes.forEach((flag, idx) => {
        flag.rotation.y = Math.sin(elapsed * 3.4 + idx * 1.2) * 0.22;
      });
      if (this.petalMesh) {
        this.petals.forEach((p, i) => {
          const py = ((p.y - elapsed * p.speed - 0.9) % 2.4 + 2.4) % 2.4 + 0.95;
          const px = p.x + Math.sin(elapsed * 1.1 + p.phase) * p.drift;
          _dummy.position.set(px, py, p.z + Math.cos(elapsed * 0.9 + p.phase) * 0.25);
          _dummy.rotation.set(elapsed + p.phase, elapsed * 0.8, p.phase);
          _dummy.scale.setScalar(p.scale);
          _dummy.updateMatrix();
          this.petalMesh!.setMatrixAt(i, _dummy.matrix);
        });
        this.petalMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 3. Staggered Animated Route Arcs & Rhythmic Poem Tag Reveal
    if (this.activeRoutes.length > 0 && this.routeAnimating) {
      const animElapsed = elapsed - this.routeAnimStartTime;
      let allFinished = true;

      this.activeRoutes.forEach((route, idx) => {
        const progress = computeStaggeredProgress(animElapsed, idx, 0.36, 0.82);
        if (progress < 1) allFinished = false;

        const radialSegments = 8;
        const step = radialSegments * 6;
        const rawCount = Math.floor(progress * route.totalIndices);
        const alignedCount = Math.floor(rawCount / step) * step;
        route.tubeMesh.geometry.setDrawRange(0, alignedCount);

        if (progress > 0.01 && progress < 0.995) {
          route.beadMesh.visible = true;
          const pt = samplePolylineAt(route.arcPoints, progress);
          route.beadMesh.position.set(pt.x, pt.y, pt.z);
        } else {
          route.beadMesh.visible = false;
        }

        const pinT = THREE.MathUtils.clamp((progress - 0.80) / 0.20, 0, 1);
        const baseScale = route.poem.id === this.activePoemId ? 1.38 : 1.0;
        const easedPop = pinT === 0 ? 0.001 : (1 - Math.pow(1 - pinT, 3)) * baseScale;
        route.pinGroup.scale.setScalar(easedPop);
      });

      if (allFinished) {
        this.routeAnimating = false;
      } else {
        activeMotion = true;
      }
    }

    // 4. Render 3D Scene
    this.renderer.render(this.scene, this.camera);

    // 5. Project visible 3D anchors to DOM screen space
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const poetProj: Record<string, ProjectedLabel> = {};
    const poemProj: Record<string, ProjectedLabel> = {};
    const cameraDistance = this.camera.position.distanceTo(this.controls.target);

    this.poetAnchors.forEach((city, id) => {
      if (!city.poetGroup.visible) {
        poetProj[id] = { id, x: -200, y: -200, visible: false, progress: 1 };
        return;
      }
      _vec3.copy(city.labelAnchorWorld).project(this.camera);
      const onScreen =
        _vec3.z < 1 &&
        _vec3.x >= -1.08 &&
        _vec3.x <= 1.08 &&
        _vec3.y >= -1.08 &&
        _vec3.y <= 1.08;
      poetProj[id] = {
        id,
        x: (_vec3.x * 0.5 + 0.5) * width,
        y: (-_vec3.y * 0.5 + 0.5) * height,
        visible: onScreen,
        progress: 1,
      };
    });

    const animElapsed = elapsed - this.routeAnimStartTime;
    this.activeRoutes.forEach((route, idx) => {
      const progress = this.routeAnimating
        ? computeStaggeredProgress(animElapsed, idx, 0.36, 0.82)
        : 1;
      _vec3.copy(route.anchorWorld).project(this.camera);
      const onScreen =
        _vec3.z < 1 &&
        _vec3.x >= -1.05 &&
        _vec3.x <= 1.05 &&
        _vec3.y >= -1.05 &&
        _vec3.y <= 1.05;
      const revealProgress = THREE.MathUtils.clamp((progress - 0.85) / 0.15, 0, 1);
      poemProj[route.poem.id] = {
        id: route.poem.id,
        x: (_vec3.x * 0.5 + 0.5) * width,
        y: (-_vec3.y * 0.5 + 0.5) * height,
        visible: onScreen && progress >= 0.85,
        progress: revealProgress,
      };
    });

    this.callbacks.onProjectUpdate(poetProj, poemProj, cameraDistance);

    return activeMotion;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clearRoutes(false);
    this.controls.dispose();
    this.sharedDisposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
