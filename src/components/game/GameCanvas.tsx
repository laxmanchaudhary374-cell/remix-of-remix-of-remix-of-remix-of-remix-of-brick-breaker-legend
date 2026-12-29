import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Ball, Brick, Paddle, PowerUp, Particle, GameState, Laser, Coin, Explosion, Plane, LevelCoin } from '@/types/game';
import { useGameLoop } from '@/hooks/useGameLoop';
import { levels } from '@/utils/levels/index';
import { getDeviceDpr, isLowQuality, isLowRamDevice } from '@/utils/deviceProfile';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  PADDLE_WIDTH,
  PADDLE_HEIGHT,
  BALL_RADIUS,
  generateId,
  checkBallPaddleCollision,
  checkBallBrickCollision,
  checkLaserBrickCollision,
  calculateBounceAngle,
  getBrickColor,
  shouldDropPowerUp,
  createPowerUp,
  getPowerUpColor,
  isNegativePowerUp,
  createCoin,
  createExplosion,
  getBricksInExplosionRadius,
  getChainedBricks,
  canCompleteLevelAfterBrickClear,
  updateMovingBricks,
    applyRowColors,
} from '@/utils/gameUtils';
import { drawPremiumBrick, drawPremiumPaddle, drawPremiumBall } from '@/utils/brickRenderer';
import { drawBulletSprite } from '@/utils/bulletRenderer';
import { drawRescueCage } from '@/RescueCage';
import {
  isMonsterLevel, getMonsterName, getMonsterSpeed,
  MONSTER_COLS, MONSTER_ROWS, MONSTER_BRICK_WIDTH, MONSTER_BRICK_HEIGHT,
  MONSTER_START_X, MONSTER_START_Y, MONSTER_BODY_WIDTH, MONSTER_BODY_HEIGHT,
} from '@/utils/monsterLevels';
import { getMonsterImage, preloadMonsterImages } from '@/utils/monsterImages';
import { getHelperLevel, getHelperStats } from '@/utils/helperUpgrade';

interface Rock {
  id: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  vx: number;
  vy: number;
  sprite: number;
  rotation: number;
}

interface Robot {
  id: string;
  x: number;
  y: number;
  big: boolean;
  hp: number;
  maxHp: number;
  vx: number;
  vy: number;
  sprite: number;
  lastShot: number;
  hitFlash: number;
  lastHit: number;
}

interface Drone {
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  vx: number;
  vy: number;
  sprite: number;
  lastShot: number;
  hitFlash: number;
  lastHit: number;
}

interface HelperShot {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

interface Portal {
  ax: number; ay: number;
  bx: number; by: number;
  radius: number;
  cooldownUntil: number;
}

// Brick entrance animation: bricks fall in and settle before play starts
const ENTRANCE_MS = 1300;
const BULLET_THEMES = [
  { core: '#eaffff', mid: '#00dfff', glow: '#00eaff' },
  { core: '#fff6cc', mid: '#ff8a00', glow: '#ffb300' },
  { core: '#ffe6f7', mid: '#ff3ea5', glow: '#ff6ec7' },
  { core: '#e9ffe9', mid: '#00d95f', glow: '#39ff88' },
  { core: '#efe6ff', mid: '#6b2dff', glow: '#9b5cff' },
];
const getBulletTheme = (level: number) =>
  BULLET_THEMES[Math.max(0, level - 1) % BULLET_THEMES.length];

const getDifficultyTier = (level: number) => Math.floor((level - 1) / 25);

const filterBricksByMonsterShape = (bricks: Brick[], img: HTMLImageElement): Brick[] => {
  if (!img.complete || img.naturalWidth === 0) return bricks;

  const off = document.createElement('canvas');
  off.width = img.naturalWidth;
  off.height = img.naturalHeight;
  const c = off.getContext('2d');
  if (!c) return bricks;

  let data: Uint8ClampedArray;
  try {
    c.drawImage(img, 0, 0);
    data = c.getImageData(0, 0, off.width, off.height).data;
  } catch {
    return bricks;
  }

  const cw = off.width / MONSTER_COLS;
  const ch = off.height / MONSTER_ROWS;

  return bricks.filter(b => {
    const col = Math.round((b.x - MONSTER_START_X) / MONSTER_BRICK_WIDTH);
    const row = Math.round((b.y - MONSTER_START_Y) / MONSTER_BRICK_HEIGHT);
    if (col < 0 || row < 0 || col >= MONSTER_COLS || row >= MONSTER_ROWS) return true;

    let opaque = 0;
    for (let sy = 0; sy < 4; sy++) {
      for (let sx = 0; sx < 4; sx++) {
        const px = Math.floor((col + (sx + 0.5) / 4) * cw);
        const py = Math.floor((row + (sy + 0.5) / 4) * ch);
        const a = data[(py * off.width + px) * 4 + 3];
        if (a > 40) opaque++;
      }
    }
    return opaque / 16 > 0.35;
  });
};

const redTintCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
const getRedTint = (img: HTMLImageElement): HTMLCanvasElement | null => {
  const cached = redTintCache.get(img);
  if (cached) return cached;
  if (!img.complete || img.naturalWidth === 0) return null;

  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,40,40,0.75)';
    g.fillRect(0, 0, c.width, c.height);
    redTintCache.set(img, c);
    return c;
  } catch {
    return null;
  }
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const LOW_RAM = isLowRamDevice();

// Haptics: ONLY Big Ball vibrates (0.20 second = 200ms)
// Normal ball = no vibration
let lastVibrateAt = 0;
let isBigBallActive = false;
const impactVibrate = (ballRadius: number) => {
  if (!isBigBallActive && ballRadius <= BALL_RADIUS * 1.25) return;
  const now = performance.now();
  if (now - lastVibrateAt < 80) return; // small throttle
  lastVibrateAt = now;
  try {
    navigator.vibrate?.(200); // doubled: 0.20 second (big ball only)
  } catch {}
};

import { drawPowerUp } from '@/utils/powerUpRenderer';
import { audioManager } from '@/utils/audioManager';
import spaceBackground from '@/assets/space-background.jpg';
import shipRed from '@/assets/ship_red.png';
import shipBlue from '@/assets/ship_blue.png';
import shipMint from '@/assets/ship_mint.png';
import shipCopper from '@/assets/ship_copper.png';
import shipYellow from '@/assets/ship_yellow.png';
import shipWhite from '@/assets/ship_white.png';
import robotRed from '@/assets/robot_red.png';
import robotSilver from '@/assets/robot_silver.png';
import robotPurple from '@/assets/robot_purple.png';
import robotGreen from '@/assets/robot_green.png';
import robotOrange from '@/assets/robot_orange.png';
import robotGold from '@/assets/robot_gold.png';
import robotBlue from '@/assets/robot_blue.png';
import robotBlack from '@/assets/robot_black.png';
import robotCyan from '@/assets/robot_cyan.png';
import droneRedQuad from '@/assets/drone_red_quad.png';
import droneBlackQuad from '@/assets/drone_black_quad.png';
import droneBlueTri from '@/assets/drone_blue_tri.png';
import droneBlueLens from '@/assets/drone_blue_lens.png';
import dronePink from '@/assets/drone_pink.png';
import rockFire from '@/assets/asteroid_fire.png';
import rockMoss from '@/assets/asteroid_moss.png';
import rockLava from '@/assets/asteroid_lava.png';
import rockStone from '@/assets/asteroid_stone.png';
import rockIce from '@/assets/asteroid_ice.png';
import rockSilver from '@/assets/asteroid_silver.png';
import rockBlue from '@/assets/asteroid_blue.png';
import rockOrange from '@/assets/asteroid_orange.png';
import rockGreen from '@/assets/asteroid_green.png';
import rockGold from '@/assets/asteroid_gold.png';
import rockDiamond from '@/assets/asteroid_diamond.png';
import rockLavaBrown from '@/assets/asteroid_lava_brown.png';
import rockLavaRed from '@/assets/asteroid_lava_red.png';
import rockA from '@/assets/asteroid_rock_a.png';
import rockB from '@/assets/asteroid_rock_b.png';
import helperDroneImg from '@/assets/helper_drone_hd.png';
const helperDroneImage = new Image();
helperDroneImage.src = helperDroneImg;

const SHIP_SPRITES = [
  shipRed, shipBlue, shipMint, shipCopper, shipYellow, shipWhite,
];
const shipImages = SHIP_SPRITES.map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});
const ROBOT_SPRITES = [
  robotRed, robotSilver, robotPurple, robotGreen, robotOrange,
  robotGold, robotBlue, robotBlack, robotCyan,
];
const robotImages = ROBOT_SPRITES.map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});
const DRONE_SPRITES = [
  droneRedQuad, droneBlackQuad, droneBlueTri, droneBlueLens, dronePink,
];
const droneImages = DRONE_SPRITES.map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});
const ROCK_SPRITES = [
  rockFire, rockMoss, rockLava, rockStone, rockIce,
  rockSilver, rockBlue, rockOrange, rockGreen, rockGold,
  rockDiamond, rockLavaBrown, rockLavaRed, rockA, rockB,
];
const rockImages = ROCK_SPRITES.map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});
import { getWorldBg, getWorldBgImage } from '@/utils/worldBackgrounds';

// ---- Alien ship system ----
const updateAlienShips = (ships: any[], dt: number) => {
  return ships.map(ship => {
    let vx = ship.vx || 0;
    let vy = ship.vy || 0;

    // Wander: pick a new random direction every 1-2.8 seconds
    let turnTimer = (ship.turnTimer ?? 0) - dt;
    if (turnTimer <= 0) {
      turnTimer = 1.0 + Math.random() * 1.8;
      const ang = Math.random() * Math.PI * 2;
      const sp = ship.speed || 60;
      vx = Math.cos(ang) * sp;
      vy = Math.sin(ang) * sp * 0.75;
    }

    let x = ship.x + vx * dt;
    let y = (ship.y ?? 50) + vy * dt;

    if (x < 8) { x = 8; vx = Math.abs(vx); }
    if (x + ship.width > GAME_WIDTH - 8) { x = GAME_WIDTH - 8 - ship.width; vx = -Math.abs(vx); }
    if (y < 45) { y = 45; vy = Math.abs(vy); }
    if (y > 330) { y = 330; vy = -Math.abs(vy); }

    return { ...ship, x, y, vx, vy, turnTimer, hitFlash: Math.max(0, (ship.hitFlash || 0) - dt * 2) };
  });
};

const checkBallShipCollision = (bx: number, by: number, br: number, ship: any) => {
  const cx = Math.max(ship.x, Math.min(bx, ship.x + ship.width));
  const cy = Math.max(ship.y, Math.min(by, ship.y + ship.height));
  const dx = bx - cx;
  const dy = by - cy;
  return dx * dx + dy * dy <= br * br;
};

const checkLaserShipCollision = (lx: number, ly: number, ship: any) =>
  lx >= ship.x && lx <= ship.x + ship.width && ly >= ship.y && ly <= ship.y + ship.height;

const getShipScore = (ship: any) => (ship.type === 'boss' ? 500 : 250);

// ---------------------------------------------------------------------------
// useRefState: a ref that is written through a setState-shaped API.
// The value is ALWAYS current synchronously (no React scheduling delay), so
// physics writes are visible to the renderer within the same animation frame.
// ---------------------------------------------------------------------------
type RefUpdater<T> = T | ((prev: T) => T);
function useRefState<T>(initial: T) {
  const ref = useRef<T>(initial);
  const set = useCallback((updater: RefUpdater<T>) => {
    ref.current =
      typeof updater === 'function'
        ? (updater as (prev: T) => T)(ref.current)
        : updater;
  }, []);
  return [ref, set] as const;
}


interface GameCanvasProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  onGameOver: () => void;
  onLevelComplete: () => void;
  onScoreChange: (score: number) => void;
  emergencyRef?: React.MutableRefObject<string | null>;
}

const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  setGameState,
  onGameOver,
  onLevelComplete,
  onScoreChange,
  emergencyRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const bgCacheRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheSizeRef = useRef<{ w: number; h: number; dpr: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // ============================================================
  // AUTHORITATIVE GAMEPLAY REFS
  // Physics AND canvas rendering read/write these same refs, so a value
  // written during a frame is visible to the renderer in the SAME frame.
  // React state below is only kept for low-frequency HUD/lifecycle values.
  // ============================================================
  const [paddleRef, setPaddle] = useRefState<Paddle>({
    x: GAME_WIDTH / 2 - PADDLE_WIDTH / 2,
    y: GAME_HEIGHT - 70,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    hasLaser: false,
    hasMagnet: false,
    hasShield: false,
  });

  // Track shield expiry time
  const shieldTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [ballsRef, setBalls] = useRefState<Ball[]>([]);
  const [bricksRef, setBricks] = useRefState<Brick[]>([]);
  const rocksRef = useRef<Rock[]>([]);
  const rockRespawnAtRef = useRef(0);
  const helperDroneRef = useRef({ x: GAME_WIDTH / 2, y: 0, nextShot: 0 });
  const helperActiveRef = useRef(false);
  const helperShotsRef = useRef<HelperShot[]>([]);
  const helperHitsRef = useRef<Map<string, number>>(new Map());
  const portalRef = useRef<Portal | null>(null);
  const spawnRocks = useCallback(() => {
    const makeRock = (big: boolean, index: number) => {
      const r = big ? 27 : 17;
      return {
        id: generateId(),
        x: 50 + Math.random() * (GAME_WIDTH - 100),
        y: 150 + Math.random() * 210,
        r,
        hp: big ? 4 : 2,
        maxHp: big ? 4 : 2,
        vx: (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 30),
        vy: (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 25),
        sprite: (index * 3 + Math.floor(Math.random() * 3)) % ROCK_SPRITES.length,
        rotation: Math.random() * Math.PI * 2,
      };
    };

    rocksRef.current = [
      makeRock(false, 0),
      makeRock(false, 1),
      makeRock(true, 2),
      makeRock(true, 3),
    ];
  }, []);
  const robotsRef = useRef<Robot[]>([]);
  const dronesRef = useRef<Drone[]>([]);
  const dronesSpawnedRef = useRef(false);
  const dronesPendingRef = useRef(0);
  const droneRespawnAtRef = useRef(0);
  const droneNextShotRef = useRef(0);
  const droneFireIndexRef = useRef(0);
  const robotNextShotRef = useRef(0);
  const robotWaveRef = useRef(0);
  const robotRespawnAtRef = useRef(0);
  const robotFireIndexRef = useRef(0);
  const robotsSpawnedRef = useRef(false);
  const levelHadBricksRef = useRef(false);
  const [powerUpsRef, setPowerUps] = useRefState<PowerUp[]>([]);
  const powerUpsDroppedThisLevelRef = useRef(0);
  const gameTimeRef = useRef(0);
  const lastHudSecondRef = useRef(-1);
  const particleCountRef = useRef(0);

  const [particlesRef, setParticles] = useRefState<Particle[]>([]);
  const [lasersRef, setLasers] = useRefState<Laser[]>([]);
  const [coinsRef, setCoins] = useRefState<Coin[]>([]);
  const [explosionsRef, setExplosions] = useRefState<Explosion[]>([]);
  const [levelCoinsRef, setLevelCoins] = useRefState<LevelCoin[]>([]);
  const [planeRef, setPlane] = useRefState<Plane | null>(null);
  const [alienShipsRef, setAlienShips] = useRefState<any[]>([]);
    const [alienBulletsRef, setAlienBullets] = useRefState<any[]>([]);
    const planeSpawnedRef = useRef(false);
      const alienSpawnedRef = useRef(false);
        const alienNextShotRef = useRef(0);
          const lastBulletHitRef = useRef(0);
      const [cageRef, setCage] = useRefState<any | null>(null);
        const alienWaveRef = useRef(0);
    const alienNextWaveRef = useRef(0);
  const [ballSpeedRef, setBallSpeed] = useRefState(300);
  const [isFireballRef, setIsFireball] = useRefState(false);
  const [isShockRef, setIsShock] = useRefState(false);
  const [isAutoPaddleRef, setIsAutoPaddle] = useRefState(false);
  const [autoPaddleEndTimeRef, setAutoPaddleEndTime] = useRefState(0);
  const [screenShakeRef, setScreenShake] = useRefState(0);
  const [comboRef, setCombo] = useRefState(0);
  const [comboTimerRef, setComboTimer] = useRefState(0);
  const [isBigBallRef, setIsBigBall] = useRefState(false);
  const [lastPowerUpTimeRef, setLastPowerUpTime] = useRefState(0);
  const [isGhostPaddleRef, setIsGhostPaddle] = useRefState(false);
  const [shieldEndTimeRef, setShieldEndTime] = useRefState(0);
  const [ghostEndTimeRef, setGhostEndTime] = useRefState(0);
  const lastShieldTimerRef = useRef(0);
  const lastGhostTimerRef = useRef(0);
  // Game-clock based expiry for every timed power-up (no setTimeout).
  const widenEndTimeRef = useRef(0);
  const bigballEndTimeRef = useRef(0);
  const slowEndTimeRef = useRef(0);
  const fireballEndTimeRef = useRef(0);
  const laserEndTimeRef = useRef(0);
  const magnetEndTimeRef = useRef(0);
  const shockEndTimeRef = useRef(0);

  // HUD-only React state (updated at most once per second / on change)
  const [gameTime, setGameTime] = useState(0);

  // Authoritative mutable mirror of values the input/physics path needs every
  // frame. Reading these from refs keeps event handlers stable so window
  // listeners are NOT re-registered on every animation frame (major stutter
  // + heat source on low-end phones).
  const engineRef = useRef({
    ballSpeed: 300,
    isAutoPaddle: false,
    paddleWidth: PADDLE_WIDTH,
    hasMagnet: false,
  });

  const paddleTargetRef = useRef(GAME_WIDTH / 2 - PADDLE_WIDTH / 2);

  const magnetBallsRef = useRef<Set<string>>(new Set());
  const pendingReleaseRef = useRef(false);
  const laserAutoFireRef = useRef<NodeJS.Timeout | null>(null);
  const aimAngleRef = useRef<number>(-Math.PI / 2);
  const lastAutoTimerRef = useRef(0);

  // Monster (boss) level state
  const monsterDirRef = useRef(1);
  const monsterTotalHpRef = useRef(0);
  const levelStartTimeRef = useRef(0);
  const [monsterHpRef, setMonsterHp] = useRefState<{ current: number; max: number }>({ current: 0, max: 0 });
  // Boss fireballs spat from the monster's mouth toward the paddle
  const [monsterFiresRef, setMonsterFires] = useRefState<
    { id: string; x: number; y: number; vx: number; vy: number }[]
  >([]);
  const monsterFireCdRef = useRef(1.8);
  const isMonster = isMonsterLevel(gameState.level);



  // Preload the boss artworks once so monster levels never start blank
  useEffect(() => { preloadMonsterImages(); }, []);

  // Track previous level to only reinitialize on level change
  const prevLevelRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);

  // Track user override for auto-paddle - instant control on touch, resume on release
  const userOverrideRef = useRef(false);
  
  // Plane throw animation
  const planeThrowAnimRef = useRef(0);
  
  // Level completing flag to prevent laser firing during transition
  const levelCompletingRef = useRef(false);
  
  // Initialize level - only reinitialize when level actually changes (not on pause/resume)
  useEffect(() => {
  const img = getWorldBgImage(gameState.level);
  if (img.complete && img.naturalWidth > 0) {
    // Already decoded (preloaded) -> show instantly on level start
    bgImageRef.current = img;
    bgCacheRef.current = null;
    return;
  }
  const onLoad = () => {
    bgImageRef.current = img;
    bgCacheRef.current = null; // force rebuild cache
  };
  img.addEventListener('load', onLoad);
  return () => img.removeEventListener('load', onLoad);
}, [gameState.level]);

useEffect(() => {
  const levelChanged = prevLevelRef.current !== gameState.level;
  const justStartedPlaying = prevStatusRef.current !== 'playing' && gameState.status === 'playing' && 
                             prevStatusRef.current !== 'paused';
  
  prevLevelRef.current = gameState.level;
  prevStatusRef.current = gameState.status;
  
  if (gameState.status === 'playing' && (levelChanged || justStartedPlaying)) {
    const levelIndex = Math.min(gameState.level - 1, levels.length - 1);
    const level = levels[levelIndex];
    
    // Keep bottom area free for paddle
        const BRICK_FREE_TOP = GAME_HEIGHT * 0.65;
        const newBricks: Brick[] = applyRowColors(
      level.bricks
        .filter(brick => (brick.y + brick.height) <= BRICK_FREE_TOP)
        .map((brick) => ({
        ...brick,
        id: generateId(),
        destroyed: false,
        }))
    ).map((brick) => ({
      ...brick,
      originalX: brick.x,
    }));
            // ---- Moving row + blinking row: a random line every level ----
    const rowYs = Array.from(new Set(newBricks.map(b => Math.round(b.y)))).sort((a, b) => a - b);

    // Clear the randomly generated moving/ghost bricks — we control these rows ourselves
    newBricks.forEach(b => {
      if (b.type === 'moving' || b.type === 'ghost') b.type = 'normal';
    });

    // Monster levels stay exactly as they are: the whole structure slides as one body
    if (!isMonsterLevel(gameState.level) && rowYs.length >= 3) {
      const rowCount = rowYs.length;

      // Moving row = one of the top two rows (random each level)
      const moveRow = Math.floor(Math.random() * Math.min(2, rowCount));

      // Blinking row = any other row (random each level)
      let blinkRow = moveRow;
      while (blinkRow === moveRow) blinkRow = Math.floor(Math.random() * rowCount);

      const moveY = rowYs[moveRow];
      const blinkY = rowYs[blinkRow];

      newBricks.forEach(b => {
        const y = Math.round(b.y);
        if (y === moveY) b.type = 'moving';
        else if (y === blinkY) b.type = 'ghost';
      });
    }
    bricksRef.current = newBricks;
setBricks(newBricks);
            // Cage levels: 7, 12, 17, 22 ... (every 5th level + 2)
    if (gameState.level % 10 === 2) {
      const cageSize = 50;
      const cageX = GAME_WIDTH / 2 - cageSize / 2;
      const cageYs = [120, 175, 235, 295];
      const cageY = cageYs[Math.floor(Math.random() * cageYs.length)];

      const cleared = newBricks.filter(b =>
        !(b.x + b.width > cageX - 6 && b.x < cageX + cageSize + 6 &&
          b.y + b.height > cageY - 14 && b.y < cageY + cageSize * 1.3 + 6)
      );
      bricksRef.current = cleared;
      setBricks(cleared);

            setCage({ x: cageX, y: cageY, size: cageSize, hp: 10, maxHp: 10, freed: false, freedAt: 0, sprite: Math.floor(Math.random() * 4) });
    } else {
      setCage(null);
    }
      // Rocks appear two levels after each cage level
      if (gameState.level % 10 === 4) {
        spawnRocks();
      } else {
        rocksRef.current = [];
      }
      if ([1, 5, 7, 9].includes(gameState.level % 10)) {
        const spots = [
          { x: 70, y: 150 }, { x: GAME_WIDTH - 70, y: 150 },
          { x: 70, y: 250 }, { x: GAME_WIDTH - 70, y: 250 },
          { x: 70, y: 350 }, { x: GAME_WIDTH - 70, y: 350 },
        ];
        const first = Math.floor(Math.random() * spots.length);
        const far = spots.filter((s, i) => i !== first && Math.hypot(s.x - spots[first].x, s.y - spots[first].y) > 200);
        const second = far[Math.floor(Math.random() * far.length)] ?? spots[(first + 3) % spots.length];

        portalRef.current = {
          ax: spots[first].x,
          ay: spots[first].y,
          bx: second.x,
          by: second.y,
          radius: 18,
          cooldownUntil: 0,
        };
      } else {
        portalRef.current = null;
      }
    planeSpawnedRef.current = false;
    alienSpawnedRef.current = false;
    robotsRef.current = [];
    dronesRef.current = [];
    dronesSpawnedRef.current = false;
    dronesPendingRef.current = 0;
    droneRespawnAtRef.current = 0;
    droneNextShotRef.current = 0;
    droneFireIndexRef.current = 0;
    robotsSpawnedRef.current = false;
    robotWaveRef.current = 0;
    robotRespawnAtRef.current = 0;
    rockRespawnAtRef.current = 0;
    helperShotsRef.current = [];
    helperHitsRef.current.clear();
    helperDroneRef.current = { x: GAME_WIDTH / 2, y: 0, nextShot: 0 };
    helperActiveRef.current = false;
    levelHadBricksRef.current = false;
        alienWaveRef.current = 0;
    alienNextWaveRef.current = 0;
        // Monster level setup
    if (isMonsterLevel(gameState.level)) {
      // Keep only bricks that sit on the monster artwork → the boss has a shape
      const mImg = getMonsterImage(gameState.level);
      const shaped = filterBricksByMonsterShape(newBricks, mImg);
      if (shaped.length >= 12) {
        newBricks.length = 0;
        newBricks.push(...shaped);
        bricksRef.current = newBricks;
        setBricks(newBricks);
      }

      const totalHp = newBricks.reduce((sum, b) => sum + b.maxHits, 0);
      monsterTotalHpRef.current = totalHp;
      monsterDirRef.current = 1;
      setMonsterHp({ current: totalHp, max: totalHp });
    } else {
      monsterTotalHpRef.current = 0;
      setMonsterHp({ current: 0, max: 0 });
    }
    levelStartTimeRef.current = performance.now();
    audioManager.setBossMode(isMonsterLevel(gameState.level), gameState.level);

    const baseBallSpeed = level.ballSpeed;
    setBallSpeed(baseBallSpeed);
    
    // =====================================================
    // FULL POWER-UP & EFFECT RESET (fixes carry-over bug)
    // =====================================================
    setMonsterFires([]);
    monsterFireCdRef.current = 2.2;
    powerUpsDroppedThisLevelRef.current = 0;
    setPowerUps([]);
    setLasers([]);
    setCoins([]);
    setExplosions([]);
    setParticles([]);
    setPlane(null);
    setAlienShips([]);
    setAlienBullets([]);
      rocksRef.current = gameState.level % 10 === 4 ? rocksRef.current : [];

    // Clear all power-up flags
    setIsFireball(false);
    setIsBigBall(false);
    isBigBallActive = false;
    setIsShock(false);
    setIsAutoPaddle(false);
    setAutoPaddleEndTime(0);
    setIsGhostPaddle(false);
    setCombo(0);
    setComboTimer(0);
    setLastPowerUpTime(0);
    levelCompletingRef.current = false;
    planeThrowAnimRef.current = 0;
    prevBrickCountRef.current = 0;

    // Clear any running timers from previous level
    if ((window as any).__shockTimer) {
      clearTimeout((window as any).__shockTimer);
      (window as any).__shockTimer = null;
    }
    if ((window as any).__laserTimer) {
      clearTimeout((window as any).__laserTimer);
      (window as any).__laserTimer = null;
    }
    if ((window as any).__autoTimer) {
      clearTimeout((window as any).__autoTimer);
      (window as any).__autoTimer = null;
    }

    // Clear laser auto-fire interval
    if (laserAutoFireRef.current) {
      clearInterval(laserAutoFireRef.current);
      laserAutoFireRef.current = null;
    }

    // Reset paddle completely
    setPaddle(prev => ({
      ...prev,
      width: PADDLE_WIDTH,
      hasLaser: false,
      hasMagnet: false,
      hasShield: false,
    }));

    // Clear emergency power-up from parent
    if (emergencyRef) {
      emergencyRef.current = null;
    }

    // Free laser gun for first 5 levels
    if (gameState.level <= 5) {
      setTimeout(() => {
        if (levelCompletingRef.current) return;
        const laserPowerUp: PowerUp = {
          id: generateId(),
          type: 'laser',
          x: GAME_WIDTH / 2 - 25,
          y: 80,
          width: 50,
          height: 26,
          velocity: 130,
        };
        setPowerUps(prev => [...prev, laserPowerUp]);
      }, 6000);
    }
    
    // Level coins
    const numCoins = Math.random() < 0.3 ? 1 : 0;
    const newLevelCoins: LevelCoin[] = [];
    for (let i = 0; i < numCoins; i++) {
      newLevelCoins.push({
        id: generateId(),
        x: 50 + Math.random() * (GAME_WIDTH - 100),
        y: 100 + Math.random() * 200,
        collected: false,
        value: 1,
      });
    }
    setLevelCoins(newLevelCoins);
    
    // Reset ball
    const initialBall: Ball = {
      id: generateId(),
      position: { x: GAME_WIDTH / 2, y: GAME_HEIGHT - 90 },
      velocity: { dx: 0, dy: 0 },
      radius: BALL_RADIUS,
    };
    magnetBallsRef.current = new Set([initialBall.id]);
    ballsRef.current = [initialBall];
setBalls([initialBall]);

  }
}, [gameState.status, gameState.level, spawnRocks]);

  // Reset on game over
  useEffect(() => {
    if (gameState.status === 'menu' || gameState.status === 'gameover') {
      bricksRef.current = [];
ballsRef.current = [];
setBricks([]);
setBalls([]);
gameTimeRef.current = 0;
lastHudSecondRef.current = -1;

      setPowerUps([]);
      setParticles([]);
      setLasers([]);
      setCoins([]);
      setExplosions([]);
      setLevelCoins([]);
      setPlane(null);
      setAlienShips([]);
      setAlienBullets([]);
      setMonsterFires([]);
      magnetBallsRef.current.clear();
      aimAngleRef.current = -Math.PI / 2;
      levelCompletingRef.current = false;
      audioManager.setBossMode(false);
    }

  }, [gameState.status]);




  // Track previous brick count for level completion check
  const prevBrickCountRef = useRef<number>(0);

  // Imperative renderer handle (assigned below); called once per animation
  // frame right after the physics update instead of on every React commit.
  const renderRef = useRef<() => void>(() => {});
  const renderAlphaRef = useRef(1);

  
  // Check for level completion (called from the game loop — bricks live in a ref)
  const checkLevelComplete = useCallback(() => {
    if (levelCompletingRef.current) return;
    if (performance.now() - levelStartTimeRef.current < ENTRANCE_MS + 300) return;
    const bricks = bricksRef.current;
    // Need actual bricks loaded for this level
    if (bricks.length === 0) return;

    const remainingBricks = bricks.filter(b => !b.destroyed && b.type !== 'indestructible');
    if (bricks.length > 0) levelHadBricksRef.current = true;
    const hadBricks = levelHadBricksRef.current;

    // Update tracker FIRST so the next render has the correct baseline
    prevBrickCountRef.current = remainingBricks.length;

    // Level completes when all bricks are destroyed (alien ships are bonus, not required)
        const cageStillLocked = cageRef.current && !cageRef.current.freed;
    if (
      canCompleteLevelAfterBrickClear(remainingBricks.length, hadBricks, Boolean(cageStillLocked)) &&
      rocksRef.current.length === 0 &&
      robotsRef.current.length === 0 &&
      dronesRef.current.length === 0
    ) {
      levelCompletingRef.current = true;
      setPaddle(prev => ({ ...prev, hasLaser: false }));
      setLasers([]);
      setExplosions([]);
      setIsShock(false);
      setIsFireball(false);
      setPowerUps([]);
      // Monster defeated -> stop the boss battle music immediately
      setMonsterFires([]);
      audioManager.setBossMode(false);
      if (laserAutoFireRef.current) {
        clearInterval(laserAutoFireRef.current);
        laserAutoFireRef.current = null;
      }
      setTimeout(() => onLevelComplete(), 300);
    }
  }, [onLevelComplete, setPaddle, setLasers, setExplosions, setIsShock, setIsFireball, setPowerUps, setMonsterFires]);

  // Create particles
    const createParticles = useCallback((x: number, y: number, color: string, count: number = 6) => {
    count = Math.min(count, 6);
    const reducedCount = Math.ceil(count * 0.5); // Reduce particles by 50% for performance
    const newParticles: Particle[] = [];
    for (let i = 0; i < reducedCount; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
      const speed = 100 + Math.random() * 150;
      newParticles.push({
        id: generateId(),
        x,
        y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        life: 1,
        color,
        size: 3 + Math.random() * 3,
      });
    }
    setParticles(prev => {
      // Limit max particles to 50 to prevent heating
      const combined = [...prev, ...newParticles];
      const next = combined.length > 50 ? combined.slice(-50) : combined;
      particleCountRef.current = next.length;
      return next;
    });
  }, [setParticles]);

  // Trigger screen shake
  const triggerScreenShake = useCallback((intensity: number) => {
    setScreenShake(intensity);
  }, [setScreenShake]);

  // Handle explosion chain
  const handleExplosion = useCallback((x: number, y: number) => {
    const explosion = createExplosion(x, y, 90);
    setExplosions(prev => [...prev, explosion]);
    triggerScreenShake(8);
    audioManager.playExplosion();
    
    createParticles(x, y, 'hsl(25, 100%, 55%)', 20);
    createParticles(x, y, 'hsl(50, 100%, 55%)', 15);
    createParticles(x, y, 'hsl(0, 100%, 60%)', 10);
  }, [createParticles, triggerScreenShake, setExplosions]);

  // Handle brick destruction
  const destroyBrick = useCallback((brick: Brick, addScore: boolean = true) => {
    if (brick.destroyed || brick.type === 'indestructible') return null;

    const combo = comboRef.current;
    const scoreValue = brick.maxHits * 10 * (1 + combo * 0.1);
    
    const materialByColor: Record<string, 'ice' | 'wood' | 'metal' | 'copper' | 'glass' | 'diamond'> = {
      cyan: 'ice',
      yellow: 'wood',
      gold: 'wood',
      purple: 'metal',
      orange: 'copper',
      red: 'copper',
      green: 'glass',
      magenta: 'diamond',
    };

    audioManager.playBrickDestroy(materialByColor[brick.color] ?? 'metal');
if (isShockRef.current) {
  audioManager.playElectricZap();
}
    if (combo > 1) {
      audioManager.playCombo(combo);
    }
    
    createParticles(
      brick.x + brick.width / 2,
      brick.y + brick.height / 2,
      getBrickColor(brick.color),
      12
    );
    
    if (brick.type === 'explosive') {
      handleExplosion(brick.x + brick.width / 2, brick.y + brick.height / 2);
    }
    
    if (brick.type === 'coin') {
      if (brick.color === 'gold') {
        const px = paddleRef.current.x + paddleRef.current.width / 2;
        const py = paddleRef.current.y - 40;

        const coins = [
          createCoin(px - 30, py),
          createCoin(px, py - 10),
          createCoin(px + 30, py),
        ];
        setCoins(prev => [...prev, ...coins]);
      }
    }
    if (
      powerUpsDroppedThisLevelRef.current < 7 &&
      shouldDropPowerUp() &&
      brick.type !== 'coin' &&
      Math.random() < 0.75
    ) {
      let powerUp = createPowerUp(brick.x + brick.width / 2, brick.y + brick.height);

      if (powerUp.type === 'helper' && (helperActiveRef.current || getHelperStats(getHelperLevel()).owned)) {

        powerUp = { ...powerUp, type: 'multiball' };

      }

      powerUpsDroppedThisLevelRef.current += 1;
      setPowerUps(prev => [...prev, powerUp]);
      setLastPowerUpTime(gameTimeRef.current);
    }
    
    setCombo(prev => prev + 1);
    setComboTimer(2);
    
    return addScore ? scoreValue : 0;
  }, [createParticles, handleExplosion, comboRef, isShockRef, setCoins, setPowerUps, setLastPowerUpTime, setCombo, setComboTimer]);


  // Handle paddle movement and aim direction
  const handlePointerMove = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = GAME_WIDTH / rect.width;
    const scaleY = GAME_HEIGHT / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    
    const pw = engineRef.current.paddleWidth;

        // Update aiming arrow when balls are stuck to paddle
    if (magnetBallsRef.current.size > 0) {
      const stuckId = magnetBallsRef.current.values().next().value;
      const ball = ballsRef.current.find(b => b.id === stuckId);
      if (ball) {
        const dx = x - ball.position.x;
        const dy = y - ball.position.y;
                                let angle = Math.atan2(dy, dx);

        // Canvas Y increases downward. Keep the aim in the upper half.
        // Allow shallow upward angles, but never allow horizontal/downward launch.
        const minimumUpwardAngle = 0.10;

        if (angle > -minimumUpwardAngle) {
          angle = -minimumUpwardAngle;
        }

        if (angle < -Math.PI + minimumUpwardAngle) {
          angle = -Math.PI + minimumUpwardAngle;
        }
        aimAngleRef.current = angle;
      }
      // Freeze paddle ONLY during initial aiming (no ball in flight).
      // During live play (magnet catch), keep the paddle movable
      // so the player can manage the other balls.
      const anyBallInFlight = ballsRef.current.some(b => !magnetBallsRef.current.has(b.id));
      if (!anyBallInFlight) {
        return;
      }
    }

    // Auto-paddle: user touching = instant override
    if (engineRef.current.isAutoPaddle) {
      userOverrideRef.current = true;
    }
    
    // ALWAYS move paddle — even when balls are stuck
    paddleTargetRef.current = Math.max(0, Math.min(GAME_WIDTH - pw, x - pw / 2));
  }, []);


  const fireLaser = useCallback(() => {
    if (levelCompletingRef.current) return;
    if (!paddleRef.current.hasLaser) return;

    const paddle = paddleRef.current;
    const centerY = paddle.y + (paddle.height + 8) / 2;
    const cannonY = centerY - 27;

    audioManager.playLaser();

    setLasers(prev => [
      ...prev,
      { id: generateId(), x: paddle.x + paddle.width * 0.25, y: cannonY - 10, speed: 600 },
      { id: generateId(), x: paddle.x + paddle.width * 0.75, y: cannonY - 10, speed: 600 },
    ]);
  }, [paddleRef, setLasers]);


  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (gameState.status === 'playing') {
        handlePointerMove(e.clientX, e.clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (gameState.status === 'playing' && e.touches.length > 0) {
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const releaseMagnetBall = () => {
      if (magnetBallsRef.current.size === 0) return;

      // Bricks must finish falling into place before the ball can launch.
      // If the player lifts their finger during the entrance, queue the launch
      // instead of ignoring it, so the ball fires the moment it is allowed.
      const waitMs = ENTRANCE_MS + 250 - (performance.now() - levelStartTimeRef.current);
      if (waitMs > 0) {
        if (pendingReleaseRef.current) return;
        pendingReleaseRef.current = true;
        window.setTimeout(() => {
          pendingReleaseRef.current = false;
          releaseMagnetBall();
        }, waitMs + 20);
        return;
      }
      audioManager.playMagnetRelease();
          const stuckList = Array.from(magnetBallsRef.current);
      const stuckIds = new Set(stuckList);
      magnetBallsRef.current.clear();
      const baseAngle = aimAngleRef.current;
      const count = stuckList.length;
      const fanStep = count > 1 ? Math.min(0.22, 0.9 / (count - 1)) : 0;
      setBalls(prevBalls => prevBalls.map(ball => {
        if (stuckIds.has(ball.id)) {
          const speed = engineRef.current.ballSpeed;
          const idx = stuckList.indexOf(ball.id);
          const rawAngle = baseAngle + (idx - (count - 1) / 2) * fanStep;
          const releaseAngle = Math.max(-Math.PI + 0.12, Math.min(-0.12, rawAngle));
          return {
            ...ball,
            velocity: {
              dx: Math.cos(releaseAngle) * speed,
              dy: Math.sin(releaseAngle) * speed
            },
          };
        }
        return ball;
      }));
      aimAngleRef.current = -Math.PI / 2;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (gameState.status === 'playing' && e.touches.length > 0) {
        if ((e.target as HTMLElement).closest('button')) return;
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    
    // When user releases touch/mouse, fire ball if aiming + resume auto-paddle
    const handlePointerUp = () => {
      if (magnetBallsRef.current.size > 0) {
        releaseMagnetBall();
      }
      if (engineRef.current.isAutoPaddle) {
        userOverrideRef.current = false;
      }
    };

    const handleClick = () => {
      // Ball release handled by pointerUp
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchend', handlePointerUp);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('click', handleClick);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handlePointerUp);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('click', handleClick);
    };
  }, [gameState.status, handlePointerMove]);
  
  // Laser auto-fire is driven by the game clock inside the loop (see below),
  // so it can never keep running after a level ends or while paused.
  const laserFireCdRef = useRef(0);


  // Game loop
  const scoreRef = useRef(gameState.score);
  scoreRef.current = gameState.score;

  const gameLoop = useCallback((deltaTime: number) => {
    if (document.hidden) return;
    const lowFx = LOW_RAM || isLowQuality();
const nextGameTime = gameTimeRef.current + deltaTime;
gameTimeRef.current = nextGameTime;

     if (levelCompletingRef.current) {
    return;
  }

    // ---- Frame snapshots of the authoritative refs -------------------------
    // These replace the old React state variables. They are read at the start
    // of the tick (exactly like the previous committed state was) while every
    // write below goes straight into the ref, so the renderer at the end of
    // this same frame draws the NEW positions (this removes the stutter).
    const paddle = paddleRef.current;
    const balls = ballsRef.current;
    const bricks = bricksRef.current;
    const explosions = explosionsRef.current;
    const plane = planeRef.current;
    const monsterFires = monsterFiresRef.current;
    const monsterHp = monsterHpRef.current;
    const alienShips = alienShipsRef.current;
        const cage = cageRef.current;
    const alienBullets = alienBulletsRef.current;
    const ballSpeed = ballSpeedRef.current;
    const isFireball = isFireballRef.current;
    const isBigBall = isBigBallRef.current;
    const isShock = isShockRef.current;
    const isAutoPaddle = engineRef.current.isAutoPaddle;
    const isGhostPaddle = isGhostPaddleRef.current;
    const ghostEndTime = ghostEndTimeRef.current;
    const lastPowerUpTime = lastPowerUpTimeRef.current;
    const gameTime = nextGameTime;

    // Use fixed sub-steps for smoother physics (capped at 4 to prevent ball tunneling through bricks)
        const clampedDt = Math.min(deltaTime, 0.033);
const numSteps = Math.min(4, Math.max(2, Math.ceil(clampedDt / 0.008)));
const stepDt = clampedDt / numSteps;

    // ---- Game-clock power-up expiry (no setTimeout anywhere in gameplay) ---
    if (widenEndTimeRef.current > 0 && nextGameTime >= widenEndTimeRef.current) {
      widenEndTimeRef.current = 0;
      setPaddle(prev => ({ ...prev, width: PADDLE_WIDTH }));
    }
    if (bigballEndTimeRef.current > 0 && nextGameTime >= bigballEndTimeRef.current) {
      bigballEndTimeRef.current = 0;
      setBalls(prev => prev.map(b => ({ ...b, radius: BALL_RADIUS })));
      setIsBigBall(false);
      isBigBallActive = false;
    }
    if (slowEndTimeRef.current > 0 && nextGameTime >= slowEndTimeRef.current) {
      slowEndTimeRef.current = 0;
      setBalls(prev => prev.map(ball => {
        const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2);
        if (speed === 0) return ball;
        const factor = ballSpeedRef.current / speed;
        return { ...ball, velocity: { dx: ball.velocity.dx * factor, dy: ball.velocity.dy * factor } };
      }));
    }
    if (fireballEndTimeRef.current > 0 && nextGameTime >= fireballEndTimeRef.current) {
      fireballEndTimeRef.current = 0;
      setIsFireball(false);
    }
    if (laserEndTimeRef.current > 0 && nextGameTime >= laserEndTimeRef.current) {
      laserEndTimeRef.current = 0;
      setPaddle(prev => ({ ...prev, hasLaser: false }));
    }
    if (magnetEndTimeRef.current > 0 && nextGameTime >= magnetEndTimeRef.current) {
      magnetEndTimeRef.current = 0;
      setPaddle(prev => ({ ...prev, hasMagnet: false }));
      engineRef.current.hasMagnet = false;
      // Auto-release all stuck balls when magnet expires
      if (magnetBallsRef.current.size > 0) {
        const stuckIds = new Set(magnetBallsRef.current);
        magnetBallsRef.current.clear();
        audioManager.playMagnetRelease();
        setBalls(prevBalls => prevBalls.map(ball => {
          if (stuckIds.has(ball.id)) {
            const speed = engineRef.current.ballSpeed;
            const releaseAngle = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
            return {
              ...ball,
              velocity: { dx: Math.cos(releaseAngle) * speed, dy: Math.sin(releaseAngle) * speed },
            };
          }
          return ball;
        }));
      }
    }
    if (shockEndTimeRef.current > 0 && nextGameTime >= shockEndTimeRef.current) {
      shockEndTimeRef.current = 0;
      setIsShock(false);
    }
    if (ghostEndTimeRef.current > 0 && nextGameTime >= ghostEndTimeRef.current) {
      setGhostEndTime(0);
      setIsGhostPaddle(false);
    }

    // Laser auto-fire on the game clock (was a setInterval)
    if (paddleRef.current.hasLaser) {
      laserFireCdRef.current -= deltaTime;
      if (laserFireCdRef.current <= 0) {
        laserFireCdRef.current = 0.3;
        fireLaser();
      }
    } else {
      laserFireCdRef.current = 0;
    }

    
    // Check emergency powerup activation
    if (emergencyRef?.current) {
      const type = emergencyRef.current;
      emergencyRef.current = null;
      switch(type) {
        case 'auto':
          setIsAutoPaddle(true);
          engineRef.current.isAutoPaddle = true;
          setAutoPaddleEndTime(gameTime + 15);
          userOverrideRef.current = false;
          break;
        case 'shock':
          setIsShock(true);
          setTimeout(() => setIsShock(false), 10000);
          break;
        case 'multi':
          setBalls(prev => {
            const movingBalls = prev.filter(b => b.velocity.dx !== 0 || b.velocity.dy !== 0);
            if (movingBalls.length === 0) return prev;
            const newBalls: Ball[] = [...prev];
            movingBalls.forEach(ball => {
              const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2) || ballSpeed;
              newBalls.push({
                ...ball,
                id: generateId(),
                velocity: { dx: (Math.random() - 0.5) * speed * 0.4, dy: -Math.abs(speed) },
              });
            });
            return newBalls;
          });
          break;
        case 'laser':
          // #12 Laser Gun emergency: 10 seconds of auto-firing lasers.
          setPaddle(prev => ({ ...prev, hasLaser: true }));
          setTimeout(() => setPaddle(prev => ({ ...prev, hasLaser: false })), 10000);
          break;
        case 'helper':
          helperActiveRef.current = true;
          break;
      }
    }

    const hudSecond = Math.floor(nextGameTime);
if (hudSecond !== lastHudSecondRef.current) {
  lastHudSecondRef.current = hudSecond;
  setGameTime(nextGameTime);
}

    
    // Update combo timer
    setComboTimer(prev => {
      if (prev > 0) {
        const newTimer = prev - deltaTime;
        if (newTimer <= 0) {
          setCombo(0);
          return 0;
        }
        return newTimer;
      }
      return 0;
    });
    
    // Update screen shake
        if (screenShakeRef.current > 0) {
      setScreenShake(prev => Math.max(0, prev - deltaTime * 20));
        }

    // Check auto-paddle expiry using the authoritative engine clock.
if (
  engineRef.current.isAutoPaddle &&
  autoPaddleEndTimeRef.current > 0 &&
  nextGameTime >= autoPaddleEndTimeRef.current
) {
  // Auto paddle + magnet: release the held balls automatically,
  // and always throw them to a random side instead of straight up.
  if (engineRef.current.isAutoPaddle && magnetBallsRef.current.size > 0) {
    const stuckList = Array.from(magnetBallsRef.current);
    const stuckIds = new Set(stuckList);
    magnetBallsRef.current.clear();
    setBalls(prev => prev.map(ball => {
      if (!stuckIds.has(ball.id)) return ball;
      const speed = engineRef.current.ballSpeed;
      const idx = stuckList.indexOf(ball.id);
      const spread = (idx - (stuckList.length - 1) / 2) * 0.18;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI * 0.85) + spread;
      const clamped = Math.max(-Math.PI + 0.15, Math.min(-0.15, angle));
      return {
        ...ball,
        velocity: {
          dx: Math.cos(clamped) * speed,
          dy: Math.sin(clamped) * speed,
        },
      };
    }));
    audioManager.playMagnetRelease();
  }
  engineRef.current.isAutoPaddle = false;
  autoPaddleEndTimeRef.current = 0;
  setIsAutoPaddle(false);
  setAutoPaddleEndTime(0);
}

// Check shield expiry using the authoritative engine clock.
if (
  shieldEndTimeRef.current > 0 &&
  nextGameTime >= shieldEndTimeRef.current
) {
  shieldEndTimeRef.current = 0;
  paddleRef.current = {
    ...paddleRef.current,
    hasShield: false,
  };
  setShieldEndTime(0);
  setPaddle(prev => (prev.hasShield ? { ...prev, hasShield: false } : prev));
}

// Update auto-paddle timer in the HUD.
if (
  engineRef.current.isAutoPaddle &&
  autoPaddleEndTimeRef.current > 0
) {
  const remaining = Math.max(
    0,
    Math.ceil(autoPaddleEndTimeRef.current - nextGameTime),
  );

  if (remaining !== lastAutoTimerRef.current) {
    lastAutoTimerRef.current = remaining;
    setGameState(prev => ({ ...prev, autoTimer: remaining }));
  }
} else if (lastAutoTimerRef.current !== 0) {
  lastAutoTimerRef.current = 0;
  setGameState(prev => ({ ...prev, autoTimer: 0 }));
}

// Update shield timer in the HUD.
  if (shieldEndTimeRef.current > 0) {
    const shieldRemaining = Math.max(0, Math.ceil(shieldEndTimeRef.current - nextGameTime));
    if (lastShieldTimerRef.current !== shieldRemaining) {
      lastShieldTimerRef.current = shieldRemaining;
      setGameState(prev => ({ ...prev, shieldTimer: shieldRemaining }));
    }
  } else if (lastShieldTimerRef.current !== 0) {
    lastShieldTimerRef.current = 0;
    setGameState(prev => ({ ...prev, shieldTimer: 0 }));
  }

// Update ghost timer in the HUD.
  if (ghostEndTime > 0) {
    const ghostRemaining = Math.max(0, Math.ceil(ghostEndTime - nextGameTime));
    if (lastGhostTimerRef.current !== ghostRemaining) {
      lastGhostTimerRef.current = ghostRemaining;
      setGameState(prev => ({ ...prev, ghostTimer: ghostRemaining }));
    }
  } else if (lastGhostTimerRef.current !== 0) {
    lastGhostTimerRef.current = 0;
    setGameState(prev => ({ ...prev, ghostTimer: 0 }));
  }



      // Monkey flies in at the start of every level, and again after 30s with no power-up
    const needIntroPlane = !planeSpawnedRef.current && gameTime > 1.5;
    const needTimeoutPlane = gameTime - lastPowerUpTime > 30;
    if (!plane && (needIntroPlane || needTimeoutPlane)) {
      planeSpawnedRef.current = true;
      setPlane({
        id: generateId(),
        x: -60,
        y: 35,
        speed: 100,
        hasPowerUp: true,
      });
      setLastPowerUpTime(gameTime);
    }

    // Update plane
    if (plane) {
      const newX = plane.x + plane.speed * deltaTime;
      
      if (plane.hasPowerUp && newX >= GAME_WIDTH / 2) {
        const powerUp = createPowerUp(newX, plane.y + 20);
        setPowerUps(prev => [...prev, powerUp]);
        setPlane(prev => prev ? { ...prev, hasPowerUp: false } : null);
        // Start throw animation
        planeThrowAnimRef.current = 1.0;
      }
      
      if (newX > GAME_WIDTH + 60) {
        setPlane(null);
      } else {
        setPlane(prev => prev ? { ...prev, x: newX } : null);
      }
    }
    
    // Update throw animation
    if (planeThrowAnimRef.current > 0) {
      planeThrowAnimRef.current = Math.max(0, planeThrowAnimRef.current - deltaTime * 2);
    }

    // Auto-paddle logic - predict where ball will arrive at paddle level
    if (isAutoPaddle) {
      if (!userOverrideRef.current) {
        const activeBalls = balls.filter(b => b.velocity.dy !== 0 || b.velocity.dx !== 0);
        if (activeBalls.length > 0) {
          // Find the ball closest to paddle and moving downward
          const descendingBalls = activeBalls.filter(b => b.velocity.dy > 0);
          const targetBall = descendingBalls.length > 0
            ? descendingBalls.reduce((closest, ball) => ball.position.y > closest.position.y ? ball : closest)
            : activeBalls.reduce((lowest, ball) => ball.position.y > lowest.position.y ? ball : lowest);
          
          // Predict X position at paddle Y level
          let predictX = targetBall.position.x;
          if (targetBall.velocity.dy > 0) {
            const timeToReach = (paddle.y - targetBall.position.y) / targetBall.velocity.dy;
            if (timeToReach > 0 && timeToReach < 3) {
              predictX = targetBall.position.x + targetBall.velocity.dx * timeToReach;
              // Handle wall bounces in prediction
              while (predictX < 0 || predictX > GAME_WIDTH) {
                if (predictX < 0) predictX = -predictX;
                if (predictX > GAME_WIDTH) predictX = GAME_WIDTH * 2 - predictX;
              }
            }
          }
          paddleTargetRef.current = Math.max(0, Math.min(GAME_WIDTH - paddle.width, predictX - paddle.width / 2));
        }
      }
    } else {
      userOverrideRef.current = false;
    }

    // Ghost paddle logic - when ball approaches paddle, INSTANTLY jump paddle away
    if (isGhostPaddle && !isAutoPaddle) {
      const activeBalls = balls.filter(b => b.velocity.dy > 0);
      for (const ball of activeBalls) {
        if (ball.position.y > GAME_HEIGHT * 0.65) {
          const paddleCenter = paddle.x + paddle.width / 2;
          const ballX = ball.position.x;
          // Instantly teleport paddle 150px in opposite direction of ball
          const pushDir = ballX > paddleCenter ? -1 : 1;
          const newX = Math.max(0, Math.min(GAME_WIDTH - paddle.width, paddle.x + pushDir * 150));
          paddleTargetRef.current = newX;
          // Override smooth movement â€” force instant jump
          setPaddle(prev => ({ ...prev, x: newX }));
          break; // Only react to closest ball
        }
      }
    }

    // Smooth paddle movement
    setPaddle(prev => {
      const diff = paddleTargetRef.current - prev.x;
      const newX = prev.x + diff * Math.min(1, deltaTime * 15);
      return { ...prev, x: newX };
    });

    // Update moving bricks
            setBricks(prev => updateMovingBricks(prev, deltaTime, nextGameTime, gameState.level));

    // Monster level: slide the whole creature left <-> right as one body
    if (isMonsterLevel(gameState.level)) {
      const hpRatio = monsterHp.max ? monsterHp.current / monsterHp.max : 1;
      const speed = getMonsterSpeed(gameState.level) * (hpRatio <= 0.25 ? 2.2 : 1);
      setBricks(prev => {
        const alive = prev.filter(b => !b.destroyed);
        if (alive.length === 0) return prev;
        const minX = Math.min(...alive.map(b => b.x));
        const maxX = Math.max(...alive.map(b => b.x + b.width));
        let dir = monsterDirRef.current;
        if (dir > 0 && maxX >= GAME_WIDTH - 6) dir = -1;
        else if (dir < 0 && minX <= 6) dir = 1;
        monsterDirRef.current = dir;
        const dx = dir * speed * deltaTime;
        return prev.map(b => (b.destroyed ? b : { ...b, x: b.x + dx }));
      });
      const hpLeft = bricks.reduce((sum, b) => (b.destroyed ? sum : sum + b.hits), 0);
      setMonsterHp(prev => (prev.current === hpLeft ? prev : { ...prev, current: hpLeft }));

      // ---- Boss breathes fireballs at the paddle ----
      const aliveB = bricks.filter(b => !b.destroyed);
            const anyBallMoving = ballsRef.current.some(
        (b) => !magnetBallsRef.current.has(b.id) && (b.velocity.dx !== 0 || b.velocity.dy !== 0)
      );
      if (aliveB.length > 0 && !levelCompletingRef.current && anyBallMoving) {
        const enraged = hpRatio <= 0.25;
        monsterFireCdRef.current -= deltaTime;
        if (monsterFireCdRef.current <= 0) {
          monsterFireCdRef.current = (enraged ? 1.3 : 2.6) + Math.random() * (enraged ? 0.8 : 1.4);
          const minX = Math.min(...aliveB.map(b => b.x));
          const maxX = Math.max(...aliveB.map(b => b.x + b.width));
          const mouthX = (minX + maxX) / 2;
          const mouthY = Math.max(...aliveB.map(b => b.y + b.height)) - 6;
          const targetX = paddle.x + paddle.width / 2;
          const speed = enraged ? 260 : 200;
          const ang = Math.atan2(paddle.y - mouthY, targetX - mouthX);
          setMonsterFires(prev => [
            ...prev,
            {
              id: generateId(),
              x: mouthX,
              y: mouthY,
              vx: Math.cos(ang) * speed,
              vy: Math.abs(Math.sin(ang) * speed) || speed,
            },
          ]);
          createParticles(mouthX, mouthY, 'hsl(20, 100%, 55%)', 10);
        }
      }
    }

    // Move boss fireballs + check paddle hit (a hit costs a life).
    // NOTE: collision is resolved synchronously here (NOT inside the state
    // updater, which runs later during render) so the life is actually lost.
    if (monsterFires.length > 0) {
      const FIRE_R = 11;
      const px1 = paddle.x - FIRE_R;
      const px2 = paddle.x + paddle.width + FIRE_R;
      const py1 = paddle.y - FIRE_R;
      const py2 = paddle.y + paddle.height + FIRE_R;

      let hitPaddle = false;
      const nextFires: typeof monsterFires = [];
      for (const f of monsterFires) {
        // sub-step so a fast fireball can never tunnel through the paddle
        const steps = 4;
        let nx = f.x;
        let ny = f.y;
        let consumed = false;
        for (let s = 0; s < steps; s++) {
          nx += (f.vx * deltaTime) / steps;
          ny += (f.vy * deltaTime) / steps;
          if (nx > px1 && nx < px2 && ny > py1 && ny < py2) {
            hitPaddle = true;
            consumed = true;
            createParticles(nx, ny, 'hsl(15, 100%, 55%)', 24);
            break;
          }
        }
        if (consumed) continue;
        if (ny > GAME_HEIGHT + 20) continue;
        nextFires.push({ ...f, x: nx, y: ny });
      }

                  if (hitPaddle) {
        setMonsterFires([]);
        setScreenShake(14);
        audioManager.playBallLost();
        try { navigator.vibrate?.(200); } catch {}

        setGameState(prev => {
          const newLives = prev.lives - 1;
          if (newLives <= 0) {
            audioManager.setBossMode(false);
            setTimeout(() => onGameOver(), 100);
            return { ...prev, lives: 0, status: 'gameover' };
          }
          return { ...prev, lives: newLives };
        });

        // Full reset like a normal ball loss
        setCombo(0);
        setComboTimer(0);
        setIsFireball(false);
        setIsBigBall(false);
        setIsShock(false);
        setIsAutoPaddle(false);
        setAutoPaddleEndTime(0);
autoPaddleEndTimeRef.current = 0;
shieldEndTimeRef.current = 0;
engineRef.current.isAutoPaddle = false;
paddleRef.current = {
  ...paddleRef.current,
  hasShield: false,
};

        setIsGhostPaddle(false);
        setLasers([]);
        if (laserAutoFireRef.current) {
          clearInterval(laserAutoFireRef.current);
          laserAutoFireRef.current = null;
        }

        setPaddle(prev => ({
          ...prev,
          x: GAME_WIDTH / 2 - PADDLE_WIDTH / 2,
          width: PADDLE_WIDTH,
          hasLaser: false,
          hasMagnet: false,
          hasShield: false,
        }));
        paddleTargetRef.current = GAME_WIDTH / 2 - PADDLE_WIDTH / 2;

        // Fresh ball on paddle ready to launch
        const newBall = {
          id: generateId(),
          position: { x: GAME_WIDTH / 2, y: GAME_HEIGHT - 90 },
          velocity: { dx: 0, dy: 0 },
          radius: BALL_RADIUS,
        };
        magnetBallsRef.current = new Set([newBall.id]);
ballsRef.current = [newBall];
setBalls([newBall]);

        aimAngleRef.current = -Math.PI / 2;

        
      } else {
        setMonsterFires(nextFires);
      }
    }



    // Update balls with sub-stepping for smoothness
    setBalls(prevBalls => {
      const newBalls = prevBalls.map(ball => {
                if (magnetBallsRef.current.has(ball.id)) {
          // Spread stuck balls along the paddle so they are all visible
          const stuckList = Array.from(magnetBallsRef.current);
          const idx = stuckList.indexOf(ball.id);
          const count = stuckList.length;
          const offset = (idx - (count - 1) / 2) * 26;
          return {
            ...ball,
            position: {
              x: paddle.x + paddle.width / 2 + offset,
              y: paddle.y - ball.radius - 1,
            },
            velocity: { dx: 0, dy: 0 },
          };
                }
        
        let { x, y } = ball.position;
        let { dx, dy } = ball.velocity;

        // Sub-step the ball movement for smoother physics
        for (let step = 0; step < numSteps; step++) {
          x += dx * stepDt;
          y += dy * stepDt;

          if (x - ball.radius < 0) {
            x = ball.radius;
            dx = Math.abs(dx);
            if (step === 0) { audioManager.playWallBounce(); impactVibrate(ball.radius); }
          }
          if (x + ball.radius > GAME_WIDTH) {
            x = GAME_WIDTH - ball.radius;
            dx = -Math.abs(dx);
            if (step === 0) { audioManager.playWallBounce(); impactVibrate(ball.radius); }
          }
          if (y - ball.radius < 0) {
            y = ball.radius;
            dy = Math.abs(dy);
            if (step === 0) { audioManager.playWallBounce(); impactVibrate(ball.radius); }
          }
        }

        // Ensure minimum vertical speed
        const speed = Math.sqrt(dx * dx + dy * dy);
        if (speed > 0) {
          const minVerticalRatio = 0.25;
          const minVerticalSpeed = speed * minVerticalRatio;
          if (Math.abs(dy) < minVerticalSpeed) {
            const sign = dy >= 0 ? 1 : -1;
            dy = sign * minVerticalSpeed;
            const newDxMag = Math.sqrt(speed * speed - dy * dy);
            dx = dx >= 0 ? newDxMag : -newDxMag;
          }
        }

        // Always keep the previous position so the renderer can interpolate.
        // Low-RAM devices keep only 2 points (no trail is drawn).
        const previousPosition = ball.history?.[ball.history.length - 1] ?? ball.position;

        const history = lowFx
          ? [previousPosition, { x, y }]
          : [...(ball.history ?? [ball.position]), { x, y }].slice(-12);

        const trimmedHistory = history;

        return {
          ...ball,
          position: { x, y },
          velocity: { dx, dy },
          history: trimmedHistory,
        };
      });

      // Check for balls that fell off
      const aliveBalls = newBalls.filter(ball => {
        // Shield: ball bounces off blue shield line at bottom
        if (paddle.hasShield && ball.velocity.dy > 0 && ball.position.y + ball.radius >= GAME_HEIGHT - 15) {
          ball.position.y = GAME_HEIGHT - 15 - ball.radius;
          ball.velocity.dy = -Math.abs(ball.velocity.dy);
          createParticles(ball.position.x, GAME_HEIGHT - 15, 'hsl(200, 100%, 60%)', 10);
          return true;
        }
        
        if (ball.position.y < GAME_HEIGHT + 50) return true;
        return false;
      });
      
      if (aliveBalls.length === 0 && prevBalls.length > 0) {
        audioManager.playBallLost();
        setGameState(prev => {
          const newLives = prev.lives - 1;
          if (newLives <= 0) {
            setTimeout(() => onGameOver(), 100);
            return { ...prev, lives: 0, status: 'gameover' };
          }
          return { ...prev, lives: newLives };
        });
        
        // Reset ALL active powerups on ball loss
        setCombo(0);
        setComboTimer(0);
        setIsFireball(false);
        setIsBigBall(false);
        setIsShock(false);
        setIsAutoPaddle(false);
        setAutoPaddleEndTime(0);
autoPaddleEndTimeRef.current = 0;
shieldEndTimeRef.current = 0;
engineRef.current.isAutoPaddle = false;
paddleRef.current = {
  ...paddleRef.current,
  hasShield: false,
};

        setIsGhostPaddle(false);
        setPaddle(prev => ({
          ...prev,
          width: PADDLE_WIDTH,
          hasLaser: false,
          hasMagnet: false,
          hasShield: false,
        }));
        if (shieldTimerRef.current) {
          clearTimeout(shieldTimerRef.current);
          shieldTimerRef.current = null;
        }
        if (laserAutoFireRef.current) {
          clearInterval(laserAutoFireRef.current);
          laserAutoFireRef.current = null;
        }
        setLasers([]);
        
        const respawnBall: Ball = {
          id: generateId(),
          position: { x: GAME_WIDTH / 2, y: GAME_HEIGHT - 90 },
          velocity: { dx: 0, dy: 0 },
          radius: BALL_RADIUS,
        };
        magnetBallsRef.current = new Set([respawnBall.id]);
        return [respawnBall];
      }

      return aliveBalls;
    });

    // Check paddle collision
    setBalls(prevBalls => {
      return prevBalls.map(ball => {
        if (magnetBallsRef.current.has(ball.id)) return ball;
        if (ball.velocity.dy <= 0) return ball;
        
        if (checkBallPaddleCollision(ball, paddle)) {
          const angle = calculateBounceAngle(ball, paddle);
          const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2) || ballSpeed;
          
          audioManager.playPaddleHit();
          createParticles(ball.position.x, ball.position.y, 'hsl(180, 100%, 50%)', 4);
          
          if (paddle.hasMagnet && !magnetBallsRef.current.has(ball.id)) {
            magnetBallsRef.current.add(ball.id);
            audioManager.playMagnetCatch();
            return {
              ...ball,
              position: { x: paddle.x + paddle.width / 2, y: paddle.y - ball.radius - 1 },
              velocity: { dx: 0, dy: 0 },
            };
          }
          
          let newDx = Math.sin(angle) * speed;
          let newDy = -Math.abs(Math.cos(angle) * speed);
          
          const minVert = speed * 0.3;
          if (Math.abs(newDy) < minVert) {
            newDy = -minVert;
            const newDxMag = Math.sqrt(speed * speed - newDy * newDy);
            newDx = newDx >= 0 ? newDxMag : -newDxMag;
          }
          
          return {
            ...ball,
            position: { ...ball.position, y: paddle.y - ball.radius - 2 },
            velocity: { dx: newDx, dy: newDy },
          };
        }
        return ball;
      });
    });

    // Update lasers
    setLasers(prevLasers => {
      return prevLasers
        .map(laser => ({ ...laser, y: laser.y - laser.speed * deltaTime }))
        .filter(laser => laser.y > 0);
    });

    // Check laser-brick collisions
    let laserDestroyedBrick = false;
if (!levelCompletingRef.current) {
setLasers(prevLasers => {
  return prevLasers.filter(laser => {
    // Laser vs robots
    for (const robot of robotsRef.current) {
      const w = robot.big ? 60 : 40;
      const h = robot.big ? 100 : 66;

      if (
        laser.x >= robot.x && laser.x <= robot.x + w &&
        laser.y >= robot.y && laser.y <= robot.y + h
      ) {
        createParticles(laser.x, laser.y, '#9be7ff', 6);
        const hp = robot.hp - 1;

        if (hp <= 0) {
          createParticles(robot.x + w / 2, robot.y + h / 2, '#ff8a3d', 12);
          setExplosions(prev => [...prev, {
            id: generateId(),
            x: robot.x + w / 2,
            y: robot.y + h / 2,
            radius: 6,
            maxRadius: 60,
            life: 1,
          }]);
          triggerScreenShake(8);
          audioManager.playExplosion();
          robotsRef.current = robotsRef.current.filter(r => r.id !== robot.id);
        } else {
          robotsRef.current = robotsRef.current.map(r =>
            r.id === robot.id ? { ...r, hp, hitFlash: 1, lastHit: gameTime } : r
          );
        }

        return false;
      }
    }

    // Laser vs drones
    for (const drone of dronesRef.current) {
      const w = 70;
      const h = 70;

      if (
        laser.x >= drone.x && laser.x <= drone.x + w &&
        laser.y >= drone.y && laser.y <= drone.y + h
      ) {
        createParticles(laser.x, laser.y, '#9be7ff', 6);
        const hp = drone.hp - 1;

        if (hp <= 0) {
          createParticles(drone.x + w / 2, drone.y + h / 2, '#ff8a3d', 12);
          setExplosions(prev => [...prev, {
            id: generateId(),
            x: drone.x + w / 2,
            y: drone.y + h / 2,
            radius: 6,
            maxRadius: 60,
            life: 1,
          }]);
          triggerScreenShake(8);
          audioManager.playExplosion();
          dronesRef.current = dronesRef.current.filter(d => d.id !== drone.id);
        } else {
          dronesRef.current = dronesRef.current.map(d =>
            d.id === drone.id ? { ...d, hp, hitFlash: 1, lastHit: gameTime } : d
          );
        }

        return false;
      }
    }

    // Laser vs rocks
    for (const rock of rocksRef.current) {
      const dx = laser.x - rock.x;
      const dy = laser.y - rock.y;
      if (dx * dx + dy * dy <= rock.r * rock.r) {
        createParticles(laser.x, laser.y, '#ffb347', 6);
        const hp = rock.hp - 1;
        if (hp <= 0) {
          createParticles(rock.x, rock.y, '#ffb347', 10);
          createParticles(rock.x, rock.y, '#8a6b4f', 8);
          setExplosions(prev => [...prev, {
            id: generateId(),
            x: rock.x,
            y: rock.y,
            radius: 6,
            maxRadius: rock.r * 3,
            life: 1,
          }]);
          triggerScreenShake(6);
          audioManager.playExplosion();
          rocksRef.current = rocksRef.current.filter(r => r.id !== rock.id);
        } else {
          rocksRef.current = rocksRef.current.map(r => r.id === rock.id ? { ...r, hp } : r);
        }
        return false;
      }
    }
          if (cage && !cage.freed &&
          laser.x >= cage.x && laser.x <= cage.x + cage.size &&
          laser.y >= cage.y && laser.y <= cage.y + cage.size) {
        const hp = cage.hp - 1;
        createParticles(laser.x, laser.y, '#ffcc33', 4);
        if (hp <= 0) {
          setCage({ ...cage, hp: 0, freed: true, freedAt: gameTime });
          createParticles(cage.x + cage.size / 2, cage.y + cage.size / 2, '#66ff88', 24);
          setPowerUps(prev => [...prev, createPowerUp(cage.x + cage.size / 2, cage.y + cage.size)]);
          audioManager.playMonkeyHappy();
          setGameState(prev => ({ ...prev, coins: prev.coins + 10 }));
                    const remainingBreakableBricks = bricksRef.current.filter(b => !b.destroyed && b.type !== 'indestructible').length;
                    if (canCompleteLevelAfterBrickClear(remainingBreakableBricks, prevBrickCountRef.current > 0, false) && rocksRef.current.length === 0 && robotsRef.current.length === 0 && dronesRef.current.length === 0) {
            levelCompletingRef.current = true;
            setTimeout(() => onLevelComplete(), 500);
                    }
        } else {
          setCage({ ...cage, hp });
          audioManager.playCageHit();
        }
        return false;
          }
    for (const brick of bricks) {
      if (!brick.destroyed && checkLaserBrickCollision(laser, brick)) {
            setBricks(prev => {
              const updated = prev.map(b => {
                if (b.id === brick.id && b.type !== 'indestructible') {
                  const newHits = b.hits - 1;
                  if (newHits <= 0) {
                    const score = destroyBrick(b);
                    if (score) onScoreChange(scoreRef.current + score);
                    laserDestroyedBrick = true;
                    return { ...b, hits: 0, destroyed: true };
                  }
                  return { ...b, hits: newHits };
                }
                return b;
              });
              return updated;
            });
            createParticles(laser.x, laser.y, 'hsl(0, 100%, 50%)', 5);
            return false;
          }
        }
        return true;
      });
    });
}
    // Ball vs rocks
    if (rocksRef.current.length > 0) {
      setBalls(prevBalls => prevBalls.map(ball => {
        let hitRock = false;

        rocksRef.current = rocksRef.current.flatMap(rock => {
          const dx = ball.position.x - rock.x;
          const dy = ball.position.y - rock.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > rock.r + ball.radius) return [rock];

          hitRock = true;
          const nx = dist === 0 ? 1 : dx / dist;
          const ny = dist === 0 ? 0 : dy / dist;
          const speed = Math.hypot(ball.velocity.dx, ball.velocity.dy);

                    createParticles(ball.position.x, ball.position.y, '#c9a27a', 5);
          audioManager.playStoneHit();

          ball = {
            ...ball,
            velocity: { dx: nx * speed, dy: ny * speed },
            position: {
              x: rock.x + nx * (rock.r + ball.radius + 1),
              y: rock.y + ny * (rock.r + ball.radius + 1),
            },
          };

          const hp = rock.hp - 1;
          if (hp <= 0) {
            createParticles(rock.x, rock.y, '#8a6b4f', 8);
            createParticles(rock.x, rock.y, '#ffb347', 10);
            setExplosions(prev => [...prev, {
              id: generateId(),
              x: rock.x,
              y: rock.y,
              radius: 6,
              maxRadius: rock.r * 3,
              life: 1,
            }]);
            triggerScreenShake(6);
            audioManager.playExplosion();
            return [];
          }
          return [{ ...rock, hp }];
        });

        return hitRock ? ball : ball;
      }));
    }

    // Ball vs drones
    if (dronesRef.current.length > 0) {
      const hitDrones = new Set<string>();
      const bouncedDrones = new Set<string>();

      for (const ball of balls) {
        for (const drone of dronesRef.current) {
          if (hitDrones.has(drone.id)) continue;

          const w = 70;
          const h = 70;
          const cx = drone.x + w / 2;
          const cy = drone.y + h / 2;

          if (Math.abs(ball.position.x - cx) > w / 2 + ball.radius) continue;
          if (Math.abs(ball.position.y - cy) > h / 2 + ball.radius) continue;
          if (gameTime - (drone.lastHit || 0) < 0.35) continue;

          hitDrones.add(drone.id);
          bouncedDrones.add(ball.id);

          drone.hp -= 1;
          drone.lastHit = gameTime;
          drone.hitFlash = 1;

                    createParticles(cx, cy, '#9be7ff', 5);
          audioManager.playMetalHit();

          if (drone.hp <= 0) {
            createParticles(cx, cy, '#ff8a3d', 12);
            setExplosions(prev => [...prev, {
              id: generateId(), x: cx, y: cy, radius: 6, maxRadius: 60, life: 1,
            }]);
            triggerScreenShake(8);
            audioManager.playExplosion();
          }
        }
      }

      if (hitDrones.size > 0) {
        dronesRef.current = dronesRef.current.filter(d => d.hp > 0);

        setBalls(prev => prev.map(ball => {
          if (!bouncedDrones.has(ball.id)) return ball;
          const pushY = ball.velocity.dy > 0 ? -1 : 1;
          return {
            ...ball,
            position: { x: ball.position.x, y: ball.position.y + pushY * (ball.radius + 8) },
            velocity: { dx: ball.velocity.dx, dy: -ball.velocity.dy },
          };
        }));
      }
    }

    // Ball vs robots — damage once per frame, ball pushed out of the robot
    if (robotsRef.current.length > 0) {
      const hitRobots = new Set<string>();
      const bouncedBalls = new Set<string>();
      const hitRobotByBall = new Map<string, { cx: number; cy: number; w: number; h: number }>();

      for (const ball of balls) {
        for (const robot of robotsRef.current) {
          if (hitRobots.has(robot.id)) continue;

          const w = robot.big ? 60 : 40;
          const h = robot.big ? 100 : 66;
          const cx = robot.x + w / 2;
          const cy = robot.y + h / 2;

          const dx = ball.position.x - cx;
          const dy = ball.position.y - cy;

          if (Math.abs(dx) > w / 2 + ball.radius) continue;
          if (Math.abs(dy) > h / 2 + ball.radius) continue;
          if (gameTime - (robot.lastHit || 0) < 0.35) continue;

          hitRobots.add(robot.id);
          bouncedBalls.add(ball.id);
          hitRobotByBall.set(ball.id, { cx, cy, w, h });

          robot.hp -= 1;
          robot.lastHit = gameTime;
          robot.hitFlash = 1;

                    createParticles(cx, cy, '#ffd166', 5);
          audioManager.playMetalHit();

          if (robot.hp <= 0) {
            createParticles(cx, cy, '#ff8a3d', 12);
            setExplosions(prev => [...prev, {
              id: generateId(),
              x: cx,
              y: cy,
              radius: 6,
              maxRadius: 60,
              life: 1,
            }]);
            triggerScreenShake(8);
            audioManager.playExplosion();
          }
        }
      }

      if (hitRobots.size > 0) {
        robotsRef.current = robotsRef.current.filter(r => r.hp > 0);

        setBalls(prev => prev.map(ball => {
          if (!bouncedBalls.has(ball.id)) return ball;
          const hit = hitRobotByBall.get(ball.id);
          if (!hit) return ball;
          const dx = ball.position.x - hit.cx;
          const dy = ball.position.y - hit.cy;
          const hitSide = Math.abs(dx) / (hit.w / 2) > Math.abs(dy) / (hit.h / 2);

          return {
            ...ball,
            position: {
              x: hitSide ? ball.position.x + (dx > 0 ? 8 : -8) : ball.position.x,
              y: hitSide ? ball.position.y : ball.position.y + (dy > 0 ? 10 : -10),
            },
            velocity: {
              dx: hitSide ? -ball.velocity.dx : ball.velocity.dx,
              dy: hitSide ? ball.velocity.dy : -ball.velocity.dy,
            },
          };
        }));
      }
    }

    // Portals: ball entering A leaves from B (and the other way)
        const portal = portalRef.current;
    if (portal && gameState.level % 10 === 7) {
      portal.ax += Math.sin(gameTime * 0.7) * 0.35;
      portal.ay += Math.cos(gameTime * 0.5) * 0.25;
      portal.bx += Math.cos(gameTime * 0.6) * 0.35;
      portal.by += Math.sin(gameTime * 0.8) * 0.25;
    }
    if (portal && gameTime >= portal.cooldownUntil) {
      const tryTeleport = (ball: any) => {
        const da = Math.hypot(ball.position.x - portal.ax, ball.position.y - portal.ay);
        const db = Math.hypot(ball.position.x - portal.bx, ball.position.y - portal.by);

        if (da < portal.radius + ball.radius) {
          const nx = portal.bx + portal.radius + ball.radius + 10;
          const ny = portal.by;
          return {
            ...ball,
            position: { x: nx, y: ny },
            velocity: { dx: -ball.velocity.dx, dy: -ball.velocity.dy },
            history: [{ x: nx, y: ny }],
          };
        }
        if (db < portal.radius + ball.radius) {
          const nx = portal.ax + portal.radius + ball.radius + 10;
          const ny = portal.ay;
          return {
            ...ball,
            position: { x: nx, y: ny },
            velocity: { dx: -ball.velocity.dx, dy: -ball.velocity.dy },
            history: [{ x: nx, y: ny }],
          };
        }
        return ball;
      };

      let teleported = false;
      setBalls(prev => prev.map(b => {
        const next = tryTeleport(b);
        if (next !== b) teleported = true;
        return next;
      }));
      if (teleported) portal.cooldownUntil = gameTime + 0.9;
    }

    // Check brick collisions
    setBricks(prevBricks => {
      let scoreToAdd = 0;
      const ballsHitBricks = new Set<string>();
      
      const updatedBricks = prevBricks.map(brick => {
        if (brick.destroyed) return brick;
        
        // Ghost bricks: only breakable when visible (phase 0 = visible)
        const isGhostInvisible = brick.type === 'ghost' && Math.floor(gameTime) % 2 === 1;

        for (const ball of balls) {
          if (ballsHitBricks.has(ball.id)) continue;
          
          if (checkBallBrickCollision(ball, brick)) {
            // Ghost bricks: ball passes through when invisible
            if (isGhostInvisible) continue;
            
            if (!isFireball && !isBigBall) {
              ballsHitBricks.add(ball.id);
            }
            
            if (brick.type === 'indestructible') {
              createParticles(ball.position.x, ball.position.y, 'hsl(220, 20%, 60%)', 3);
              return brick;
            }
            
            impactVibrate(ball.radius);
            
            const newHits = brick.hits - ((isFireball || isBigBall) ? brick.hits : 1);
            
            if (newHits <= 0) {
              const score = destroyBrick(brick);
              if (score) scoreToAdd += score;
              
              if (brick.type === 'chain') {
                const chainedBricks = getChainedBricks(brick, prevBricks);
                chainedBricks.forEach(cb => {
                  if (cb.id !== brick.id && !cb.destroyed) {
                    const chainScore = destroyBrick(cb);
                    if (chainScore) scoreToAdd += chainScore;
                  }
                });
              }
              
              // Shock: destroy adjacent bricks
              if (isShock) {
                const brickCenterX = brick.x + brick.width / 2;
                const brickCenterY = brick.y + brick.height / 2;
                
                prevBricks.forEach(nearbyBrick => {
                  if (nearbyBrick.id !== brick.id && !nearbyBrick.destroyed && nearbyBrick.type !== 'indestructible') {
                    const gapX = Math.abs(nearbyBrick.x + nearbyBrick.width / 2 - brickCenterX) - (brick.width / 2 + nearbyBrick.width / 2);
                    const gapY = Math.abs(nearbyBrick.y + nearbyBrick.height / 2 - brickCenterY) - (brick.height / 2 + nearbyBrick.height / 2);
                    
                    if (gapX <= 5 && gapY <= 5) {
                      nearbyBrick.destroyed = true;
                      nearbyBrick.hits = 0;
                      const shockScore = destroyBrick(nearbyBrick);
                      if (shockScore) scoreToAdd += shockScore;
                      createParticles(nearbyBrick.x + nearbyBrick.width / 2, nearbyBrick.y + nearbyBrick.height / 2, 'hsl(55, 100%, 60%)', 8);
                    }
                  }
                });
              }
              
              return { ...brick, hits: 0, destroyed: true };
            }
            
            scoreToAdd += 5;
            createParticles(
              brick.x + brick.width / 2,
              brick.y + brick.height / 2,
              getBrickColor(brick.color),
              4
            );
            
            return { ...brick, hits: newHits };
          }
        }
        return brick;
      });

      // Electric ball: side arcs destroy bricks LEFT and RIGHT only, NOT front/back
      // Ball still bounces off front bricks normally (handled by collision response below)
      if (isShock && !levelCompletingRef.current) {
        balls.forEach(ball => {
          if (ball.velocity.dx === 0 && ball.velocity.dy === 0) return;
          
          updatedBricks.forEach((brick, idx) => {
            if (brick.destroyed || brick.type === 'indestructible') return;
            // Skip bricks already hit by normal front collision this frame
            if (ballsHitBricks.has(ball.id) && checkBallBrickCollision(ball, brick)) return;
            
            const brickCenterX = brick.x + brick.width / 2;
            const brickCenterY = brick.y + brick.height / 2;
            
            const dx = brickCenterX - ball.position.x;
            const dy = brickCenterY - ball.position.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Side arc ONLY: within 45px, brick must be more horizontal than vertical from ball
            // Math.abs(dx) > Math.abs(dy) ensures only LEFT/RIGHT sides, not front/back
            if (dist < 45 + ball.radius && Math.abs(dx) > Math.abs(dy) * 0.8 && Math.abs(dx) > ball.radius) {
              const score = destroyBrick(brick);
              if (score) scoreToAdd += score;
              updatedBricks[idx] = { ...brick, destroyed: true, hits: 0 };
              
              createParticles(brickCenterX, brickCenterY, 'hsl(200, 100%, 70%)', 6);
              createParticles(brickCenterX, brickCenterY, 'hsl(50, 100%, 60%)', 4);
            }
          });
        });
      }

      // Handle explosions affecting bricks
      if (explosions.length > 0 && !levelCompletingRef.current) {
explosions.forEach(explosion => {
        const affectedBricks = getBricksInExplosionRadius(
          { x: explosion.x, y: explosion.y, radius: explosion.maxRadius * 0.8 },
          updatedBricks
        );
        affectedBricks.forEach(brick => {
          const brickIndex = updatedBricks.findIndex(b => b.id === brick.id);
          if (brickIndex !== -1 && !updatedBricks[brickIndex].destroyed) {
            const score = destroyBrick(updatedBricks[brickIndex]);
            if (score) scoreToAdd += score;
            updatedBricks[brickIndex] = { ...updatedBricks[brickIndex], destroyed: true, hits: 0 };
          }
        });
      });
      }
      // Check ball-level coin collisions
      setLevelCoins(prevCoins => {
        return prevCoins.map(coin => {
          if (coin.collected) return coin;
          
          for (const ball of balls) {
            const dx = ball.position.x - coin.x;
            const dy = ball.position.y - coin.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < ball.radius + 12) {
                            // Reduced coin value from coin.value to 1
                            setGameState(prev => ({ ...prev, coins: prev.coins + 1 }));
              createParticles(coin.x, coin.y, 'hsl(45, 100%, 55%)', 10);
              audioManager.playCoinCollect();
              return { ...coin, collected: true };
            }
          }
          return coin;
        });
      });

      if (scoreToAdd > 0) {
        onScoreChange(scoreRef.current + Math.round(scoreToAdd));
      }

      return updatedBricks;
    });

    // Ball-brick collision response
    setBalls(prevBalls => {
      return prevBalls.map(ball => {
        for (const brick of bricks) {
          if (!brick.destroyed && checkBallBrickCollision(ball, brick)) {
            const ballCenterX = ball.position.x;
            const ballCenterY = ball.position.y;
            const brickCenterX = brick.x + brick.width / 2;
            const brickCenterY = brick.y + brick.height / 2;
            
            const dx = ballCenterX - brickCenterX;
            const dy = ballCenterY - brickCenterY;
            
            const overlapX = (ball.radius + brick.width / 2) - Math.abs(dx);
            const overlapY = (ball.radius + brick.height / 2) - Math.abs(dy);
            
            // Electric ball (isShock) bounces normally - does NOT pass through
            if (!isFireball) {
              if (overlapX < overlapY) {
                return {
                  ...ball,
                  velocity: { ...ball.velocity, dx: dx > 0 ? Math.abs(ball.velocity.dx) : -Math.abs(ball.velocity.dx) },
                };
              } else {
                return {
                  ...ball,
                  velocity: { ...ball.velocity, dy: dy > 0 ? Math.abs(ball.velocity.dy) : -Math.abs(ball.velocity.dy) },
                };
              }
            }
          }
        }
        return ball;
      });
    });

    // Update power-ups
    setPowerUps(prevPowerUps => {
      return prevPowerUps.filter(powerUp => {
        const newY = powerUp.y + powerUp.velocity * deltaTime;
        // Clamp powerup X to screen bounds
        if (powerUp.x < 0) powerUp.x = 0;
        if (powerUp.x + powerUp.width > GAME_WIDTH) powerUp.x = GAME_WIDTH - powerUp.width;
        
        if (
          newY + powerUp.height > paddle.y &&
          newY < paddle.y + paddle.height &&
          powerUp.x + powerUp.width > paddle.x &&
          powerUp.x < paddle.x + paddle.width
        ) {
          switch (powerUp.type) {
            case 'widen':
              widenEndTimeRef.current = gameTime + 10;
              setPaddle(prev => ({ ...prev, width: 150 }));
              audioManager.playPaddleExpand();
              break;
            case 'shrink':
              setPaddle(prev => ({ ...prev, width: Math.max(40, prev.width - 20) }));
              setTimeout(() => setPaddle(prev => ({ ...prev, width: PADDLE_WIDTH })), 10000);
              break;
            case 'multiball': {
              setBalls(prev => {
                const newBalls: Ball[] = [];
                prev.forEach(ball => {
                  const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2) || ballSpeed;
                  newBalls.push(ball);
                  newBalls.push({
                    ...ball,
                    id: generateId(),
                    velocity: {
                      dx: (Math.random() - 0.5) * speed * 0.4,
                      dy: -Math.abs(speed),
                    },
                  });
                });
                return newBalls;
              });
              break;
            }
            case 'sevenball': {
              setBalls(prev => {
                const newBalls: Ball[] = [];
                prev.forEach(ball => {
                  const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2) || ballSpeed;
                  newBalls.push(ball);
                  for (let i = 0; i < 6; i++) {
                    const spreadAngle = ((i - 2.5) / 2.5) * (Math.PI * 0.35);
                    newBalls.push({
                      id: generateId(),
                      position: { ...ball.position },
                      velocity: {
                        dx: Math.sin(spreadAngle) * speed,
                        dy: -Math.abs(Math.cos(spreadAngle) * speed),
                      },
                      radius: ball.radius,
                    });
                  }
                });
                return newBalls;
              });
              break;
            }
            case 'bigball':
              setBalls(prev => prev.map(ball => ({
                ...ball,
                radius: BALL_RADIUS * 1.8,
              })));
                            setIsBigBall(true);
              isBigBallActive = true;
              setTimeout(() => {
                setBalls(prev => prev.map(ball => ({
                  ...ball,
                  radius: BALL_RADIUS,
                })));
                setIsBigBall(false);
                isBigBallActive = false;
              }, 15000);
              break;
            case 'slow':
              setBalls(prev => prev.map(ball => ({
                ...ball,
                velocity: {
                  dx: ball.velocity.dx * 0.7,
                  dy: ball.velocity.dy * 0.7,
                },
              })));
              setTimeout(() => {
                setBalls(prev => prev.map(ball => {
                  const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2);
                  if (speed === 0) return ball;
                  const factor = ballSpeed / speed;
                  return { ...ball, velocity: { dx: ball.velocity.dx * factor, dy: ball.velocity.dy * factor } };
                }));
              }, 15000);
              break;
            case 'speedup':
              setBalls(prev => prev.map(ball => ({
                ...ball,
                velocity: {
                  dx: ball.velocity.dx * 1.3,
                  dy: ball.velocity.dy * 1.3,
                },
              })));
              setTimeout(() => {
                setBalls(prev => prev.map(ball => {
                  const speed = Math.sqrt(ball.velocity.dx ** 2 + ball.velocity.dy ** 2);
                  if (speed === 0) return ball;
                  const factor = ballSpeed / speed;
                  return { ...ball, velocity: { dx: ball.velocity.dx * factor, dy: ball.velocity.dy * factor } };
                }));
              }, 15000);
              break;
            case 'extralife':
              setGameState(prev => ({ ...prev, lives: prev.lives + 1 }));
              audioManager.playExtraLife();
              break;
            case 'fireball':
              setIsFireball(true);
              if ((window as any).__fireballTimer) clearTimeout((window as any).__fireballTimer);
              (window as any).__fireballTimer = setTimeout(() => setIsFireball(false), 10000);
              break;
            case 'laser':
              setPaddle(prev => ({ ...prev, hasLaser: true }));
              setTimeout(() => setPaddle(prev => ({ ...prev, hasLaser: false })), 7000);
              break;
            case 'helper':
              helperActiveRef.current = true;
              break;
            case 'magnet':
              setPaddle(prev => ({ ...prev, hasMagnet: true }));
              engineRef.current.hasMagnet = true;
              magnetEndTimeRef.current = nextGameTime + 10;
              break;
            case 'shield': {
  const endTime = nextGameTime + 15;
  shieldEndTimeRef.current = endTime;

  // Update the live paddle immediately for the current physics tick.
  paddleRef.current = {
    ...paddleRef.current,
    hasShield: true,
  };

  // React mirrors the value for rendering/HUD only.
  setPaddle(prev => ({ ...prev, hasShield: true }));
  setShieldEndTime(endTime);
  break;
}

            case 'autopaddle': {
  const endTime = nextGameTime + 15;

  engineRef.current.isAutoPaddle = true;
  autoPaddleEndTimeRef.current = endTime;
  userOverrideRef.current = false;

  // React mirrors the value for the HUD; the engine ref is authoritative.
  setIsAutoPaddle(true);
  setAutoPaddleEndTime(endTime);
  break;
}

            case 'shock':
              setIsShock(true);
              if ((window as any).__shockTimer) clearTimeout((window as any).__shockTimer);
              (window as any).__shockTimer = setTimeout(() => setIsShock(false), 10000);
              break;
            case 'ghost':
              setIsGhostPaddle(true);
              setGhostEndTime(gameTime + 15);
              setTimeout(() => {
                setIsGhostPaddle(false);
                setGhostEndTime(0);
              }, 15000);
              break;
          }
          
          const color = getPowerUpColor(powerUp.type);
          createParticles(powerUp.x + powerUp.width / 2, powerUp.y, color, 10);
          
          if (isNegativePowerUp(powerUp.type)) {
            audioManager.playPowerDown();
          } else {
            audioManager.playPowerUp();
          }
          
          return false;
        }
        
        if (newY > GAME_HEIGHT) return false;
        
        powerUp.y = newY;
        return true;
      });
    });

    // Update coins
    setCoins(prevCoins => {
      return prevCoins.filter(coin => {
        const newY = coin.y + coin.velocity * deltaTime;
        
        if (
          newY + 15 > paddle.y &&
          newY < paddle.y + paddle.height &&
          coin.x + 10 > paddle.x &&
          coin.x - 10 < paddle.x + paddle.width
        ) {
                    // Reduced coin value from coin.value to 1
                    setGameState(prev => ({ ...prev, coins: prev.coins + 1 }));
          createParticles(coin.x, coin.y, 'hsl(45, 100%, 55%)', 8);
          audioManager.playCoinCollect();
          return false;
        }
        
        if (newY > GAME_HEIGHT) return false;
        
        coin.y = newY;
        return true;
      });
    });

    // Update explosions
    setExplosions(prevExplosions => {
      return prevExplosions
        .map(explosion => ({
          ...explosion,
          radius: explosion.radius + deltaTime * 400,
          life: explosion.life - deltaTime * 2,
        }))
        .filter(explosion => explosion.life > 0);
    });

    // Update particles (skip entirely when there are none - avoids a React
    // commit + array allocation on every single frame)
    if (particleCountRef.current > 0) setParticles(prevParticles => {
      const next = prevParticles
        .map(particle => ({
          ...particle,
          x: particle.x + particle.dx * deltaTime,
          y: particle.y + particle.dy * deltaTime,
          dy: particle.dy + 200 * deltaTime,
          life: particle.life - deltaTime * 2,
        }))
        .filter(particle => particle.life > 0);
      particleCountRef.current = next.length;
      return next;
    });
                // ---- Cage: free the monkey ----
      if (cage && !cage.freed) {
      for (const ball of balls) {
        if (
          ball.position.x + ball.radius > cage.x &&
          ball.position.x - ball.radius < cage.x + cage.size &&
          ball.position.y + ball.radius > cage.y &&
          ball.position.y - ball.radius < cage.y + cage.size
        ) {
          // only one hit every 0.3s — otherwise the same ball drains it in a few frames
          if (cage.lastHit && gameTime - cage.lastHit < 0.3) break;

          const damage = isFireball ? 2 : 1;
          const hp = cage.hp - damage;
          createParticles(cage.x + cage.size / 2, cage.y + cage.size / 2, '#ffcc33', 5);

          // same rule as bricks: flip the axis with the smallest overlap
          setBalls(prev => prev.map(b => {
            if (b.id !== ball.id) return b;
            const r = b.radius;
            const bx = b.position.x;
            const by = b.position.y;
            const overlapLeft = (bx + r) - cage.x;
            const overlapRight = (cage.x + cage.size) - (bx - r);
            const overlapTop = (by + r) - cage.y;
            const overlapBottom = (cage.y + cage.size) - (by - r);
            const minX = Math.min(overlapLeft, overlapRight);
            const minY = Math.min(overlapTop, overlapBottom);
            let dx = b.velocity.dx;
            let dy = b.velocity.dy;
            let nx = bx;
            let ny = by;
            if (minX < minY) {
              dx = overlapLeft < overlapRight ? -Math.abs(dx) : Math.abs(dx);
              nx = overlapLeft < overlapRight ? cage.x - r - 1 : cage.x + cage.size + r + 1;
            } else {
              dy = overlapTop < overlapBottom ? -Math.abs(dy) : Math.abs(dy);
              ny = overlapTop < overlapBottom ? cage.y - r - 1 : cage.y + cage.size + r + 1;
            }
            return { ...b, velocity: { dx, dy }, position: { x: nx, y: ny } };
          }));

          if (hp <= 0) {
            setCage({ ...cage, hp: 0, freed: true, freedAt: gameTime, lastHit: gameTime });
            createParticles(cage.x + cage.size / 2, cage.y + cage.size / 2, '#66ff88', 24);
            setPowerUps(prev => [...prev, createPowerUp(cage.x + cage.size / 2, cage.y + cage.size)]);
            audioManager.playMonkeyHappy();
            setGameState(prev => ({ ...prev, coins: prev.coins + 10 }));
            const remainingBreakableBricks = bricksRef.current.filter(b => !b.destroyed && b.type !== 'indestructible').length;
            if (canCompleteLevelAfterBrickClear(remainingBreakableBricks, prevBrickCountRef.current > 0, false) && rocksRef.current.length === 0 && robotsRef.current.length === 0 && dronesRef.current.length === 0) {
              levelCompletingRef.current = true;
              setTimeout(() => onLevelComplete(), 500);
            }
          } else {
            setCage({ ...cage, hp, lastHit: gameTime });
            audioManager.playCageHit();
          }
          break;
        }
      }
      }

    // ---- Alien ships: waves that grow with the level ----
    const shipLevel = gameState.level % 10 === 6;
    const baseShipCount = gameState.level <= 50 ? 2 : gameState.level <= 100 ? 3 : 4;

    const spawnShipWave = (count: number) => {
      const speed = 45 + Math.min(gameState.level * 0.7, 95);
      for (let i = 0; i < count; i++) {
        setTimeout(() => {
          setAlienShips(prev => [...prev, {
            id: generateId(),
            x: 25 + (i % 4) * 92,
            y: 55 + Math.floor(i / 4) * 70,
            width: 54,
            height: 26,
            hp: 5 + Math.min(4, getDifficultyTier(gameState.level)),
            maxHp: 5 + Math.min(4, getDifficultyTier(gameState.level)),
            vx: (Math.random() - 0.5) * speed * 2,
            vy: (Math.random() - 0.5) * speed,
            turnTimer: 0,
            speed,
            type: 'normal',
            sprite: (i + gameState.level) % SHIP_SPRITES.length,
            color: '#7ef0ff',
            hitFlash: 0,
            lastShot: gameTime,
          }]);
          audioManager.playShipArrive();
        }, i * 1000);
      }
    };

    const spawnRobotWave = (count = 4) => {
      const speed = 40 + Math.min(gameState.level * 0.6, 80);
      const patterns: Array<{ big: boolean }> = [
        { big: false }, { big: false }, { big: true }, { big: true },
      ];

      patterns.slice(0, count).forEach((p, i) => {
        setTimeout(() => {
          robotsRef.current = [
            ...robotsRef.current,
            {
              id: generateId(),
              x: 40 + Math.random() * (GAME_WIDTH - 120),
              y: 80 + Math.random() * 80,
              big: p.big,
              hp: (p.big ? 4 : 2) + Math.min(3, getDifficultyTier(gameState.level)),
              maxHp: (p.big ? 4 : 2) + Math.min(3, getDifficultyTier(gameState.level)),
              vx: (Math.random() < 0.5 ? -1 : 1) * speed * 0.8,
              vy: (Math.random() - 0.5) * 30,
              sprite: (i * 2 + Math.floor(Math.random() * 2)) % ROBOT_SPRITES.length,
              lastShot: gameTime,
              hitFlash: 0,
              lastHit: 0,
            },
          ];
          audioManager.playShipArrive();
        }, i * 1000);
      });
    };

    const spawnDroneWave = (count: number) => {
      const speed = 50 + Math.min(gameState.level * 0.7, 90);
      dronesPendingRef.current = count;

      for (let i = 0; i < count; i++) {
        setTimeout(() => {
          dronesRef.current = [
            ...dronesRef.current,
            {
              id: generateId(),
              x: 40 + Math.random() * (GAME_WIDTH - 140),
              y: 90 + Math.random() * 80,
              hp: 5 + Math.min(4, getDifficultyTier(gameState.level)),
              maxHp: 5 + Math.min(4, getDifficultyTier(gameState.level)),
              vx: (Math.random() < 0.5 ? -1 : 1) * speed * 0.8,
              vy: (Math.random() - 0.5) * 25,
              sprite: Math.floor(Math.random() * DRONE_SPRITES.length),
              lastShot: gameTime,
              hitFlash: 0,
              lastHit: 0,
            },
          ];
          dronesPendingRef.current = Math.max(0, dronesPendingRef.current - 1);
          audioManager.playShipArrive();
        }, i * 1000);
      }
    };

    const robotLevel = gameState.level % 10 === 8;
    const droneLevel = gameState.level % 10 === 3;
    const droneCount = gameState.level <= 20 ? 2 : 4;

    if (robotLevel && !levelCompletingRef.current && !robotsSpawnedRef.current && gameTime > 2) {
      robotsSpawnedRef.current = true;
      spawnRobotWave();
    }

    if (droneLevel && !levelCompletingRef.current && !dronesSpawnedRef.current && gameTime > 2) {
      dronesSpawnedRef.current = true;
      spawnDroneWave(droneCount);
    }

    if (shipLevel && !levelCompletingRef.current) {
      if (!alienSpawnedRef.current && gameTime > 2) {
        alienSpawnedRef.current = true;
        alienWaveRef.current = 1;
        spawnShipWave(Math.min(4, baseShipCount));
        alienNextWaveRef.current = gameTime + Math.max(2, 4 - getDifficultyTier(gameState.level) * 0.3);
      } else if (
        alienSpawnedRef.current &&
        alienShips.length === 0 &&
        gameTime >= alienNextWaveRef.current &&
        !levelCompletingRef.current
      ) {
        alienWaveRef.current += 1;
        spawnShipWave(Math.min(4, baseShipCount));
        alienNextWaveRef.current = gameTime + Math.max(2, 4 - getDifficultyTier(gameState.level) * 0.3);
      }
    }

    // ---- Ships fire every 15s, one ship every 3s ----
    if (alienShips.length > 0 && !levelCompletingRef.current && gameTime >= alienNextShotRef.current) {
      const ready = alienShips
        .filter((s: any) => s.hp > 0 && gameTime - (s.lastShot || 0) >= Math.max(3.5, 7 - getDifficultyTier(gameState.level) * 0.5))
        .sort((a: any, b: any) => (a.lastShot || 0) - (b.lastShot || 0));
      const shooter = ready[0];
      if (shooter) {
        alienNextShotRef.current = gameTime + 3;
        setAlienShips(prev => prev.map((s: any) => (s.id === shooter.id ? { ...s, lastShot: gameTime } : s)));
                const bx = shooter.x + shooter.width / 2;
        const by = shooter.y + shooter.height;
                const shipSpeed = 140 + getDifficultyTier(gameState.level) * 15;
                const extra = Math.min(2, getDifficultyTier(gameState.level));
                const volley: any[] = [];
                for (let v = 0; v <= 2 + extra; v++) {
                  volley.push({
                    id: generateId(),
                    x: bx - 4,
                    y: by - v * 16,
                    width: 8,
                    height: 8,
                    speed: shipSpeed,
                    vx: 0,
                  });
                }
                setAlienBullets(prev => [...prev, ...volley]);
      }
    }
    // Robot firing — ONE robot at a time, like the ships
    if (robotsRef.current.length > 0) {
      const interval = Math.max(2.5, 7 - getDifficultyTier(gameState.level) * 0.6);
      const boltSpeed = 135 + getDifficultyTier(gameState.level) * 15;

      if (robotNextShotRef.current === 0) robotNextShotRef.current = gameTime + 1.5;

      if (gameTime >= robotNextShotRef.current) {
        const shooter = robotsRef.current[robotFireIndexRef.current % robotsRef.current.length];

        if (shooter) {
          robotFireIndexRef.current += 1;
          robotNextShotRef.current = gameTime + interval;

          setAlienBullets(prev => [...prev, {
            id: generateId(),
            x: shooter.x + (shooter.big ? 26 : 18),
            y: shooter.y + (shooter.big ? 96 : 64),
            width: 6,
            height: 14,
            speed: boltSpeed,
            vx: 0,
            kind: 'robot',
          } as any]);
        }
      }
    }

    // Drones fire one at a time
    if (dronesRef.current.length > 0) {
      const interval = Math.max(2.5, 7 - getDifficultyTier(gameState.level) * 0.6);
      const boltSpeed = 140 + getDifficultyTier(gameState.level) * 15;

      if (droneNextShotRef.current === 0) droneNextShotRef.current = gameTime + 2;

      if (gameTime >= droneNextShotRef.current) {
        const shooter = dronesRef.current[droneFireIndexRef.current % dronesRef.current.length];

        if (shooter) {
          droneFireIndexRef.current += 1;
          droneNextShotRef.current = gameTime + interval;

          setAlienBullets(prev => [...prev, {
            id: generateId(),
            x: shooter.x + 30,
            y: shooter.y + 70,
            width: 6,
            height: 14,
            speed: boltSpeed,
            vx: 0,
            kind: 'drone',
          }]);
        }
      }
    }

    // Rocks drift and bounce around the play field
    if (rocksRef.current.length > 0) {
      rocksRef.current = rocksRef.current.map(rock => {
        let nx = rock.x + rock.vx * deltaTime;
        let ny = rock.y + rock.vy * deltaTime;
        let vx = rock.vx;
        let vy = rock.vy;

        if (nx - rock.r < 0) { nx = rock.r; vx = Math.abs(vx); }
        if (nx + rock.r > GAME_WIDTH) { nx = GAME_WIDTH - rock.r; vx = -Math.abs(vx); }
        if (ny - rock.r < 110) { ny = 110 + rock.r; vy = Math.abs(vy); }
        if (ny + rock.r > 400) { ny = 400 - rock.r; vy = -Math.abs(vy); }

        return {
          ...rock,
          x: nx,
          y: ny,
          vx,
          vy,
          rotation: rock.rotation + (rock.sprite % 2 === 0 ? 1 : -1) * 0.22 * deltaTime,
        };
      });
    }

    // Rocks come back until the level is finished
    if (
      gameState.level % 10 === 4 &&
      rocksRef.current.length === 0 &&
      !levelCompletingRef.current
    ) {
      if (rockRespawnAtRef.current === 0) {
        rockRespawnAtRef.current = gameTime + 1.5;
      } else if (gameTime >= rockRespawnAtRef.current) {
        rockRespawnAtRef.current = 0;
        spawnRocks();
      }
    } else {
      rockRespawnAtRef.current = 0;
    }

    // ---- Helper drone ----
    const helperStats = getHelperStats(getHelperLevel());
    const helperLevel = helperActiveRef.current;
    const tier = getDifficultyTier(gameState.level);

    if (helperLevel) {
      // Slow left-right patrol above the paddle
      const range = GAME_WIDTH / 2 - 60;
      const targetX = GAME_WIDTH / 2 + Math.sin(gameTime * 0.8) * range - 22;
      helperDroneRef.current.x += (targetX - helperDroneRef.current.x) * 0.06;
      helperDroneRef.current.y = paddle.y - 78;

      // Continuous fire, faster as the level grows
      const helperInterval = Math.max(0.45, helperStats.interval - tier * 0.05);

      if (gameTime >= helperDroneRef.current.nextShot && !levelCompletingRef.current) {
        helperDroneRef.current.nextShot = gameTime + helperInterval;

        const hx = helperDroneRef.current.x + 22;
        const hy = helperDroneRef.current.y + 10;

        let targetX = hx;
        let targetY = hy - 100;
        let bestDist = Infinity;

        const consider = (tx: number, ty: number) => {
          const d = (tx - hx) * (tx - hx) + (ty - hy) * (ty - hy);
          if (d < bestDist) { bestDist = d; targetX = tx; targetY = ty; }
        };

        for (const s of alienShips) {
          if (s.hp > 0) consider(s.x + s.width / 2, s.y + s.height / 2);
        }
        for (const r of robotsRef.current) {
          consider(r.x + (r.big ? 30 : 20), r.y + (r.big ? 50 : 33));
        }
        for (const d of dronesRef.current) {
          consider(d.x + 35, d.y + 35);
        }
        for (const rock of rocksRef.current) {
          consider(rock.x, rock.y);
        }
        if (cageRef.current && !cageRef.current.freed) {
          consider(cageRef.current.x + cageRef.current.size / 2, cageRef.current.y + cageRef.current.size / 2);
        }

        for (const brick of bricksRef.current) {
          if (!brick.destroyed) consider(brick.x + brick.width / 2, brick.y + brick.height / 2);
        }

        let vx = 0;
        let vy = -1;
        if (Number.isFinite(bestDist)) {
          const dx = targetX - hx;
          const dy = targetY - hy;
          const len = Math.hypot(dx, dy) || 1;
          vx = dx / len;
          vy = dy / len;
        }

        const speed = helperStats.speed;
        const spread = helperStats.shots === 2 ? 0.22 : 0;

        for (let k = 0; k < helperStats.shots; k++) {
          const ang = Math.atan2(vy, vx) + (k === 0 ? -spread : spread);
          helperShotsRef.current.push({
            id: generateId(),
            x: hx,
            y: hy,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            speed,
          });
        }
      }
    }

    if (helperShotsRef.current.length > 0) {
      helperShotsRef.current = helperShotsRef.current
        .map(s => ({
          ...s,
          x: s.x + (s.vx || 0) * deltaTime,
          y: s.y + (s.vy ?? -s.speed) * deltaTime,
        }))
        .filter(s => s.y > -20 && s.x > -20 && s.x < GAME_WIDTH + 20);

      // Helper shots need more hits early, fewer later
      const hitsNeeded = Math.min(
        Math.max(1, 4 - Math.floor(tier / 2)),
        Math.max(1, helperStats.hitsToBreak),
      );

      for (const shot of helperShotsRef.current) {
        let consumed = false;

        // 1) enemies first — ships, robots, drones
        for (const ship of alienShips) {
          if (ship.hp <= 0) continue;
          if (shot.x >= ship.x && shot.x <= ship.x + ship.width && shot.y <= ship.y + ship.height && shot.y >= ship.y) {
            const n = (helperHitsRef.current.get(ship.id) ?? 0) + 1;
            createParticles(shot.x, shot.y, '#7fe6ff', 3);
            if (n >= hitsNeeded) {
              helperHitsRef.current.delete(ship.id);
              setAlienShips(prev => prev.map(s => s.id === ship.id ? { ...s, hp: 0 } : s));
            } else {
              helperHitsRef.current.set(ship.id, n);
            }
            consumed = true;
            break;
          }
        }

        if (!consumed) {
          for (const robot of robotsRef.current) {
            const w = robot.big ? 60 : 40;
            const h = robot.big ? 100 : 66;
            if (shot.x >= robot.x && shot.x <= robot.x + w && shot.y <= robot.y + h && shot.y >= robot.y) {
              const n = (helperHitsRef.current.get(robot.id) ?? 0) + 1;
              createParticles(shot.x, shot.y, '#7fe6ff', 3);
              if (n >= hitsNeeded) {
                helperHitsRef.current.delete(robot.id);
                robot.hp = 0;
                robotsRef.current = robotsRef.current.filter(r => r.id !== robot.id);
              } else {
                helperHitsRef.current.set(robot.id, n);
              }
              consumed = true;
              break;
            }
          }
        }

        if (!consumed) {
          for (const drone of dronesRef.current) {
            if (shot.x >= drone.x && shot.x <= drone.x + 70 && shot.y <= drone.y + 70 && shot.y >= drone.y) {
              const n = (helperHitsRef.current.get(drone.id) ?? 0) + 1;
              createParticles(shot.x, shot.y, '#7fe6ff', 3);
              if (n >= hitsNeeded) {
                helperHitsRef.current.delete(drone.id);
                drone.hp = 0;
                dronesRef.current = dronesRef.current.filter(d => d.id !== drone.id);
              } else {
                helperHitsRef.current.set(drone.id, n);
              }
              consumed = true;
              break;
            }
          }
        }

        // 1b) asteroids
        if (!consumed) {
          for (const rock of rocksRef.current) {
            const dx = shot.x - rock.x;
            const dy = shot.y - rock.y;
            if (dx * dx + dy * dy <= rock.r * rock.r) {
              const n = (helperHitsRef.current.get(rock.id) ?? 0) + 1;
              createParticles(shot.x, shot.y, '#7fe6ff', 3);
              if (n >= hitsNeeded) {
                helperHitsRef.current.delete(rock.id);
                createParticles(rock.x, rock.y, '#8a6b4f', 10);
                rocksRef.current = rocksRef.current.filter(r => r.id !== rock.id);
              } else {
                helperHitsRef.current.set(rock.id, n);
              }
              consumed = true;
              break;
            }
          }
        }



        // 1c) cage
        if (!consumed && cageRef.current && !cageRef.current.freed) {
          const cg = cageRef.current;
          if (shot.x >= cg.x && shot.x <= cg.x + cg.size && shot.y >= cg.y && shot.y <= cg.y + cg.size * 1.3) {
            const n = (helperHitsRef.current.get('cage') ?? 0) + 1;
            createParticles(shot.x, shot.y, '#7fe6ff', 3);
            if (n >= hitsNeeded) {
              helperHitsRef.current.delete('cage');
              const hp = cg.hp - 1;
              if (hp <= 0) {
                setCage({ ...cg, hp: 0, freed: true, freedAt: gameTime });
                createParticles(cg.x + cg.size / 2, cg.y + cg.size / 2, '#66ff88', 24);
                audioManager.playMonkeyHappy();
                setGameState(prev => ({ ...prev, coins: prev.coins + 10 }));
              } else {
                setCage({ ...cg, hp });
              }
            } else {
              helperHitsRef.current.set('cage', n);
            }
            consumed = true;
          }
        }



        // 2) otherwise bricks
        if (!consumed) {
          const brick = bricksRef.current.find(b =>
            !b.destroyed && b.type !== 'indestructible' &&
            shot.x >= b.x && shot.x <= b.x + b.width &&
            shot.y <= b.y + b.height && shot.y >= b.y
          );
          if (brick) {
            const n = (helperHitsRef.current.get(brick.id) ?? 0) + 1;
            createParticles(shot.x, shot.y, '#7fe6ff', 3);
            if (n >= hitsNeeded) {
              helperHitsRef.current.delete(brick.id);
              setBricks(prev => prev.map(b => b.id === brick.id ? { ...b, hits: 0, destroyed: true } : b));
              destroyBrick(brick, false);
            } else {
              helperHitsRef.current.set(brick.id, n);
            }
            consumed = true;
          }
        }

        if (consumed) shot.y = -100;
      }
    }

    // Update alien ships
    if (alienShips.length > 0 && !levelCompletingRef.current) {
      setAlienShips(prev => {
        let scoreToAdd = 0;
        let updated = updateAlienShips(prev, deltaTime);

        // Check ball-ship collisions
        updated = updated.map(ship => {
          if (ship.hp <= 0) return ship;
          for (const ball of balls) {
                        if (checkBallShipCollision(ball.position.x, ball.position.y, ball.radius, ship)) {
              // ignore repeat hits from the same ball while it is inside the ship
              if (ship.lastHit && gameTime - ship.lastHit < 0.35) return ship;

                            const newHp = ship.hp - (isFireball ? 2 : 1);
              audioManager.playMetalHit();

              // bounce the ball away, like hitting a brick
              setBalls(prev => prev.map(b => {
                if (b.id !== ball.id) return b;

                const shipCx = ship.x + ship.width / 2;
                const shipCy = ship.y + ship.height / 2;
                const dx = b.position.x - shipCx;
                const dy = b.position.y - shipCy;

                const hitSide = Math.abs(dx) / (ship.width / 2) > Math.abs(dy) / (ship.height / 2);

                return {
                  ...b,
                  velocity: hitSide
                    ? { dx: -b.velocity.dx, dy: b.velocity.dy }
                    : { dx: b.velocity.dx, dy: -b.velocity.dy },
                  position: {
                    x: hitSide ? b.position.x + (dx > 0 ? 8 : -8) : b.position.x,
                    y: hitSide ? b.position.y : b.position.y + (dy > 0 ? 10 : -10),
                  },
                };
              }));

              if (newHp <= 0) {
                scoreToAdd += getShipScore(ship);
                createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, '#ffaa00', 15);
                triggerScreenShake(ship.type === 'boss' ? 12 : 5);
                audioManager.playShipDestroy();
                setExplosions(prev => [...prev, {
                  id: generateId(),
                  x: ship.x + ship.width / 2,
                  y: ship.y + ship.height / 2,
                  radius: 8,
                  maxRadius: 55,
                  life: 1,
                }]);
                createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, '#ffcc33', 6);
                createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, '#ff5533', 6);
                const powerUp = createPowerUp(ship.x + ship.width / 2, ship.y + ship.height);
                setPowerUps(p => [...p, powerUp]);
              }
              return { ...ship, hp: Math.max(0, newHp), hitFlash: 1, lastHit: gameTime };
                        }
          }
          return ship;
        });

        // Check laser-ship collisions
        setLasers(prevLasers => {
          return prevLasers.filter(laser => {
            for (let i = 0; i < updated.length; i++) {
              const ship = updated[i];
              if (ship.hp <= 0) continue;
              if (checkLaserShipCollision(laser.x, laser.y, ship)) {
                const newHp = ship.hp - 1;
                createParticles(laser.x, laser.y, '#ff4444', 5);
                if (newHp <= 0) {
                  scoreToAdd += getShipScore(ship);
                  createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, '#ffaa00', 15);
                  triggerScreenShake(ship.type === 'boss' ? 12 : 5);
                  setExplosions(prev => [...prev, {
                    id: generateId(),
                    x: ship.x + ship.width / 2,
                    y: ship.y + ship.height / 2,
                    radius: 8,
                    maxRadius: 55,
                    life: 1,
                  }]);
                  createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, '#ffcc33', 6);
                  createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, '#ff5533', 6);
                  const powerUp = createPowerUp(ship.x + ship.width / 2, ship.y + ship.height);
                  setPowerUps(p => [...p, powerUp]);
                }
                updated[i] = { ...ship, hp: Math.max(0, newHp), hitFlash: 1 };
                return false;
              }
            }
            return true;
          });
        });

        // Ships no longer shoot bullets - they are just obstacles to destroy

        if (scoreToAdd > 0) {
          onScoreChange(scoreRef.current + scoreToAdd);
        }

        // Remove destroyed ships (keep for a frame to render explosion)
        return updated.filter(s => s.hp > 0 || s.hitFlash > 0);
      });
    }

    // Robots drift and bounce in the upper play field
    if (robotsRef.current.length > 0) {
      robotsRef.current = robotsRef.current.map(robot => {
        const halfW = robot.big ? 30 : 20;
        let nx = robot.x + robot.vx * deltaTime;
        let ny = robot.y + robot.vy * deltaTime;
        let vx = robot.vx;
        let vy = robot.vy;

        if (nx < 10) { nx = 10; vx = Math.abs(vx); }
        if (nx > GAME_WIDTH - halfW * 2 - 10) { nx = GAME_WIDTH - halfW * 2 - 10; vx = -Math.abs(vx); }
        if (ny < 60) { ny = 60; vy = Math.abs(vy); }
        if (ny > 190) { ny = 190; vy = -Math.abs(vy); }

        return { ...robot, x: nx, y: ny, vx, vy, hitFlash: Math.max(0, robot.hitFlash - deltaTime * 4) };
      });
    }

    // Robots come back until the level is finished
    if (
      gameState.level % 10 === 8 &&
      robotsSpawnedRef.current &&
      robotsRef.current.length === 0 &&
      !levelCompletingRef.current
    ) {
      if (robotRespawnAtRef.current === 0) {
        robotRespawnAtRef.current = gameTime + 1.5;
      } else if (gameTime >= robotRespawnAtRef.current) {
        robotRespawnAtRef.current = 0;
        spawnRobotWave(gameState.level <= 20 ? 2 : 4);
      }
    } else {
      robotRespawnAtRef.current = 0;
    }

    // Drones hover and bounce in the upper play field
    if (dronesRef.current.length > 0) {
      dronesRef.current = dronesRef.current.map(drone => {
        let nx = drone.x + drone.vx * deltaTime;
        let ny = drone.y + drone.vy * deltaTime;
        let vx = drone.vx;
        let vy = drone.vy;

        if (nx < 10) { nx = 10; vx = Math.abs(vx); }
        if (nx > GAME_WIDTH - 90) { nx = GAME_WIDTH - 90; vx = -Math.abs(vx); }
        if (ny < 70) { ny = 70; vy = Math.abs(vy); }
        if (ny > 200) { ny = 200; vy = -Math.abs(vy); }

        return { ...drone, x: nx, y: ny, vx, vy, hitFlash: Math.max(0, drone.hitFlash - deltaTime * 4) };
      });
    }

    // Drones come back after the field is clear
    if (
      droneLevel &&
      dronesSpawnedRef.current &&
      dronesPendingRef.current === 0 &&
      dronesRef.current.length === 0 &&
      !levelCompletingRef.current
    ) {
      if (droneRespawnAtRef.current === 0) {
        droneRespawnAtRef.current = gameTime + 1.5;
      } else if (gameTime >= droneRespawnAtRef.current) {
        droneRespawnAtRef.current = 0;
        spawnDroneWave(droneCount);
      }
    } else {
      droneRespawnAtRef.current = 0;
    }

    // Update alien bullets
    if (alienBullets.length > 0) {
      setAlienBullets(prev => {
        return prev.filter(bullet => {
                    bullet.y += bullet.speed * deltaTime;
          bullet.x += (bullet.vx || 0) * deltaTime;
          if (bullet.y > GAME_HEIGHT || bullet.x < -20 || bullet.x > GAME_WIDTH + 20) return false;

          // Check if bullet hits paddle
          if (
            bullet.y + bullet.height >= paddle.y &&
            bullet.y <= paddle.y + paddle.height &&
            bullet.x + bullet.width >= paddle.x &&
            bullet.x <= paddle.x + paddle.width
          ) {
            // Shield blocks bullets
            if (paddle.hasShield) {
              createParticles(bullet.x, bullet.y, 'hsl(200, 100%, 60%)', 5);
              return false;
            }
                      // Same effect as losing a ball
            if (gameTime - (lastBulletHitRef.current || 0) < 1.2) return false;
            lastBulletHitRef.current = gameTime;
            audioManager.playBallLost();
            try { navigator.vibrate?.(200); } catch {}
            createParticles(bullet.x, bullet.y, '#ff4444', 10);
            triggerScreenShake(14);
            setGameState(prev => {
              const newLives = prev.lives - 1;
              if (newLives <= 0) {
                setTimeout(() => onGameOver(), 100);
                return { ...prev, lives: 0, status: 'gameover' };
              }
              return { ...prev, lives: newLives };
            });
            setCombo(0);
            setComboTimer(0);
            setIsFireball(false);
            setIsBigBall(false);
            setIsShock(false);
            return false;
          }
          return true;
        });
      });
    }
        // Check if level is complete (all bricks destroyed)
    checkLevelComplete();

    // Rendering is handled once per animation frame by useGameLoop.
  }, [gameState.level, createParticles, destroyBrick, onScoreChange, onLevelComplete, onGameOver, setGameState, setBricks, triggerScreenShake, handleExplosion, checkLevelComplete, fireLaser, isMonster, spawnRocks]);

  useGameLoop(gameLoop, gameState.status === 'playing', (alpha) => {
    renderAlphaRef.current = typeof alpha === 'number' && alpha >= 0 && alpha <= 1 ? alpha : 1;
    renderRef.current();
  });

  // ---- Single render path -------------------------------------------------
  // The complete drawing body lives here and reads the SAME authoritative refs
  // the physics writes, so nothing is ever a frame behind.
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const lowFx = LOW_RAM || isLowQuality();

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const paddle = paddleRef.current;
    const balls = ballsRef.current;
    const bricks = bricksRef.current;
    const powerUps = powerUpsRef.current;
    const particles = particlesRef.current;
    const lasers = lasersRef.current;
    const coins = coinsRef.current;
    const explosions = explosionsRef.current;
    const levelCoins = levelCoinsRef.current;
    const plane = planeRef.current;
    const alienShips = alienShipsRef.current;
        const cage = cageRef.current;
    const alienBullets = alienBulletsRef.current;
    const isFireball = isFireballRef.current;
    const isBigBall = isBigBallRef.current;
    const isShock = isShockRef.current;
    const isAutoPaddle = isAutoPaddleRef.current;
    const autoPaddleEndTime = autoPaddleEndTimeRef.current;
    const isGhostPaddle = isGhostPaddleRef.current;
    const screenShake = screenShakeRef.current;
    const combo = comboRef.current;
    const gameTime = gameTimeRef.current;
    const monsterHp = monsterHpRef.current;
    const monsterFires = monsterFiresRef.current;

    // Reset transform fully to prevent drift between frames
    ctx.setTransform(1, 0, 0, 1, 0, 0);
        const dpr = getDeviceDpr();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw cached background (image + darkening gradient + static stars).
    // Rebuilt only when size/dpr changes or the image finishes loading —
    // avoids per-frame gradient allocation and 50-arc star loop that was
    // spiking CPU and heating the phone.
    const canvasWidth = ctx.canvas.width / dpr;
    const canvasHeight = ctx.canvas.height / dpr;

    const cache = bgCacheRef.current;
    const cacheSize = bgCacheSizeRef.current;
    const needsRebuild =
      !cache ||
      !cacheSize ||
      cacheSize.w !== canvasWidth ||
      cacheSize.h !== canvasHeight ||
      cacheSize.dpr !== dpr ||
      (cache && !cache.dataset?.hasImage && bgImageRef.current);

    if (needsRebuild) {
      const off = document.createElement('canvas');
      off.width = Math.max(1, Math.floor(canvasWidth * dpr));
      off.height = Math.max(1, Math.floor(canvasHeight * dpr));
      const octx = off.getContext('2d');
      if (octx) {
        octx.scale(dpr, dpr);
        if (bgImageRef.current) {
          const img = bgImageRef.current;
          const canvasAspect = canvasWidth / canvasHeight;
          const imgAspect = img.width / img.height;
          let drawW, drawH, drawX, drawY;
          if (imgAspect > canvasAspect) {
            drawH = canvasHeight;
            drawW = canvasHeight * imgAspect;
            drawX = (canvasWidth - drawW) / 2;
            drawY = 0;
          } else {
            drawW = canvasWidth;
            drawH = canvasWidth / imgAspect;
            drawX = 0;
            drawY = (canvasHeight - drawH) / 2;
          }
          octx.drawImage(img, drawX, drawY, drawW, drawH);

          const cx = canvasWidth / 2;
          const cy = canvasHeight / 2;
          const rMax = Math.hypot(cx, cy);
          const grad = octx.createRadialGradient(cx, cy, 0, cx, cy, rMax);
          grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.32)');
          grad.addColorStop(0.35, 'rgba(0, 0, 0, 0.18)');
          grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.05)');
          octx.fillStyle = grad;
          octx.fillRect(0, 0, canvasWidth, canvasHeight);
          off.dataset.hasImage = '1';
        } else {
          octx.fillStyle = '#0a0a1a';
          octx.fillRect(0, 0, canvasWidth, canvasHeight);
        }

        octx.fillStyle = 'white';
        octx.globalAlpha = 0.6;
        for (let i = 0; i < 50; i++) {
          const x = (Math.sin(i * 123.45) * 0.5 + 0.5) * canvasWidth;
          const y = (Math.cos(i * 678.90) * 0.5 + 0.5) * canvasHeight;
          const size = (i % 3) + 0.5;
          octx.beginPath();
          octx.arc(x, y, size, 0, Math.PI * 2);
          octx.fill();
        }
        octx.globalAlpha = 1;
      }
      bgCacheRef.current = off;
      bgCacheSizeRef.current = { w: canvasWidth, h: canvasHeight, dpr };
    }

    const bg = bgCacheRef.current;
    if (bg) {
      ctx.drawImage(bg, 0, 0, canvasWidth, canvasHeight);
    } else {
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // Apply screen shake ONLY to game elements (not background)
    ctx.save();
    if (screenShake > 0) {
      const shakeX = Math.max(-5, Math.min(5, (Math.random() - 0.5) * screenShake));
      const shakeY = Math.max(-5, Math.min(5, (Math.random() - 0.5) * screenShake));
      ctx.translate(shakeX, shakeY);
    }

    // Draw shield - solid blue line that bounces ball
    if (paddle.hasShield) {
      ctx.save();
      ctx.shadowColor = 'hsl(200, 100%, 60%)';
      ctx.shadowBlur = 6;
      ctx.strokeStyle = 'hsl(200, 100%, 70%)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, GAME_HEIGHT - 15);
      ctx.lineTo(GAME_WIDTH, GAME_HEIGHT - 15);
      ctx.stroke();
      // Wider glow
      ctx.strokeStyle = 'hsla(200, 100%, 60%, 0.3)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, GAME_HEIGHT - 15);
      ctx.lineTo(GAME_WIDTH, GAME_HEIGHT - 15);
      ctx.stroke();
      ctx.restore();
    }

    // Draw rocket/plane with monkey
    if (plane) {
      ctx.save();
      ctx.translate(plane.x, plane.y);
      
      // Rocket flame/exhaust
      const flameFlicker = Math.sin(gameTime * 20) * 3;
      ctx.fillStyle = 'hsl(25, 100%, 55%)';
      ctx.beginPath();
      ctx.moveTo(-28, -5);
      ctx.lineTo(-40 - flameFlicker, 0);
      ctx.lineTo(-28, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'hsl(40, 100%, 65%)';
      ctx.beginPath();
      ctx.moveTo(-28, -3);
      ctx.lineTo(-35 - flameFlicker * 0.7, 0);
      ctx.lineTo(-28, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'hsl(55, 100%, 85%)';
      ctx.beginPath();
      ctx.moveTo(-28, -1.5);
      ctx.lineTo(-31 - flameFlicker * 0.3, 0);
      ctx.lineTo(-28, 1.5);
      ctx.closePath();
      ctx.fill();
      
      // Rocket body
      const bodyGrad = ctx.createLinearGradient(0, -12, 0, 12);
      bodyGrad.addColorStop(0, 'hsl(210, 15%, 88%)');
      bodyGrad.addColorStop(0.25, 'hsl(215, 12%, 72%)');
      bodyGrad.addColorStop(0.6, 'hsl(220, 15%, 52%)');
      bodyGrad.addColorStop(1, 'hsl(225, 20%, 35%)');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(28, -10, -26, -10);
      ctx.lineTo(-26, 10);
      ctx.quadraticCurveTo(28, 10, 32, 0);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = 'hsl(0, 80%, 55%)';
      ctx.beginPath();
      ctx.roundRect(-20, -10, 8, 20, 0);
      ctx.fill();
      
      // Cockpit window
      const cockpitGrad = ctx.createRadialGradient(16, -3, 0, 16, -3, 8);
      cockpitGrad.addColorStop(0, 'hsl(195, 100%, 88%)');
      cockpitGrad.addColorStop(0.5, 'hsl(200, 90%, 62%)');
      cockpitGrad.addColorStop(1, 'hsl(210, 80%, 42%)');
      ctx.fillStyle = cockpitGrad;
      ctx.beginPath();
      ctx.ellipse(16, -1, 9, 6, 0, -Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(13, -4, 4, 2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      
      // Fins
      ctx.fillStyle = 'hsl(220, 70%, 45%)';
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.lineTo(-24, -22);
      ctx.lineTo(-8, -10);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-24, 22);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(30, -2);
      ctx.quadraticCurveTo(22, -9, -22, -9);
      ctx.stroke();

      // === MONKEY with throw animation ===
      const throwAnim = planeThrowAnimRef.current;
      const isThrowingOrJustThrew = throwAnim > 0;
      const throwProgress = 1 - throwAnim; // 0 = just threw, 1 = fully recovered
      
      // Monkey body (brown)
      ctx.fillStyle = 'hsl(25, 60%, 40%)';
      ctx.beginPath();
      ctx.ellipse(8, -18, 7, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Monkey head
      ctx.fillStyle = 'hsl(25, 55%, 45%)';
      ctx.beginPath();
      ctx.arc(8, -27, 8, 0, Math.PI * 2);
      ctx.fill();
      
      // Monkey face (lighter)
      ctx.fillStyle = 'hsl(28, 50%, 62%)';
      ctx.beginPath();
      ctx.ellipse(8, -25, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      
      // Monkey eyes
      ctx.fillStyle = 'hsl(240, 30%, 15%)';
      ctx.beginPath();
      ctx.arc(5, -28, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(11, -28, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(5.6, -28.5, 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(11.6, -28.5, 0.6, 0, Math.PI * 2);
      ctx.fill();
      
      // Monkey mouth - BIG SMILE when throwing!
      if (isThrowingOrJustThrew) {
        // Big funny smile during throw
        ctx.fillStyle = 'hsl(240, 30%, 15%)';
        ctx.beginPath();
        ctx.arc(8, -23, 4, 0, Math.PI);
        ctx.fill();
        // White teeth
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(8, -23, 3, 0.1, Math.PI - 0.1);
        ctx.fill();
        // Tongue
        ctx.fillStyle = 'hsl(0, 70%, 55%)';
        ctx.beginPath();
        ctx.ellipse(8, -21, 2, 1.5, 0, 0, Math.PI);
        ctx.fill();
      } else {
        // Normal smile
        ctx.strokeStyle = 'hsl(240, 30%, 20%)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(8, -24, 2.5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      
      // Monkey ears
      ctx.fillStyle = 'hsl(25, 55%, 45%)';
      ctx.beginPath();
      ctx.arc(0, -27, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(16, -27, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'hsl(350, 50%, 65%)';
      ctx.beginPath();
      ctx.arc(0, -27, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(16, -27, 2, 0, Math.PI * 2);
      ctx.fill();
      
      // Monkey arms - animate throw!
      ctx.strokeStyle = 'hsl(25, 55%, 40%)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      
      if (isThrowingOrJustThrew) {
        // Throwing animation - arms swing forward and down
        const armAngle = Math.sin(throwProgress * Math.PI) * 0.8;
        // Left arm swinging forward
        ctx.beginPath();
        ctx.moveTo(2, -16);
        ctx.lineTo(-3 + Math.sin(armAngle) * 15, -8 + Math.cos(armAngle) * 12);
        ctx.stroke();
        // Right arm swinging forward
        ctx.beginPath();
        ctx.moveTo(14, -16);
        ctx.lineTo(19 + Math.sin(armAngle) * 15, -8 + Math.cos(armAngle) * 12);
        ctx.stroke();
      } else {
        // Normal arms holding position
        ctx.beginPath();
        ctx.moveTo(2, -16);
        ctx.lineTo(-3, -8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(14, -16);
        ctx.lineTo(19, -8);
        ctx.stroke();
      }
      
      // Power-up package
      if (plane.hasPowerUp) {
        ctx.shadowColor = 'hsl(50, 100%, 60%)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = 'hsl(50, 100%, 55%)';
        ctx.beginPath();
        ctx.roundRect(-4, 8, 14, 10, 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'hsl(0, 80%, 55%)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(3, 8); ctx.lineTo(3, 18);
        ctx.moveTo(-4, 13); ctx.lineTo(10, 13);
        ctx.stroke();
        ctx.fillStyle = 'hsl(0, 80%, 60%)';
        ctx.beginPath();
        ctx.ellipse(1, 8, 3, 2, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(5, 8, 3, 2, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      
      ctx.restore();
    }

    // Draw level coins
    levelCoins.forEach(coin => {
      if (coin.collected) return;
      
      const pulse = 1 + Math.sin(gameTime * 4) * 0.1;
      
      ctx.fillStyle = 'hsl(45, 100%, 55%)';
      ctx.shadowColor = 'hsl(45, 100%, 55%)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 10 * pulse, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.strokeStyle = 'hsl(35, 100%, 40%)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 6 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      
      ctx.fillStyle = 'hsl(35, 100%, 35%)';
      ctx.font = 'bold 10px Rajdhani';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', coin.x, coin.y);
      ctx.shadowBlur = 0;
    });

    // Draw explosions
    explosions.forEach(explosion => {
      const gradient = ctx.createRadialGradient(
        explosion.x, explosion.y, 0,
        explosion.x, explosion.y, explosion.radius
      );
      gradient.addColorStop(0, `hsla(50, 100%, 70%, ${explosion.life * 0.8})`);
      gradient.addColorStop(0.3, `hsla(25, 100%, 55%, ${explosion.life * 0.6})`);
      gradient.addColorStop(0.7, `hsla(0, 100%, 50%, ${explosion.life * 0.3})`);
      gradient.addColorStop(1, 'hsla(0, 100%, 50%, 0)');
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(explosion.x, explosion.y, explosion.radius, 0, Math.PI * 2);
      ctx.fill();
    });

    // Alien ships removed

    // Draw bricks with premium 3D rendering.
    // #1/#5: Ghost bricks always render fully — no alpha oscillation — so the
    // background stays visually stable. Collision toggling (pass-through) is
    // handled separately in the physics step.
    const entranceT = Math.min(1, (performance.now() - levelStartTimeRef.current) / ENTRANCE_MS);

    if (isMonster) {
      // Boss body: paint the monster artwork onto the surviving brick chunks
      const img = getMonsterImage(gameState.level);
      const alive = bricks.filter(b => !b.destroyed);
      const bodyDx = alive.length ? alive[0].x - (alive[0].originalX ?? alive[0].x) : 0;
      const ready = img.complete && img.naturalWidth > 0;

      bricks.forEach(brick => {
        if (brick.destroyed) return;
        const col = Math.round(((brick.originalX ?? brick.x) - MONSTER_START_X) / MONSTER_BRICK_WIDTH);
        const row = Math.round((brick.y - MONSTER_START_Y) / MONSTER_BRICK_HEIGHT);
        if (!ready || col < 0 || row < 0 || col >= MONSTER_COLS || row >= MONSTER_ROWS) {
          drawPremiumBrick(ctx, brick, gameTime);
          return;
        }
        const sw = img.naturalWidth / MONSTER_COLS;
        const sh = img.naturalHeight / MONSTER_ROWS;
        ctx.save();
        ctx.beginPath();
        ctx.rect(brick.x, brick.y, brick.width, brick.height);
        ctx.clip();
        ctx.drawImage(
          img,
          col * sw, row * sh, sw, sh,
          brick.x, brick.y, brick.width, brick.height
        );
        // Damage shading as the chunk gets hit
        const dmg = 1 - brick.hits / Math.max(1, brick.maxHits);
        if (dmg > 0) {
          ctx.fillStyle = `rgba(255,40,40,${dmg * 0.35})`;
          ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(brick.x + 0.5, brick.y + 0.5, brick.width - 1, brick.height - 1);
        ctx.restore();
      });

      // Glowing danger frame around the whole boss body
      if (alive.length) {
        const ratio = monsterHp.max ? monsterHp.current / monsterHp.max : 1;
        const enraged = ratio <= 0.25;
        ctx.save();
        ctx.globalAlpha = 0.5 + Math.sin(gameTime * (enraged ? 12 : 5)) * 0.25;
        ctx.strokeStyle = enraged ? 'hsl(0, 100%, 60%)' : 'hsl(0, 90%, 45%)';
        ctx.shadowColor = 'hsl(0, 100%, 55%)';
        ctx.shadowBlur = enraged ? 30 : 18;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(
          MONSTER_START_X + bodyDx - 5, MONSTER_START_Y - 5,
          MONSTER_BODY_WIDTH + 10, MONSTER_BODY_HEIGHT + 10, 10
        );
        ctx.stroke();
        ctx.restore();
      }
    } else {
      bricks.forEach(brick => {
        if (brick.destroyed) return;
                if (brick.type === 'ghost' && Math.floor(gameTime) % 2 === 1) return;
        if (entranceT < 1) {
          // Fall-in entrance: each brick drops from above and settles
          const delay = (((brick.y * 0.6 + brick.x * 0.4) % 260) / 260) * 0.35;
          const p = Math.max(0, Math.min(1, (entranceT - delay) / (1 - delay)));
          const offset = -(brick.y + 120) * (1 - easeOutCubic(p));
          // Always render — minimum 10% alpha so bricks never go invisible
          ctx.save();
          ctx.globalAlpha = Math.max(0.1, Math.min(1, p * 2));
          ctx.translate(0, offset);
          drawPremiumBrick(ctx, brick, gameTime);
          ctx.restore();
        } else {
          drawPremiumBrick(ctx, brick, gameTime);
        }
      });
    }

    const MF_PALETTES = [
      ['hsla(50,100%,80%,1)', 'hsla(30,100%,55%,0.95)', 'hsla(15,100%,45%,0.7)', 'hsla(0,100%,30%,0)'],   // fire
      ['hsla(290,100%,88%,1)', 'hsla(275,100%,62%,0.95)', 'hsla(265,100%,45%,0.7)', 'hsla(260,100%,30%,0)'], // purple
      ['hsla(100,100%,82%,1)', 'hsla(110,100%,50%,0.95)', 'hsla(120,100%,35%,0.7)', 'hsla(130,100%,20%,0)'], // toxic green
      ['hsla(200,100%,90%,1)', 'hsla(205,100%,60%,0.95)', 'hsla(210,100%,45%,0.7)', 'hsla(220,100%,30%,0)'], // electric blue
      ['hsla(55,100%,88%,1)', 'hsla(48,100%,58%,0.95)', 'hsla(42,100%,45%,0.7)', 'hsla(38,100%,30%,0)'],   // gold
    ];
    const mfPal = MF_PALETTES[Math.max(0, Math.floor(gameState.level / 10) - 1) % MF_PALETTES.length];

    monsterFires.forEach(f => {
      const r = 22;
      ctx.save();
      const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
      g.addColorStop(0, mfPal[0]);
      g.addColorStop(0.25, mfPal[1]);
      g.addColorStop(0.55, mfPal[2]);
      g.addColorStop(1, mfPal[3]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
           ctx.shadowColor = 'hsl(20, 100%, 50%)';
      ctx.shadowBlur = lowFx ? 0 : 24;
      ctx.fillStyle = 'hsl(45, 100%, 75%)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 8, 0, Math.PI * 2);
      ctx.fill();
      if (!lowFx) {
        ctx.globalAlpha = 0.5 + Math.random() * 0.4;
        ctx.fillStyle = 'hsl(10, 100%, 55%)';
        ctx.beginPath();
        ctx.arc(f.x + (Math.random() - 0.5) * 6, f.y + (Math.random() - 0.5) * 6, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // ===== MONSTER (BOSS) LEVEL OVERLAY =====
    if (isMonster && monsterHp.max > 0) {
      const alive = bricks.filter(b => !b.destroyed);
      if (alive.length > 0) {
        const ratio = Math.max(0, Math.min(1, monsterHp.current / monsterHp.max));

        // Enrage: red lightning storm when the boss is nearly dead
        if (ratio <= 0.25) {
          ctx.save();
          ctx.globalAlpha = 0.12 + Math.random() * 0.18;
          ctx.fillStyle = 'hsl(0, 100%, 30%)';
          ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = 'hsl(0, 100%, 70%)';
          ctx.shadowColor = 'hsl(0, 100%, 60%)';
          ctx.shadowBlur = 16;
          ctx.lineWidth = 2;
          for (let b = 0; b < 2; b++) {
            let lx = 30 + Math.random() * (GAME_WIDTH - 60);
            let ly = 0;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            while (ly < GAME_HEIGHT * 0.55) {
              lx += (Math.random() - 0.5) * 40;
              ly += 25 + Math.random() * 30;
              ctx.lineTo(lx, ly);
            }
            ctx.stroke();
          }
          ctx.restore();
        }

        // HP bar at the very top
        const barW = GAME_WIDTH - 40;
        const barX = 20;
        const barY = 8;
        const barH = 14;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 9);
        ctx.fill();

        const hpGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        if (ratio > 0.5) {
          hpGrad.addColorStop(0, 'hsl(140, 100%, 55%)');
          hpGrad.addColorStop(1, 'hsl(90, 100%, 50%)');
        } else if (ratio > 0.25) {
          hpGrad.addColorStop(0, 'hsl(45, 100%, 60%)');
          hpGrad.addColorStop(1, 'hsl(30, 100%, 55%)');
        } else {
          hpGrad.addColorStop(0, 'hsl(0, 100%, 60%)');
          hpGrad.addColorStop(1, 'hsl(15, 100%, 50%)');
        }
        ctx.fillStyle = hpGrad;
        ctx.shadowColor = ratio > 0.25 ? 'transparent' : 'hsl(0, 100%, 55%)';
        ctx.shadowBlur = ratio > 0.25 ? 0 : 12;
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(2, barW * ratio), barH, 7);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 7);
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `${getMonsterName(gameState.level)}  ${monsterHp.current}/${monsterHp.max}`,
          GAME_WIDTH / 2,
          barY + barH / 2 + 0.5
        );
        ctx.restore();
      }

      // Red lightning intro for the first 2.2 seconds of a monster level
      const elapsed = (performance.now() - levelStartTimeRef.current) / 1000;
      if (elapsed < 2.2) {
        const fade = 1 - elapsed / 2.2;
        ctx.save();
        ctx.globalAlpha = fade * (0.25 + Math.random() * 0.35);
        ctx.fillStyle = 'hsl(0, 100%, 30%)';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = 'hsl(0, 100%, 70%)';
        ctx.shadowColor = 'hsl(0, 100%, 60%)';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2.5;
        const bolts = 2;
        for (let b = 0; b < bolts; b++) {
          let x = 30 + Math.random() * (GAME_WIDTH - 60);
          let y = 0;
          ctx.beginPath();
          ctx.moveTo(x, y);
          while (y < GAME_HEIGHT * 0.7) {
            x += (Math.random() - 0.5) * 40;
            y += 25 + Math.random() * 30;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
                ctx.shadowBlur = 0;
        ctx.globalAlpha = Math.min(1, fade * 1.6);

        // BOSS label — big and red
        ctx.fillStyle = 'hsl(0, 100%, 60%)';
        ctx.font = 'bold 36px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'hsl(0, 100%, 50%)';
        ctx.shadowBlur = 20;
        ctx.fillText('BOSS', GAME_WIDTH / 2, GAME_HEIGHT * 0.3);

        // Monster name — large white with glow
        ctx.shadowColor = 'rgba(100, 200, 255, 0.8)';
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(getMonsterName(gameState.level), GAME_WIDTH / 2, GAME_HEIGHT * 0.3 + 40);

        // Warning text below
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'hsl(0, 100%, 70%)';
        ctx.font = 'bold 14px sans-serif';
        ctx.globalAlpha = Math.min(1, fade * 2);
        ctx.fillText('⚠ DANGER ⚠', GAME_WIDTH / 2, GAME_HEIGHT * 0.3 + 70);
        ctx.restore();
      }
    }


    // Draw coins
    coins.forEach(coin => {
      ctx.fillStyle = 'hsl(45, 100%, 55%)';
      ctx.shadowColor = 'hsl(45, 100%, 55%)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(coin.x, coin.y, 8, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = 'hsl(35, 100%, 40%)';
      ctx.font = 'bold 10px Rajdhani';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', coin.x, coin.y);
      ctx.shadowBlur = 0;
    });

    lasers.forEach(laser => {
      drawBulletSprite(ctx, laser.x, laser.y + 3, 8, 23, 'paddle');
    });

    // Draw power-ups with icons
    powerUps.forEach(powerUp => {
      drawPowerUp(ctx, powerUp, gameTime);
    });

    // Draw paddle with premium 3D rendering
    // ---- Draw original alien ship sprites ----
    for (const ship of alienShips) {
      if (ship.hp <= 0 && (ship.hitFlash || 0) <= 0) continue;

      const img = shipImages[(ship.sprite ?? 0) % shipImages.length];
      const dh = 36;
      const aspect = img && img.naturalWidth > 0 && img.naturalHeight > 0
        ? img.naturalWidth / img.naturalHeight
        : 1.65;
      const dw = dh * aspect;
      const dx = ship.x + ship.width / 2 - dw / 2;
      const dy = ship.y + ship.height / 2 - dh / 2;
      if (!img || !img.complete || img.naturalWidth <= 0) continue;

      ctx.save();

      if (ship.hp === 1) {
        ctx.globalAlpha = Math.floor(gameTime * 8) % 2 === 0 ? 0.45 : 1;
      }

      const engineX = dx + dw / 2;
      const engineY = dy + dh * 0.82;

      ctx.fillStyle = ship.hp <= 1 ? 'rgba(255,45,55,0.22)' : 'rgba(0,190,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(engineX, engineY, dw * 0.34, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = ship.hp <= 1 ? '#ff2233' : '#39cfff';
      ctx.shadowBlur = ship.hp <= 1 ? 14 : 8;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.shadowBlur = 0;

      ctx.fillStyle = 'rgba(0,220,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(engineX, dy + dh + 2, dw * 0.13, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      const lit = Math.floor(gameTime * 8) % 2 === 0;
      ctx.beginPath();
      ctx.arc(engineX, dy + dh * 0.42, 3, 0, Math.PI * 2);

      if (ship.hp >= 4) {
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = lit ? '#ff2222' : '#661111';
      }

      ctx.shadowColor = ship.hp >= 4 ? '#ffffff' : '#ff2222';
      ctx.shadowBlur = 6;
      ctx.fill();
      ctx.restore();
    }

    // ---- Robots ----
    for (const robot of robotsRef.current) {
      const img = robotImages[robot.sprite % robotImages.length];
      if (!img || !img.complete || img.naturalWidth === 0) continue;

      const drawH = robot.big ? 100 : 66;
      const drawW = drawH * (img.naturalWidth / img.naturalHeight);

      const sway = Math.sin(gameTime * 2.2 + robot.x * 0.05) * 2;
      const bob = Math.sin(gameTime * 3.1 + robot.y * 0.04) * 2;
      const tilt = Math.sin(gameTime * 1.6 + robot.x * 0.03) * 0.05;
      const bx = robot.x + sway;
      const by = robot.y + bob;

      // ---- live jet flames: longer when rising, shorter when descending ----
      const rising = robot.vy < -0.5 ? 1 : robot.vy > 0.5 ? 0.35 : 0.65;
      const flameLen = (robot.big ? 46 : 30) * rising;

            for (const fx of (lowFx ? [] : [0.34, 0.66])) {
        const fcx = bx + drawW * fx;
        const fcy = by + drawH * 0.9;

        for (let k = 0; k < 3; k++) {
          const t = gameTime * 14 + k * 1.9 + fx * 10;
          const flick = 0.65 + 0.35 * Math.sin(t);
          const len = flameLen * flick * (1 - k * 0.22);
          const w = (robot.big ? 7 : 5) * (0.8 + 0.2 * Math.sin(t * 1.4));

          const g = ctx.createLinearGradient(fcx, fcy, fcx, fcy + len);
          g.addColorStop(0, 'rgba(255,255,230,0.95)');
          g.addColorStop(0.3, 'rgba(255,190,60,0.85)');
          g.addColorStop(0.7, 'rgba(255,90,20,0.5)');
          g.addColorStop(1, 'rgba(255,40,0,0)');

          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(fcx - w, fcy);
          ctx.quadraticCurveTo(fcx, fcy + len * 0.6, fcx, fcy + len);
          ctx.quadraticCurveTo(fcx, fcy + len * 0.6, fcx + w, fcy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // ---- body (always fully opaque) ----
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.translate(bx + drawW / 2, by + drawH / 2);
      ctx.rotate(tilt);

      const dying = robot.maxHp > 1 && robot.hp === 1;
      ctx.globalAlpha = dying ? 0.6 + 0.4 * Math.abs(Math.sin(gameTime * 9)) : 1;

      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.globalAlpha = 1;

      if (dying) {
        const tint = getRedTint(img);
        if (tint) {
          ctx.globalAlpha = 0.3 + 0.35 * Math.abs(Math.sin(gameTime * 9));
          ctx.drawImage(tint, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.globalAlpha = 1;
        }
      }

      ctx.restore();
    }

    // ---- Drones ----
    for (const drone of dronesRef.current) {
      const img = droneImages[drone.sprite % droneImages.length];
      if (!img || !img.complete || img.naturalWidth === 0) continue;

      const drawW = 70;
      const drawH = 70 * (img.naturalHeight / img.naturalWidth);

      const bob = Math.sin(gameTime * 3 + drone.x * 0.05) * 3;
      const tilt = Math.sin(gameTime * 1.8 + drone.y * 0.03) * 0.05;

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.translate(drone.x + drawW / 2, drone.y + drawH / 2 + bob);
      ctx.rotate(tilt);

      if (drone.hitFlash > 0) {
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(gameTime * 30);
      }

      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.globalAlpha = 1;

      if (drone.hp === 1) {
        const tint = getRedTint(img);
        if (tint) {
          ctx.globalAlpha = 0.3 + 0.35 * Math.abs(Math.sin(gameTime * 9));
          ctx.drawImage(tint, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.globalAlpha = 1;
        }
      }

      ctx.restore();
    }

    // ---- Rocks (HD asteroid sprites) ----
    for (const rock of rocksRef.current) {
      const img = rockImages[rock.sprite % rockImages.length];
      if (!img || !img.complete || img.naturalWidth === 0) continue;

      const size = rock.r * 2.3;

      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rotation);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

        // ---- Alien animal containment chamber (code-drawn) ----
        if (cage) {
          const cx = cage.x;
          const cy = cage.y;
          const cs = cage.size;
          const ch = cs * 1.3;

          if (!cage.freed) {
            const shake = cage.hp <= 3 ? Math.sin(gameTime * 45) * 2 : 0;
            const bob = Math.sin(gameTime * 2.8) * 2;
            const frameX = cx - 7 + shake;
            const frameY = cy - 5 + bob;
            const frameW = cs + 14;
            const frameH = ch + 10;

            // Same animal for the whole level, deterministic per cage
            const animalType = (cage.sprite ?? 0) % 4;
            const showHelp = gameTime % 4 < 2;

            ctx.save();
            drawRescueCage(ctx, frameX, frameY, frameW, frameH, gameTime * 1000, animalType, showHelp);
            ctx.restore();

            // 10-segment health bar above the cage
            const segmentGap = 2;
            const segmentWidth = (frameW - 10 - segmentGap * 9) / 10;

            for (let i = 0; i < 10; i++) {
              ctx.fillStyle = i < cage.hp ? '#ff4058' : 'rgba(255,255,255,0.15)';
              ctx.fillRect(frameX + 5 + i * (segmentWidth + segmentGap), frameY - 9, segmentWidth, 4);
            }
          } else if (gameTime - (cage.freedAt || 0) < 2) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = 'bold 15px sans-serif';
            ctx.fillStyle = '#66ff99';
            ctx.shadowColor = '#00ff88';
            ctx.shadowBlur = 12;
            ctx.fillText('ANIMAL SAVED!', cx + cs / 2, cy - 15);
            ctx.restore();
          }
        }

    // Cached HD bullets for ships, robots and drones
    for (const bullet of alienBullets) {
      const kind =
        (bullet as any).kind === 'robot' ? 'robot' :
        (bullet as any).kind === 'drone' ? 'drone' :
        'ship';

      const width = Math.max(12, (bullet.width || 8) * 1.6);
      const height = Math.max(22, (bullet.height || 8) * 1.7);

      drawBulletSprite(
        ctx,
        bullet.x + (bullet.width || 8) / 2,
        bullet.y + (bullet.height || 8) / 2,
        width,
        height,
        kind,
      );
    }
    
    drawPremiumPaddle(
      ctx,
      paddle.x,
      paddle.y,
      paddle.width,
      paddle.height + 8,
      paddle.hasLaser,
      paddle.hasMagnet,
      paddle.hasShield,
      isGhostPaddle
    );

    // ---- Helper drone ----
    if (helperActiveRef.current && helperDroneImage.complete && helperDroneImage.naturalWidth > 0) {
      const dw = 44;
      const dh = dw * (helperDroneImage.naturalHeight / helperDroneImage.naturalWidth);
      const bob = Math.sin(gameTime * 4) * 2;

      ctx.save();
      ctx.globalAlpha = 1;
      ctx.drawImage(helperDroneImage, helperDroneRef.current.x, helperDroneRef.current.y + bob, dw, dh);
      ctx.restore();

      for (const shot of helperShotsRef.current) {
        drawBulletSprite(ctx, shot.x, shot.y + 5, 7, 18, 'helper');
      }
    }

                // Draw the fixed-length aiming arrow from the stationary ball.
    if (magnetBallsRef.current.size > 0) {
      const stuckId = magnetBallsRef.current.values().next().value;
      const ball = balls.find((item) => item.id === stuckId);

      if (ball) {
        const angle = aimAngleRef.current;
        const dotCount = 32;
        const dotSpacing = 12;
        const startDistance = 8;
        const arrowLength = startDistance + (dotCount - 1) * dotSpacing;

        ctx.save();
        ctx.fillStyle = '#ffe84a';
        ctx.shadowColor = 'rgba(255, 220, 40, 0.9)';
        ctx.shadowBlur = 0;

        for (let i = 0; i < dotCount; i += 1) {
          const distance = startDistance + i * dotSpacing;
          const progress = i / (dotCount - 1);
          const dotX = ball.position.x + Math.cos(angle) * distance;
          const dotY = ball.position.y + Math.sin(angle) * distance;
          const dotRadius = 3.2 - progress * 1.0;

          ctx.globalAlpha = 1 - progress * 0.35;
          ctx.beginPath();
                    ctx.arc(dotX, dotY, 3.2 - progress * 1.0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Small arrowhead at the fixed end of the dotted arrow.
        const tipX = ball.position.x + Math.cos(angle) * (arrowLength + 8);
        const tipY = ball.position.y + Math.sin(angle) * (arrowLength + 8);
        const wingLength = 10;
        const wingAngle = Math.PI * 0.78;

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(
          tipX + Math.cos(angle + wingAngle) * wingLength,
          tipY + Math.sin(angle + wingAngle) * wingLength,
        );
        ctx.lineTo(
          tipX + Math.cos(angle - wingAngle) * wingLength,
          tipY + Math.sin(angle - wingAngle) * wingLength,
        );
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }  

    const portal = portalRef.current;
    if (portal) {
      const PALETTES = ['#19e0ff', '#b04dff', '#3dff7a', '#ffd23d', '#ff4d5e', '#8fb8ff'];
      const pcol = PALETTES[Math.max(0, gameState.level - 1) % PALETTES.length];

      for (const [px, py] of [[portal.ax, portal.ay], [portal.bx, portal.by]] as Array<[number, number]>) {
        const R = portal.radius + 6;
        ctx.save();

        // outer dark metal frame
        const frame = ctx.createLinearGradient(px - R, py - R, px + R, py + R);
        frame.addColorStop(0, '#9aa6b5');
        frame.addColorStop(0.5, '#3a4452');
        frame.addColorStop(1, '#7d8794');
        ctx.strokeStyle = frame;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(px, py, R, 0, Math.PI * 2);
        ctx.stroke();

        // bolts on the frame
        ctx.fillStyle = '#d7dee6';
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + gameTime * 0.2;
          ctx.beginPath();
          ctx.arc(px + Math.cos(a) * R, py + Math.sin(a) * R, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // glowing inner ring
        ctx.strokeStyle = pcol;
        ctx.lineWidth = 2;
        ctx.shadowColor = pcol;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, py, R - 5, 0, Math.PI * 2);
        ctx.stroke();

        // swirling vortex (rotates)
        ctx.shadowBlur = 0;
        for (let s = 0; s < 3; s++) {
          const start = gameTime * (1.4 + s * 0.3);
          ctx.strokeStyle = pcol;
          ctx.globalAlpha = 0.55 - s * 0.12;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, R - 8 - s * 4, start, start + Math.PI * 1.2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // bright centre
        const core = ctx.createRadialGradient(px, py, 1, px, py, R - 6);
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.35, pcol);
        core.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, R - 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

                // Draw balls with premium 3D rendering
    balls.forEach(ball => {
      // Light ball trail — simple circles with alpha
      if (!lowFx && ball.history && ball.history.length > 1) {
        const hist = ball.history;
        for (let i = 0; i < hist.length - 1; i++) {
          const t = i / hist.length;
          const alpha = (1 - t) * 0.5;
          const size = ball.radius * (1 - t * 0.6);
          if (size < 0.5) continue;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = isFireball
            ? `rgb(255, 140, 30)`
            : `rgb(120, 200, 255)`;
          ctx.beginPath();
          ctx.arc(hist[i].x, hist[i].y, size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      let ballDrawX = ball.position.x;
      let ballDrawY = ball.position.y;
      const hist = ball.history;
      const alpha = renderAlphaRef.current;
      if (hist && hist.length > 1 && alpha < 1) {
        const prev = hist[hist.length - 2];
        const jump = Math.hypot(ball.position.x - prev.x, ball.position.y - prev.y);
        if (jump < 80) {
          ballDrawX = prev.x + (ball.position.x - prev.x) * alpha;
          ballDrawY = prev.y + (ball.position.y - prev.y) * alpha;
        }
      }

      drawPremiumBall(ctx, ballDrawX, ballDrawY, ball.radius, isFireball, isBigBall);
      
      // Draw electric crackle effect when shock is active
      if (isShock) {
        ctx.save();
        ctx.strokeStyle = `hsla(200, 100%, 70%, ${0.5 + Math.sin(gameTime * 15) * 0.3})`;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const angle = (gameTime * 5 + i * Math.PI / 2) % (Math.PI * 2);
          const len = ball.radius + 8 + Math.sin(gameTime * 10 + i) * 4;
          ctx.beginPath();
          ctx.moveTo(ball.position.x, ball.position.y);
          const midX = ball.position.x + Math.cos(angle) * len * 0.5 + Math.sin(gameTime * 7 + i * 12.3) * 3;
          const midY = ball.position.y + Math.sin(angle) * len * 0.5 + Math.cos(gameTime * 8 + i * 9.7) * 3;
          ctx.lineTo(midX, midY);
          ctx.lineTo(ball.position.x + Math.cos(angle) * len, ball.position.y + Math.sin(angle) * len);
          ctx.stroke();
        }
        ctx.restore();
      }
    });

    // Draw particles (skipped on low-end devices to save heat)
    if (!lowFx) particles.forEach(particle => {
      ctx.globalAlpha = particle.life;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * particle.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // Draw combo indicator
    if (combo > 1) {
      ctx.fillStyle = 'hsl(50, 100%, 55%)';
      ctx.shadowColor = 'hsl(50, 100%, 55%)';
      ctx.shadowBlur = 4;
      ctx.font = 'bold 20px Orbitron';
      ctx.textAlign = 'center';
      ctx.fillText(`${combo}x COMBO!`, GAME_WIDTH / 2, 35);
      ctx.shadowBlur = 0;
    }
    
    // Auto-paddle countdown moved to HUD

    ctx.restore();
    // Fully reset transform to prevent any drift between frames
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

  }, [isMonster, gameState.level]);

  // Keep the loop's render hook pointing at the latest draw function.
  renderRef.current = renderCanvas;

  // Low-frequency render for non-playing states (menu, pause, game over) so
  // the last frame stays on screen. There is no second animation loop.
  useEffect(() => {
    if (gameState.status === 'playing') return;
    renderCanvas();
  }, [gameState.status, gameState.level, gameState.lives, renderCanvas]);

  // Set up HiDPI canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
        // Preserve the same logical game size while preventing excessive
// backing-buffer pixels on high-density, lower-performance phones.
const dpr = getDeviceDpr();


    canvas.width = GAME_WIDTH * dpr;
    canvas.height = GAME_HEIGHT * dpr;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.aspectRatio = `${GAME_WIDTH} / ${GAME_HEIGHT}`;
    canvas.style.maxWidth = '560px';
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
  }, []);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full touch-none overflow-hidden flex items-center justify-center"
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-full object-contain"
        style={{ 
          aspectRatio: `${GAME_WIDTH}/${GAME_HEIGHT}`,
        }}
      />
    </div>
  );
};

export default GameCanvas;
