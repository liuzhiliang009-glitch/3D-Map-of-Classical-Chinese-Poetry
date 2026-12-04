import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DYNASTY_ID,
  DYNASTY_TIMELINE,
  POETS,
  filterPoetsByDynasty,
  getDynastyCounts,
} from '../data/poetryData';
import { getQualityProfile } from '../three/theme';
import {
  CHINA_BOUNDS,
  CHINA_MAINLAND_LONLAT,
  HAINAN_LONLAT,
  TAIWAN_LONLAT,
  buildArcPoints,
  computeStaggeredProgress,
  declutterOverviewLabels,
  distanceToPolylineXZ,
  fbm2D,
  lonLatToMapXZ,
  pointInPolygonXZ,
  resolveScreenLabelCollisions,
  samplePolylineAt,
  terrainHeightAtLonLat,
} from './mapGeometry';

test('resolveScreenLabelCollisions separates horizontal poem labels vertically', () => {
  const out = resolveScreenLabelCollisions(
    [
      { id: 'a', x: 200, y: 300, visible: true, widthHint: 100, heightHint: 30 },
      { id: 'b', x: 210, y: 304, visible: true, widthHint: 100, heightHint: 30 },
      { id: 'c', x: 215, y: 308, visible: true, widthHint: 120, heightHint: 30 },
    ],
    100,
    30,
  );
  const a = out.get('a')!;
  const b = out.get('b')!;
  const c = out.get('c')!;
  assert.ok(Math.abs(b.y - a.y) >= 27, 'a and b must be separated vertically');
  assert.ok(Math.abs(c.y - b.y) >= 27, 'b and c must be separated vertically');
});

test('resolveScreenLabelCollisions separates tall vertical poet nameplates horizontally and clamps bounds', () => {
  const out = resolveScreenLabelCollisions(
    [
      { id: 'p1', x: 20, y: 260, visible: true, widthHint: 44, heightHint: 84 },
      { id: 'p2', x: 25, y: 265, visible: true, widthHint: 44, heightHint: 84 },
    ],
    44,
    84,
    { minX: 24, maxX: 390, minY: 80, maxY: 760 },
  );
  const p1 = out.get('p1')!;
  const p2 = out.get('p2')!;
  assert.ok(p1.x >= 24 && p2.x <= 390, 'clamped inside stage bounds');
  assert.ok(Math.abs(p2.x - p1.x) >= 40, 'vertical poet cards must separate horizontally');
});

test('resolveScreenLabelCollisions keeps pinned label centered while moving neighbors', () => {
  const out = resolveScreenLabelCollisions(
    [
      { id: 'center', x: 210, y: 450, visible: true, widthHint: 44, heightHint: 84, pinned: true },
      { id: 'neighbor', x: 205, y: 452, visible: true, widthHint: 44, heightHint: 84 },
    ],
    44,
    84,
  );
  const center = out.get('center')!;
  const neighbor = out.get('neighbor')!;
  assert.equal(center.x, 210);
  assert.ok(Math.abs(neighbor.x - center.x) >= 48);
});

test('resolveScreenLabelCollisions separates coastal clusters near maxX without overlapping', () => {
  const cluster = [
    { id: 'fanzhongyan', x: 356, y: 405, visible: true, widthHint: 33, heightHint: 84 },
    { id: 'qinguan', x: 386, y: 392, visible: true, widthHint: 33, heightHint: 70 },
    { id: 'yanshu', x: 378, y: 452, visible: true, widthHint: 33, heightHint: 70 },
    { id: 'liuyong', x: 382, y: 472, visible: true, widthHint: 33, heightHint: 70 },
  ];
  const out = resolveScreenLabelCollisions(cluster, 33, 70, {
    minX: 22,
    maxX: 398,
    minY: 86,
    maxY: 750,
  });

  const resolved = cluster.map((c) => ({
    ...c,
    ...out.get(c.id)!,
  }));
  for (let i = 0; i < resolved.length; i++) {
    assert.ok(resolved[i].x >= 22 && resolved[i].x <= 398);
    assert.ok(resolved[i].y >= 86 && resolved[i].y <= 750);
    for (let j = i + 1; j < resolved.length; j++) {
      const a = resolved[i];
      const b = resolved[j];
      const sepX = Math.abs(a.x - b.x) >= (a.widthHint + b.widthHint) * 0.5;
      const sepY = Math.abs(a.y - b.y) >= (a.heightHint + b.heightHint) * 0.5;
      assert.ok(sepX || sepY, `${a.id} and ${b.id} still overlap`);
    }
  }
});

test('declutterOverviewLabels promotes highest priority labels to cards and collapses crowded neighbors', () => {
  const modes = declutterOverviewLabels([
    { id: 'top', x: 200, y: 300, visible: true, priority: 10 },
    { id: 'overlap', x: 204, y: 305, visible: true, priority: 2 },
    { id: 'nearby', x: 218, y: 325, visible: true, priority: 3 },
    { id: 'far', x: 310, y: 300, visible: true, priority: 5 },
  ]);
  assert.equal(modes.get('top'), 'card');
  assert.equal(modes.get('far'), 'card');
  assert.equal(modes.get('overlap'), 'hidden');
  assert.equal(modes.get('nearby'), 'dot');
});

test('lonLatToMapXZ preserves geographic orientation and stays inside world bounds', () => {
  const chengdu = lonLatToMapXZ(104.06, 30.67);
  const shaoxing = lonLatToMapXZ(120.58, 30.00);
  const harbin = lonLatToMapXZ(126.63, 45.75);

  assert.ok(shaoxing.x > chengdu.x, 'Shaoxing must be east (+X) of Chengdu');
  assert.ok(harbin.z < shaoxing.z, 'Harbin must be north (-Z) of Shaoxing');

  for (const [lon, lat] of CHINA_MAINLAND_LONLAT) {
    const pt = lonLatToMapXZ(lon, lat);
    assert.ok(
      Math.abs(pt.x) <= CHINA_BOUNDS.worldWidth / 2 + 1,
      `x=${pt.x} out of bounds for [${lon}, ${lat}]`,
    );
    assert.ok(
      Math.abs(pt.z) <= CHINA_BOUNDS.worldDepth / 2 + 1,
      `z=${pt.z} out of bounds for [${lon}, ${lat}]`,
    );
  }
});

test('China landmass polygons and spatial helpers behave deterministically', () => {
  assert.ok(CHINA_MAINLAND_LONLAT.length >= 40);
  assert.ok(HAINAN_LONLAT.length >= 5);
  assert.ok(TAIWAN_LONLAT.length >= 5);

  const mainlandXZ = CHINA_MAINLAND_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));
  const xian = lonLatToMapXZ(108.94, 34.26);
  const pacific = lonLatToMapXZ(132.0, 22.0);
  assert.equal(pointInPolygonXZ(xian.x, xian.z, mainlandXZ), true);
  assert.equal(pointInPolygonXZ(pacific.x, pacific.z, mainlandXZ), false);

  const riverDist = distanceToPolylineXZ(0, 0, [
    { x: -5, z: 0 },
    { x: 5, z: 0 },
  ]);
  assert.equal(riverDist, 0);

  const n1 = fbm2D(3.14, -2.71, 3);
  const n2 = fbm2D(3.14, -2.71, 3);
  assert.equal(n1, n2);
  assert.ok(n1 >= 0 && n1 <= 1);
});

test('terrainHeightAtLonLat elevates western plateau above eastern plains', () => {
  const tibet = terrainHeightAtLonLat(88.0, 32.0);
  const jiangnan = terrainHeightAtLonLat(120.5, 30.2);
  assert.ok(tibet > jiangnan + 0.5, 'Tibetan plateau must be noticeably higher than Jiangnan');
});

test('buildArcPoints & samplePolylineAt produce smooth lifted 3D curves', () => {
  const from = { x: -4, y: 1, z: 2 };
  const to = { x: 6, y: 0.8, z: -1 };
  const pts = buildArcPoints(from, to, 40, 0.3);

  assert.equal(pts.length, 41);
  assert.deepEqual(pts[0], from);
  assert.deepEqual(pts[pts.length - 1], to);

  const mid = samplePolylineAt(pts, 0.5);
  assert.ok(mid.y > Math.max(from.y, to.y) + 1.0, 'Arc midpoint must rise cleanly above endpoints');
});

test('computeStaggeredProgress clamps cleanly and respects stagger order', () => {
  assert.equal(computeStaggeredProgress(0, 0), 0);
  assert.equal(computeStaggeredProgress(0.1, 1, 0.25, 0.8), 0);
  const p0 = computeStaggeredProgress(0.5, 0, 0.25, 0.8);
  const p1 = computeStaggeredProgress(0.5, 1, 0.25, 0.8);
  assert.ok(p0 > p1, 'Earlier route index should lead staggered progress');
  assert.equal(computeStaggeredProgress(5, 2, 0.25, 0.8), 1);
});

test('getQualityProfile caps DPR <= 1.5 and forces lightweight settings on Software WebGL', () => {
  const sw = getQualityProfile('high', true);
  assert.equal(sw.maxPixelRatio, 1);
  assert.equal(sw.enableShadows, false);

  const hwHigh = getQualityProfile('high', false);
  assert.ok(hwHigh.maxPixelRatio <= 1.5);
  assert.equal(hwHigh.enableShadows, true);

  const hwLow = getQualityProfile('low', false);
  assert.equal(hwLow.enableShadows, false);
  assert.equal(hwLow.enableClouds, false);
});

test('poetry dataset covers Primary/Middle/High school poets chronologically inside China landmass', () => {
  assert.ok(POETS.length >= 50, `Expected >= 50 poets, got ${POETS.length}`);
  const dynastyIds = new Set(DYNASTY_TIMELINE.map((d) => d.id));
  const coveredDynasties = new Set<string>();
  const coveredLevels = new Set<string>();
  const ids = new Set<string>();
  const mainlandXZ = CHINA_MAINLAND_LONLAT.map(([lon, lat]) => lonLatToMapXZ(lon, lat));

  for (const poet of POETS) {
    assert.ok(!ids.has(poet.id), `Duplicate poet id: ${poet.id}`);
    ids.add(poet.id);
    assert.ok(dynastyIds.has(poet.dynastyId), `Invalid dynastyId for ${poet.name}`);
    coveredDynasties.add(poet.dynastyId);
    poet.schoolLevels.forEach((lvl) => coveredLevels.add(lvl));

    assert.ok(poet.name.length >= 2);
    assert.ok(poet.biography.length >= 2);
    assert.ok(poet.poems.length >= 2, `${poet.name} must have >= 2 poems`);

    const birthXZ = lonLatToMapXZ(poet.birthCoords[0], poet.birthCoords[1]);
    assert.ok(
      pointInPolygonXZ(birthXZ.x, birthXZ.z, mainlandXZ),
      `${poet.name} birthplace [${poet.birthCoords}] must be inside mainland China`,
    );

    for (const poem of poet.poems) {
      assert.ok(poem.title.length > 0);
      assert.ok(poem.lines.length >= 2);
      assert.ok(poem.coords[0] >= 73 && poem.coords[0] <= 135);
      assert.ok(poem.coords[1] >= 18 && poem.coords[1] <= 54);
    }
  }

  for (const d of DYNASTY_TIMELINE) {
    assert.ok(coveredDynasties.has(d.id), `Dynasty ${d.label} has no poets`);
  }
  assert.ok(coveredLevels.has('小学'));
  assert.ok(coveredLevels.has('初中'));
  assert.ok(coveredLevels.has('高中'));
});

test('dynasty timeline filtering & same-dynasty 3D city separation hold', () => {
  assert.equal(DEFAULT_DYNASTY_ID, 'chutang_shengtang');
  const counts = getDynastyCounts(POETS);
  const sum = DYNASTY_TIMELINE.reduce((acc, d) => acc + counts[d.id], 0);
  assert.equal(sum, POETS.length);
  assert.equal(filterPoetsByDynasty(POETS, DEFAULT_DYNASTY_ID).length, counts.chutang_shengtang);
  assert.ok(counts.chutang_shengtang >= 10);

  for (const d of DYNASTY_TIMELINE) {
    const group = filterPoetsByDynasty(POETS, d.id);
    assert.equal(group.length, counts[d.id]);
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = lonLatToMapXZ(group[i].birthCoords[0], group[i].birthCoords[1]);
        const b = lonLatToMapXZ(group[j].birthCoords[0], group[j].birthCoords[1]);
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(
          dist >= 0.42,
          `${d.label}: ${group[i].name} and ${group[j].name} too close (${dist.toFixed(2)})`,
        );
      }
    }
  }
});


