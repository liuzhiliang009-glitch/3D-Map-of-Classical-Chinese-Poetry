export type SchoolLevel = '小学' | '初中' | '高中';

export type DynastyId =
  | 'xianqin_han'
  | 'weijin'
  | 'chutang_shengtang'
  | 'zhongwantang'
  | 'wudai'
  | 'beisong'
  | 'nansong'
  | 'yuan'
  | 'mingqing';

export interface DynastyPeriod {
  id: DynastyId;
  label: string;
  shortLabel: string;
  eraYears: string;
  accentHex: string;
  order: number;
}

export interface Poem {
  id: string;
  title: string;
  locationName: string;
  /** [longitude, latitude] */
  coords: [number, number];
  yearOrPeriod: string;
  schoolLevel: SchoolLevel;
  lines: string[];
  note: string;
}

export interface Poet {
  id: string;
  name: string;
  courtesyName: string;
  titleTag: string;
  dynasty: string;
  dynastyId: DynastyId;
  birthYear: number;
  lifespan: string;
  birthplaceName: string;
  /** [longitude, latitude] */
  birthCoords: [number, number];
  /** Distinct theme color for markers & animated route arcs */
  accentHex: string;
  schoolLevels: SchoolLevel[];
  biography: string[];
  poems: Poem[];
}

export const DYNASTY_TIMELINE: DynastyPeriod[] = [
  {
    id: 'xianqin_han',
    label: '先秦两汉',
    shortLabel: '秦汉',
    eraYears: '前340—220',
    accentHex: '#8B5A2B',
    order: 1,
  },
  {
    id: 'weijin',
    label: '魏晋南北朝',
    shortLabel: '魏晋',
    eraYears: '220—589',
    accentHex: '#3E7A72',
    order: 2,
  },
  {
    id: 'chutang_shengtang',
    label: '初盛唐',
    shortLabel: '盛唐',
    eraYears: '618—765',
    accentHex: '#E07D22',
    order: 3,
  },
  {
    id: 'zhongwantang',
    label: '中晚唐',
    shortLabel: '晚唐',
    eraYears: '766—907',
    accentHex: '#C85B2D',
    order: 4,
  },
  {
    id: 'wudai',
    label: '五代十国',
    shortLabel: '五代',
    eraYears: '907—979',
    accentHex: '#7A528C',
    order: 5,
  },
  {
    id: 'beisong',
    label: '北宋',
    shortLabel: '北宋',
    eraYears: '960—1127',
    accentHex: '#2468C9',
    order: 6,
  },
  {
    id: 'nansong',
    label: '南宋',
    shortLabel: '南宋',
    eraYears: '1127—1279',
    accentHex: '#2F5FA8',
    order: 7,
  },
  {
    id: 'yuan',
    label: '元代',
    shortLabel: '元',
    eraYears: '1271—1368',
    accentHex: '#2E8057',
    order: 8,
  },
  {
    id: 'mingqing',
    label: '明清',
    shortLabel: '明清',
    eraYears: '1368—1911',
    accentHex: '#B63A3A',
    order: 9,
  },
];
