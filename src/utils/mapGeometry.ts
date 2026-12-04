export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Map geographic bounding box covering China
 * Longitude: 73.5°E .. 135.0°E
 * Latitude:  18.0°N .. 53.6°N
 */
export const CHINA_BOUNDS = {
  minLon: 73.5,
  maxLon: 135.0,
  minLat: 18.0,
  maxLat: 53.6,
  centerLon: 104.25,
  centerLat: 35.8,
  /** World width (X) and depth (Z) in Three.js units */
  worldWidth: 28,
  worldDepth: 23,
} as const;

/**
 * Converts [longitude, latitude] into Three.js map coordinates (x, z),
 * where +X is East and +Z is South (so North points toward -Z).
 */
export function lonLatToMapXZ(lon: number, lat: number): Vec2 {
  const cosRef = Math.cos((CHINA_BOUNDS.centerLat * Math.PI) / 180);
  const lonSpan = (CHINA_BOUNDS.maxLon - CHINA_BOUNDS.minLon) * cosRef;
  const latSpan = CHINA_BOUNDS.maxLat - CHINA_BOUNDS.minLat;

  const scaleX = CHINA_BOUNDS.worldWidth / lonSpan;
  const scaleZ = CHINA_BOUNDS.worldDepth / latSpan;
  const scale = Math.min(scaleX, scaleZ);

  const x = (lon - CHINA_BOUNDS.centerLon) * cosRef * scale;
  const z = -(lat - CHINA_BOUNDS.centerLat) * scale;
  return { x, z };
}

/**
 * Faithful clockwise China Mainland silhouette [lon, lat].
 */
export const CHINA_MAINLAND_LONLAT: [number, number][] = [
  [121.8, 53.4], // Mohe North
  [126.2, 52.3], // Heilongjiang North
  [130.8, 49.0],
  [134.8, 48.3], // Fuyuan Eastmost
  [133.2, 45.1], // Khanka
  [130.6, 42.6], // Hunchun
  [127.8, 41.4], // Changbai
  [124.3, 39.9], // Dandong
  [121.1, 38.8], // Dalian tip
  [122.1, 40.6], // Liaodong bay
  [119.8, 40.0], // Qinhuangdao
  [117.9, 39.0], // Tianjin
  [119.2, 37.2], // Laizhou
  [122.5, 37.4], // Weihai tip
  [120.4, 36.0], // Qingdao
  [119.3, 34.5], // Lianyungang
  [121.9, 31.4], // Shanghai/Yangtze mouth
  [121.6, 30.1], // Ningbo/Hangzhou bay
  [121.5, 28.4], // Taizhou
  [120.5, 27.1], // Wenzhou
  [119.6, 25.4], // Fuzhou
  [118.1, 24.4], // Xiamen
  [116.7, 23.3], // Shantou
  [114.2, 22.3], // Hong Kong / Pearl River
  [112.0, 21.6], // Yangjiang
  [110.2, 20.3], // Leizhou Peninsula
  [108.3, 21.5], // Beibu Gulf
  [106.7, 22.0], // Guangxi border
  [105.2, 23.1],
  [103.5, 22.5],
  [101.2, 21.4], // Xishuangbanna
  [99.0, 22.8],
  [97.7, 24.7], // Dehong
  [98.6, 27.8], // Nujiang
  [96.8, 28.5], // Tibet SE
  [92.0, 27.8], // South Tibet
  [88.8, 27.5],
  [85.2, 28.4], // Everest/Himalayas
  [81.2, 30.3],
  [78.8, 32.5], // Ngari
  [75.6, 35.8], // Karakoram
  [73.8, 39.2], // Pamir Westmost
  [75.2, 40.5],
  [79.9, 42.3], // Tianshan
  [80.3, 45.1], // Ili
  [82.8, 47.0], // Tacheng
  [86.9, 49.1], // Altai North
  [90.8, 47.8],
  [95.4, 44.6],
  [98.2, 42.7], // Gansu/Mongolia border
  [104.5, 41.8],
  [111.5, 43.7], // Erlianhot
  [115.8, 45.4],
  [119.5, 46.8],
  [116.2, 48.0],
  [117.6, 49.8], // Hulunbuir
  [120.2, 51.6],
];

export const HAINAN_LONLAT: [number, number][] = [
  [109.8, 20.0],
  [110.9, 19.6],
  [110.5, 18.6],
  [109.5, 18.2],
  [108.7, 18.9],
  [109.1, 19.8],
];

export const TAIWAN_LONLAT: [number, number][] = [
  [121.6, 25.2],
  [121.9, 24.4],
  [121.4, 22.8],
  [120.8, 21.9],
  [120.2, 22.8],
  [120.3, 24.1],
  [121.0, 25.0],
];

/**
 * Stylized interior provincial/regional dividing lines [lon, lat]
 * rendered as delicate light-gold lines hugging China's terrain.
 */
export const CHINA_PROVINCE_LINES_LONLAT: [number, number][][] = [
  // Xinjiang / Tibet / Qinghai / Gansu
  [[78.8, 35.8], [84.5, 36.2], [90.5, 36.4], [95.0, 38.6], [98.2, 42.7]],
  [[90.5, 36.4], [95.6, 33.4], [99.2, 31.8], [98.6, 27.8]],
  [[95.0, 38.6], [99.5, 37.8], [102.6, 37.5], [104.5, 41.8]],
  // Sichuan / Yunnan / Guizhou / Tibet
  [[99.2, 31.8], [102.5, 33.2], [105.8, 32.8], [108.5, 31.5], [106.5, 28.0], [103.5, 27.2], [99.0, 27.8]],
  [[103.5, 27.2], [104.8, 24.2], [105.2, 23.1]],
  [[106.5, 28.0], [109.2, 27.8], [109.4, 24.8], [106.7, 22.0]],
  // Shaanxi / Shanxi / Henan / Hebei / Inner Mongolia
  [[104.5, 37.5], [108.8, 39.2], [111.5, 40.5], [115.8, 42.0], [119.5, 43.2], [122.1, 40.6]],
  [[105.8, 32.8], [108.2, 34.0], [110.5, 34.6], [110.8, 39.0]],
  [[110.5, 34.6], [113.8, 35.8], [114.6, 39.8]],
  [[113.8, 35.8], [116.5, 35.6], [117.9, 39.0]],
  // Northeast Heilongjiang / Jilin / Liaoning
  [[119.5, 46.8], [124.2, 46.2], [129.0, 44.8], [133.2, 45.1]],
  [[122.1, 40.6], [124.8, 42.5], [127.8, 41.4]],
  // Shandong / Jiangsu / Anhui / Henan / Hubei / Hunan / Jiangxi / Zhejiang / Fujian / Guangdong
  [[116.5, 35.6], [119.3, 34.5]],
  [[110.5, 34.6], [112.2, 32.4], [115.6, 32.2], [118.4, 32.6], [121.2, 31.8]],
  [[112.2, 32.4], [108.5, 31.5]],
  [[109.2, 27.8], [112.0, 29.8], [115.6, 29.8], [118.4, 30.2], [121.6, 30.1]],
  [[115.6, 32.2], [115.6, 29.8], [114.2, 25.5], [114.2, 22.3]],
  [[118.4, 30.2], [118.2, 26.8], [116.7, 23.3]],
  [[109.4, 24.8], [111.8, 24.6], [114.2, 25.5]],
  [[118.2, 26.8], [120.5, 27.1]],
];

/** Stylized Yellow River (黄河) waypoints [lon, lat] */
export const YELLOW_RIVER_LONLAT: [number, number][] = [
  [96.5, 34.8],
  [100.8, 35.9],
  [103.8, 36.1],
  [106.5, 38.8],
  [108.6, 40.6],
  [111.2, 39.8],
  [110.5, 36.2],
  [110.3, 34.6],
  [113.6, 34.9],
  [116.8, 36.5],
  [119.0, 37.8],
];

/** Stylized Yangtze River (长江) waypoints [lon, lat] */
export const YANGTZE_RIVER_LONLAT: [number, number][] = [
  [94.2, 33.8],
  [99.2, 28.8],
  [101.8, 26.8],
  [104.6, 28.8],
  [106.6, 29.6],
  [109.6, 31.0],
  [111.3, 30.7],
  [114.3, 30.6],
  [116.2, 29.8],
  [118.7, 32.0],
  [121.6, 31.5],
];

/**
 * Deterministic surface height for China's extruded relief.
 */
export function terrainHeightAtLonLat(lon: number, lat: number): number {
  const basePlate = 0.72;
  const tibetDist = Math.hypot((lon - 88) / 11, (lat - 32.5) / 5.5);
  const tibetBoost = Math.max(0, 1 - tibetDist) * 1.15;

  const centralDist = Math.hypot((lon - 107) / 9, (lat - 34) / 6);
  const centralBoost = Math.max(0, 1 - centralDist) * 0.28;

  const seDist = Math.hypot((lon - 116) / 7, (lat - 26) / 5);
  const seBoost = Math.max(0, 1 - seDist) * 0.16;

  return Number((basePlate + tibetBoost + centralBoost + seBoost).toFixed(3));
}

/**
 * Visual ground height matching the extruded China mainland & Tibetan Plateau meshes.
 */
export function visualGroundY(lon: number, lat: number): number {
  const inTibet = lon >= 78.6 && lon <= 100.0 && lat >= 28.2 && lat <= 36.6;
  return inTibet ? 1.76 : 1.18;
}

/**
 * Deterministic Mulberry32 PRNG for reproducible procedural landscape details.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Smooth 2D value noise in [0, 1].
 */
export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/**
 * Multi-octave FBM noise in [0, 1] for seamless continuous terrain & rock sculpting.
 */
export function fbm2D(x: number, z: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

/**
 * Ray-casting point-in-polygon check in XZ world space.
 */
export function pointInPolygonXZ(x: number, z: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Minimum Euclidean distance from (x, z) to any segment of a closed polygon in XZ.
 */
export function distanceToPolygonEdgeXZ(x: number, z: number, poly: Vec2[]): number {
  let minSq = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j].x;
    const az = poly[j].z;
    const bx = poly[i].x;
    const bz = poly[i].z;
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 1e-8
        ? Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq))
        : 0;
    const px = ax + abx * t;
    const pz = az + abz * t;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/**
 * Minimum distance from (x, z) to a polyline in XZ (used to keep props clear of rivers).
 */
export function distanceToPolylineXZ(x: number, z: number, line: Vec2[]): number {
  let minSq = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const ax = line[i].x;
    const az = line[i].z;
    const bx = line[i + 1].x;
    const bz = line[i + 1].z;
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 1e-8
        ? Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq))
        : 0;
    const px = ax + abx * t;
    const pz = az + abz * t;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/**
 * Computes an elevated 3D parabolic/Catmull-Rom arc between two points on the map.
 */
export function buildArcPoints(
  from: Vec3,
  to: Vec3,
  segments = 48,
  arcHeightMultiplier = 0.34,
): Vec3[] {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  const peakHeight = Math.max(1.3, dist * arcHeightMultiplier);

  const pts: Vec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = from.x + dx * t;
    const z = from.z + dz * t;
    const baseY = from.y + (to.y - from.y) * t;
    const lift = i === 0 || i === segments ? 0 : Math.sin(t * Math.PI) * peakHeight;
    pts.push({ x, y: baseY + lift, z });
  }
  return pts;
}

/**
 * Computes eased animation progress [0, 1] for staggered route drawing.
 */
export function computeStaggeredProgress(
  elapsedSec: number,
  index: number,
  staggerDelaySec = 0.28,
  durationSec = 0.88,
): number {
  const local = (elapsedSec - index * staggerDelaySec) / durationSec;
  if (local <= 0) return 0;
  if (local >= 1) return 1;
  return 1 - Math.pow(1 - local, 3);
}

/**
 * Evaluates a point along a polyline at normalized t in [0, 1].
 */
export function samplePolylineAt(points: Vec3[], t: number): Vec3 {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  if (points.length === 1 || t <= 0) return points[0];
  if (t >= 1) return points[points.length - 1];

  const scaled = t * (points.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = points[idx];
  const b = points[Math.min(idx + 1, points.length - 1)];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    z: a.z + (b.z - a.z) * frac,
  };
}

export interface ScreenLabelInput {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  widthHint?: number;
  heightHint?: number;
  pinned?: boolean;
}

export interface ScreenBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Resolves 2D screen-space overlaps between floating vertical poet cards or poem cards.
 */
export function resolveScreenLabelCollisions(
  items: ScreenLabelInput[],
  defaultWidth = 54,
  defaultHeight = 82,
  bounds?: ScreenBounds,
): Map<string, { x: number; y: number; visible: boolean }> {
  const result = new Map<string, { x: number; y: number; visible: boolean }>();
  const active = items
    .filter((i) => i.visible)
    .map((i) => ({
      ...i,
      x: bounds && !i.pinned ? Math.max(bounds.minX, Math.min(bounds.maxX, i.x)) : i.x,
      y: bounds && !i.pinned ? Math.max(bounds.minY, Math.min(bounds.maxY, i.y)) : i.y,
      w: i.widthHint ?? defaultWidth,
      h: i.heightHint ?? defaultHeight,
      pinned: Boolean(i.pinned),
    }))
    .sort((a, b) => a.x - b.x || a.y - b.y);

  const clampItem = (item: (typeof active)[number]) => {
    if (!bounds || item.pinned) return;
    item.x = Math.max(bounds.minX, Math.min(bounds.maxX, item.x));
    item.y = Math.max(bounds.minY, Math.min(bounds.maxY, item.y));
  };

  for (let pass = 0; pass < 12; pass++) {
    let movedAny = false;
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        const reqDx = (a.w + b.w) * 0.5 + 4;
        const reqDy = (a.h + b.h) * 0.5 + 4;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        if (absDx < reqDx && absDy < reqDy) {
          movedAny = true;
          const overlapX = reqDx - absDx;
          const overlapY = reqDy - absDy;

          // Choose minimum-penetration axis; prefer X on exact tie for tall cards, Y for wide cards
          const preferX =
            Math.abs(overlapX - overlapY) < 0.5
              ? a.h >= a.w
              : overlapX < overlapY;

          // If one card sits near the horizontal edge while vertically offset, nudge vertically instead
          const nearHorizontalEdge =
            bounds &&
            ((a.x <= bounds.minX + 6 || b.x >= bounds.maxX - 6) && absDy >= 10);

          const resolveAxis = (axis: 'x' | 'y') => {
            if (axis === 'x') {
              const dirX = dx >= 0 ? 1 : -1;
              if (a.pinned && !b.pinned) {
                b.x += dirX * overlapX * 1.04;
              } else if (b.pinned && !a.pinned) {
                a.x -= dirX * overlapX * 1.04;
              } else {
                const pushX = overlapX * 0.54;
                a.x -= dirX * pushX;
                b.x += dirX * pushX;
              }
              clampItem(a);
              clampItem(b);
              const remX = reqDx - Math.abs(b.x - a.x);
              if (remX > 0.5) {
                if (!b.pinned && (!bounds || (dirX > 0 ? b.x < bounds.maxX : b.x > bounds.minX))) {
                  b.x += dirX * remX;
                } else if (!a.pinned && (!bounds || (dirX > 0 ? a.x > bounds.minX : a.x < bounds.maxX))) {
                  a.x -= dirX * remX;
                }
              }
            } else {
              const dirY = dy >= 0 ? 1 : -1;
              if (a.pinned && !b.pinned) {
                b.y += dirY * overlapY * 1.04;
              } else if (b.pinned && !a.pinned) {
                a.y -= dirY * overlapY * 1.04;
              } else {
                const pushY = overlapY * 0.54;
                a.y -= dirY * pushY;
                b.y += dirY * pushY;
              }
              clampItem(a);
              clampItem(b);
              const remY = reqDy - Math.abs(b.y - a.y);
              if (remY > 0.5) {
                if (!b.pinned && (!bounds || (dirY > 0 ? b.y < bounds.maxY : b.y > bounds.minY))) {
                  b.y += dirY * remY;
                } else if (!a.pinned && (!bounds || (dirY > 0 ? a.y > bounds.minY : a.y < bounds.maxY))) {
                  a.y -= dirY * remY;
                }
              }
            }
            clampItem(a);
            clampItem(b);
          };

          if (preferX && !nearHorizontalEdge) {
            resolveAxis('x');
            // Boundary fallback: if still overlapping after edge clamp, also separate vertically
            if (Math.abs(b.x - a.x) < reqDx - 1 && Math.abs(b.y - a.y) < reqDy - 1) {
              const remY = reqDy - Math.abs(b.y - a.y);
              const dirY = b.y >= a.y ? 1 : -1;
              if (a.pinned && !b.pinned) {
                b.y += dirY * remY * 1.02;
              } else if (b.pinned && !a.pinned) {
                a.y -= dirY * remY * 1.02;
              } else {
                a.y -= dirY * remY * 0.52;
                b.y += dirY * remY * 0.52;
              }
              clampItem(a);
              clampItem(b);
            }
          } else {
            resolveAxis('y');
            if (Math.abs(b.x - a.x) < reqDx - 1 && Math.abs(b.y - a.y) < reqDy - 1) {
              const remX = reqDx - Math.abs(b.x - a.x);
              const dirX = b.x >= a.x ? 1 : -1;
              if (a.pinned && !b.pinned) {
                b.x += dirX * remX * 1.02;
              } else if (b.pinned && !a.pinned) {
                a.x -= dirX * remX * 1.02;
              } else {
                a.x -= dirX * remX * 0.52;
                b.x += dirX * remX * 0.52;
              }
              clampItem(a);
              clampItem(b);
            }
          }
        }
      }
    }
    if (!movedAny) break;
  }

  for (const item of items) {
    if (!item.visible) {
      result.set(item.id, { x: item.x, y: item.y, visible: false });
    }
  }
  for (const adj of active) {
    clampItem(adj);
    result.set(adj.id, { x: adj.x, y: adj.y, visible: true });
  }
  return result;
}

export interface OverviewLabelCandidate {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  priority: number;
  pinned?: boolean;
}

export type LabelDisplayMode = 'card' | 'dot' | 'hidden';

/**
 * Adaptive LOD for panoramic "All Dynasties" mode: promotes non-overlapping priority
 * poets to full vertical name cards and gracefully collapses dense neighbors to clickable dots.
 */
export function declutterOverviewLabels(
  items: OverviewLabelCandidate[],
  cardWidth = 34,
  cardHeight = 72,
): Map<string, LabelDisplayMode> {
  const modes = new Map<string, LabelDisplayMode>();
  const sorted = items
    .filter((i) => i.visible)
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.priority - a.priority;
    });

  const placedCards: OverviewLabelCandidate[] = [];
  const placedDots: OverviewLabelCandidate[] = [];

  for (const item of sorted) {
    const hitsCard = placedCards.some(
      (c) => Math.abs(c.x - item.x) < cardWidth + 4 && Math.abs(c.y - item.y) < cardHeight * 0.72,
    );
    if (!hitsCard || item.pinned) {
      placedCards.push(item);
      modes.set(item.id, 'card');
    } else {
      const hitsDot =
        placedCards.some((c) => Math.hypot(c.x - item.x, c.y - item.y) < 16) ||
        placedDots.some((d) => Math.hypot(d.x - item.x, d.y - item.y) < 13);
      if (hitsDot) {
        modes.set(item.id, 'hidden');
      } else {
        placedDots.push(item);
        modes.set(item.id, 'dot');
      }
    }
  }

  for (const item of items) {
    if (!item.visible) {
      modes.set(item.id, 'hidden');
    }
  }
  return modes;
}

