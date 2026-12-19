// Procedural HD asteroid renderer — no images.
// Dark rocky body, craters, glowing mineral veins and rim light.

export type AsteroidStyle = 'gold' | 'lava' | 'brown' | 'grey';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Palette {
  base0: string;
  base1: string;
  base2: string;
  rim: string;
  crater: string;
  craterRim: string;
  vein: string;
  veinGlow: string;
  nugget: string | null;
}

const PALETTES: Record<AsteroidStyle, Palette> = {
  gold: {
    base0: '#4a4a4d', base1: '#232326', base2: '#0c0c0f',
    rim: 'rgba(255,240,210,0.55)',
    crater: 'rgba(0,0,0,0.45)', craterRim: 'rgba(150,150,155,0.35)',
    vein: '#ffc53a', veinGlow: '#ff9b00', nugget: '#ffd85f',
  },
  lava: {
    base0: '#3b2a24', base1: '#1a110e', base2: '#080404',
    rim: 'rgba(255,190,150,0.5)',
    crater: 'rgba(0,0,0,0.5)', craterRim: 'rgba(120,80,60,0.35)',
    vein: '#ff5f22', veinGlow: '#ff2200', nugget: '#ffb066',
  },
  brown: {
    base0: '#6b4a35', base1: '#3a2417', base2: '#140b06',
    rim: 'rgba(255,210,170,0.45)',
    crater: 'rgba(0,0,0,0.4)', craterRim: 'rgba(160,120,90,0.35)',
    vein: '#ff7a2a', veinGlow: '#ff4a00', nugget: '#ffa257',
  },
  grey: {
    base0: '#77787b', base1: '#43444a', base2: '#17181c',
    rim: 'rgba(230,235,240,0.5)',
    crater: 'rgba(0,0,0,0.35)', craterRim: 'rgba(190,195,200,0.3)',
    vein: 'rgba(40,42,46,0.9)', veinGlow: 'rgba(0,0,0,0)', nugget: null,
  },
};

const cache = new Map<string, HTMLCanvasElement>();

function buildAsteroid(seed: number, style: AsteroidStyle, radius: number): HTMLCanvasElement {
  const p = PALETTES[style];
  const rnd = mulberry32(seed);

  const pad = Math.ceil(radius * 0.45);
  const size = Math.ceil(radius * 2 + pad * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = size / 2;
  const cy = size / 2;
  const R = radius;

  // Irregular silhouette
  const points: Array<[number, number]> = [];
  const segments = 15;
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const rr = R * (0.78 + rnd() * 0.3);
    points.push([cx + Math.cos(angle) * rr, cy + Math.sin(angle) * rr]);
  }

  const tracePath = () => {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      const [nx, ny] = points[(i + 1) % points.length];
      const mx = (x + nx) / 2;
      const my = (y + ny) / 2;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.quadraticCurveTo(x, y, mx, my);
    }
    ctx.closePath();
  };

  // Body
  tracePath();
  const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.25);
  body.addColorStop(0, p.base0);
  body.addColorStop(0.55, p.base1);
  body.addColorStop(1, p.base2);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.save();
  tracePath();
  ctx.clip();

  // Surface speckle
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * R;
    const s = 0.5 + rnd() * 1.6;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Craters
  const craterCount = 5 + Math.floor(rnd() * 4);
  for (let i = 0; i < craterCount; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * R * 0.8;
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d;
    const cr = R * (0.09 + rnd() * 0.16);

    ctx.fillStyle = p.crater;
    ctx.beginPath();
    ctx.ellipse(px, py, cr, cr * (0.75 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p.craterRim;
    ctx.lineWidth = Math.max(1, R * 0.03);
    ctx.beginPath();
    ctx.ellipse(px - cr * 0.12, py - cr * 0.16, cr, cr * 0.8, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  // Glowing mineral veins
  const veinCount = style === 'grey' ? 4 : 6;
  for (let v = 0; v < veinCount; v++) {
    const startAngle = rnd() * Math.PI * 2;
    let x = cx + Math.cos(startAngle) * R * 0.15;
    let y = cy + Math.sin(startAngle) * R * 0.15;
    let dir = startAngle;

    ctx.beginPath();
    ctx.moveTo(x, y);

    const steps = 6 + Math.floor(rnd() * 5);
    for (let s = 0; s < steps; s++) {
      dir += (rnd() - 0.5) * 1.1;
      const len = R * (0.12 + rnd() * 0.16);
      x += Math.cos(dir) * len;
      y += Math.sin(dir) * len;
      ctx.lineTo(x, y);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (style !== 'grey') {
      ctx.shadowColor = p.veinGlow;
      ctx.shadowBlur = R * 0.28;
      ctx.strokeStyle = p.veinGlow;
      ctx.lineWidth = Math.max(1.6, R * 0.09);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = p.vein;
      ctx.lineWidth = Math.max(0.9, R * 0.045);
      ctx.stroke();
    } else {
      ctx.strokeStyle = p.vein;
      ctx.lineWidth = Math.max(0.8, R * 0.035);
      ctx.stroke();
    }
  }

  // Gold nuggets
  if (p.nugget) {
    const nuggets = 3 + Math.floor(rnd() * 4);
    for (let i = 0; i < nuggets; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * R * 0.7;
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d;
      const nr = R * (0.05 + rnd() * 0.06);

      const g = ctx.createRadialGradient(px - nr * 0.4, py - nr * 0.4, nr * 0.1, px, py, nr * 1.4);
      g.addColorStop(0, '#fff6d0');
      g.addColorStop(0.5, p.nugget);
      g.addColorStop(1, 'rgba(180,110,0,0.85)');

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, py, nr, nr * 0.8, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rim light on the upper-left edge
  tracePath();
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = Math.max(1.2, R * 0.05);
  ctx.stroke();

  ctx.restore();

  // Outer dark edge so it reads against the background
  tracePath();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = Math.max(1, R * 0.03);
  ctx.stroke();

  return canvas;
}

/**
 * Draws one asteroid centred at (x, y).
 * seed keeps the shape stable for a given rock; rotation spins it.
 */
export function drawAsteroid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  seed: number,
  style: AsteroidStyle = 'brown',
): void {
  if (!Number.isFinite(x) || !Number.isFinite(y) || radius <= 0) return;

  const key = `${seed}_${style}_${Math.round(radius)}`;
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = buildAsteroid(seed, style, radius);
    cache.set(key, sprite);
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
  ctx.restore();
}
