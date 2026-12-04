import { EARLY_POETS } from './poetsEarly';
import { TANG_POETS } from './poetsTang';
import { LATER_POETS } from './poetsSongYuanMingQing';
import { DYNASTY_TIMELINE, DynastyId, DynastyPeriod, Poem, Poet, SchoolLevel } from './types';

export type { DynastyId, DynastyPeriod, Poem, Poet, SchoolLevel };
export { DYNASTY_TIMELINE };

const DYNASTY_ORDER = new Map(DYNASTY_TIMELINE.map((d) => [d.id, d.order]));

/**
 * All curriculum poets across Primary, Middle, and High School,
 * ordered chronologically by dynasty timeline and birth year.
 */
export const POETS: Poet[] = [...EARLY_POETS, ...TANG_POETS, ...LATER_POETS].sort((a, b) => {
  const oa = DYNASTY_ORDER.get(a.dynastyId) ?? 99;
  const ob = DYNASTY_ORDER.get(b.dynastyId) ?? 99;
  if (oa !== ob) return oa - ob;
  return a.birthYear - b.birthYear;
});

/**
 * Iconic poets prioritized when rendering the panoramic "All Dynasties" overview.
 */
export const OVERVIEW_PRIORITY_IDS = new Set<string>([
  'quyuan',
  'caocao',
  'taoyuanming',
  'libai',
  'dufu',
  'wangwei',
  'wangzhihuan',
  'zhangjiuling',
  'hezhizhang',
  'censhen',
  'baijuyi',
  'liuyuxi',
  'liuzongyuan',
  'dumu',
  'lishangyin',
  'liyu',
  'sushi',
  'liqingzhao',
  'fanzhongyan',
  'wanganshi',
  'luyou',
  'xinqiji',
  'wentianxiang',
  'mazhiyuan',
  'zhangyanghao',
  'yuqian',
  'nalanxingde',
  'gongzizhen',
]);

export const DEFAULT_DYNASTY_ID: DynastyId = 'chutang_shengtang';

export function filterPoetsByDynasty(poets: Poet[], dynastyId: DynastyId): Poet[] {
  return poets.filter((p) => p.dynastyId === dynastyId);
}

export function getDynastyCounts(poets: Poet[]): Record<DynastyId, number> {
  const counts: Record<DynastyId, number> = {
    xianqin_han: 0,
    weijin: 0,
    chutang_shengtang: 0,
    zhongwantang: 0,
    wudai: 0,
    beisong: 0,
    nansong: 0,
    yuan: 0,
    mingqing: 0,
  };
  for (const p of poets) {
    counts[p.dynastyId] = (counts[p.dynastyId] ?? 0) + 1;
  }
  return counts;
}

export function getDynastyMeta(dynastyId: DynastyId): DynastyPeriod {
  return DYNASTY_TIMELINE.find((d) => d.id === dynastyId) ?? DYNASTY_TIMELINE[0];
}
