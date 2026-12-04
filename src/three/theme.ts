export type QualityTier = 'high' | 'medium' | 'low';

export const THEME = {
  brandName: '51古诗词 · 诗词山河',
  terrain: {
    youngGrass: '#B8E65A',
    meadowGreen: '#8DD34C',
    emeraldGreen: '#59B94E',
    deepGreen: '#329B65',
    plainGold: '#F4DF83',
    sandEarth: '#E8C779',
    shadowGreen: '#518C55',
    provinceBorder: '#F5E7B2',
  },
  mountains: {
    peakLightGreen: '#91CF68',
    bodyMain: '#46AA83',
    bodyDark: '#287C75',
    shadowBlue: '#4269A3',
    rockPurple: '#8279BD',
    snowWhite: '#F4FAFF',
    snowShadow: '#A3C3EB',
  },
  cliffs: {
    topGrass: '#83CF42',
    midTealRock: '#39A984',
    lowerDeepGreen: '#287E77',
    bottomBluePurple: '#7778B9',
  },
  water: {
    deepSea: '#087DD5',
    oceanMain: '#12A9E7',
    shallowSea: '#34D3EE',
    riverCore: '#39DDF5',
    waterHighlight: '#B1F6FF',
  },
  architecture: {
    glazedBlueTile: '#2464C7',
    deepBlueTile: '#183D92',
    goldenEaves: '#FFC13D',
    redPillar: '#BF4226',
    creamWall: '#DCC69D',
    wallShadow: '#9D907C',
  },
  vegetation: {
    canopyBright: '#A0D83C',
    canopyMain: '#52B539',
    canopyDeep: '#247D42',
    trunkBrown: '#98602B',
    peachPink: '#FF95C1',
    peachBright: '#FFD0E3',
  },
  lighting: {
    hemiSky: '#DDF2FF',
    hemiGround: '#78905D',
    hemiIntensity: 1.0,
    keyColor: '#FFF1D5',
    keyIntensity: 1.85,
    ambientColor: '#CBE7F8',
    ambientIntensity: 0.22,
    exposure: 0.98,
  },
  ui: {
    tangBorder: '#E58E26',
    tangBg: '#F49D37',
    songBorder: '#2468C9',
    songBg: '#2F79DF',
    paperBg: '#FFFDF6',
    workLineGold: '#FFB938',
    workLineCyan: '#29E3C6',
    workLineRed: '#FF2A2A',
  },
} as const;

export interface QualityProfile {
  tier: QualityTier;
  maxPixelRatio: number;
  enableShadows: boolean;
  shadowMapSize: number;
  enableWaterShaderAnim: boolean;
  enableClouds: boolean;
  enableWindSway: boolean;
  enablePetals: boolean;
  grassCount: number;
  flowerCount: number;
  rockCount: number;
  treeDensity: number;
}

export function getQualityProfile(
  tier: QualityTier,
  isSoftwareGl: boolean,
): QualityProfile {
  if (isSoftwareGl) {
    return {
      tier: 'medium',
      maxPixelRatio: 1,
      enableShadows: false,
      shadowMapSize: 512,
      enableWaterShaderAnim: false,
      enableClouds: true,
      enableWindSway: false,
      enablePetals: false,
      grassCount: 180,
      flowerCount: 90,
      rockCount: 28,
      treeDensity: 1,
    };
  }
  if (tier === 'low') {
    return {
      tier: 'low',
      maxPixelRatio: 1.25,
      enableShadows: false,
      shadowMapSize: 512,
      enableWaterShaderAnim: false,
      enableClouds: false,
      enableWindSway: false,
      enablePetals: false,
      grassCount: 60,
      flowerCount: 0,
      rockCount: 16,
      treeDensity: 0.6,
    };
  }
  if (tier === 'medium') {
    return {
      tier: 'medium',
      maxPixelRatio: 1.5,
      enableShadows: true,
      shadowMapSize: 1024,
      enableWaterShaderAnim: true,
      enableClouds: true,
      enableWindSway: false,
      enablePetals: false,
      grassCount: 160,
      flowerCount: 75,
      rockCount: 28,
      treeDensity: 0.85,
    };
  }
  return {
    tier: 'high',
    maxPixelRatio: 1.5,
    enableShadows: true,
    shadowMapSize: 2048,
    enableWaterShaderAnim: true,
    enableClouds: true,
    enableWindSway: true,
    enablePetals: true,
    grassCount: 260,
    flowerCount: 120,
    rockCount: 38,
    treeDensity: 1,
  };
}

/**
 * Reserved local GLB asset paths for future external model overrides.
 * Procedural generators are used seamlessly whenever GLB assets are absent.
 */
export const OPTIONAL_GLB_ASSETS = {
  mountain: 'assets/models/mountain.glb',
  snowMountain: 'assets/models/snow_mountain.glb',
  pineTree: 'assets/models/pine_tree.glb',
  peachTree: 'assets/models/peach_tree.glb',
  ancientCityTang: 'assets/models/ancient_city_tang.glb',
  ancientCitySong: 'assets/models/ancient_city_song.glb',
  pavilion: 'assets/models/pavilion.glb',
  rock: 'assets/models/rock.glb',
} as const;
