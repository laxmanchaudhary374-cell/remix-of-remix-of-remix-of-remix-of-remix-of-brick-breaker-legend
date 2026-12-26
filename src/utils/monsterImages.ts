// The 15 boss artworks used for monster (every 10th) levels.

import crystalSkull from '@/assets/monsters/crystal-skull.jpg';
import hornedDemon from '@/assets/monsters/horned-demon.webp';
import stoneGolem from '@/assets/monsters/stone-golem.webp';
import voidDragon from '@/assets/monsters/void-dragon.webp';
import cyclops from '@/assets/monsters/cyclops.webp';
import cosmicSkull from '@/assets/monsters/cosmic-skull.jpg';
import goldenSkull from '@/assets/monsters/golden-skull.webp';
import lavaSkull from '@/assets/monsters/lava-skull.webp';
import crystalSkull2 from '@/assets/monsters/crystal-skull-2.webp';
import stoneHornedDemon from '@/assets/monsters/stone-horned-demon.webp';
import lavaDragon from '@/assets/monsters/lava-dragon.webp';
import grinningGolem from '@/assets/monsters/grinning-golem.webp';
import iceGolem from '@/assets/monsters/ice-golem.webp';
import goldenDragon from '@/assets/monsters/golden-dragon.webp';
import cyanSkull from '@/assets/monsters/cyan-skull.webp';
import monsterDragon from '@/assets/monster_dragon.png';
import monsterSpider from '@/assets/monster_spider.png';
import monsterCruiser from '@/assets/monster_cruiser.png';
import monsterSkull from '@/assets/monster_skull.png';
import monsterJelly from '@/assets/monster_jelly.png';
import monsterPurple from '@/assets/monster_purple.png';
import monsterMech from '@/assets/monster_mech.png';
import monsterRing from '@/assets/monster_ring.png';
import monsterBat from '@/assets/monster_bat.png';
import monsterLord from '@/assets/monster_lord.png';
import monsterSilver from '@/assets/monster_silver.png';
import monsterCrab from '@/assets/monster_crab.png';

export interface MonsterArt {
  name: string;
  url: string;
}

export const MONSTER_ART: MonsterArt[] = [
  { name: 'CRYSTAL SKULL', url: crystalSkull },
  { name: 'HORNED DEMON', url: hornedDemon },
  { name: 'STONE GOLEM', url: stoneGolem },
  { name: 'VOID DRAGON', url: voidDragon },
  { name: 'CYCLOPS', url: cyclops },
  { name: 'COSMIC REAPER', url: cosmicSkull },
  { name: 'GOLDEN SKULL', url: goldenSkull },
  { name: 'LAVA SKULL', url: lavaSkull },
  { name: 'CRYSTAL WRAITH', url: crystalSkull2 },
  { name: 'STONE TITAN', url: stoneHornedDemon },
  { name: 'MAGMA DRAKE', url: lavaDragon },
  { name: 'GRINNING GOLEM', url: grinningGolem },
  { name: 'FROST GOLEM', url: iceGolem },
  { name: 'GOLDEN DRAGON', url: goldenDragon },
  { name: 'VOID SKULL', url: cyanSkull },
  { name: 'VOID DRAKE', url: monsterDragon },
  { name: 'STAR SPIDER', url: monsterSpider },
  { name: 'IRON CRUISER', url: monsterCruiser },
  { name: 'ASH SKULL', url: monsterSkull },
  { name: 'ABYSS JELLY', url: monsterJelly },
  { name: 'VIOLET REAPER', url: monsterPurple },
  { name: 'CORE SENTINEL', url: monsterMech },
  { name: 'HALO STATION', url: monsterRing },
  { name: 'NIGHT BAT', url: monsterBat },
  { name: 'CRIMSON LORD', url: monsterLord },
  { name: 'SILVER FANG', url: monsterSilver },
  { name: 'CLAW TITAN', url: monsterCrab },
];

const monsterIndexForLevel = (level: number): number => {
  const slot = Math.floor(level / 10); // 1, 2, 3 … one monster level per slot
  let h = (slot * 2654435761) >>> 0;   // deterministic hash → random-looking, stable per level
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) % MONSTER_ART.length;
};

export const getMonsterArt = (level: number): MonsterArt =>
  MONSTER_ART[monsterIndexForLevel(level)];

const cache = new Map<string, HTMLImageElement>();

export const getMonsterImage = (level: number): HTMLImageElement => {
  const { url } = getMonsterArt(level);
  let img = cache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    cache.set(url, img);
  }
  return img;
};

/** Preload every boss artwork so monster levels never start blank. */
export const preloadMonsterImages = (): void => {
  MONSTER_ART.forEach(({ url }) => {
    if (cache.has(url)) return;
    const img = new Image();
    img.src = url;
    cache.set(url, img);
  });
};
