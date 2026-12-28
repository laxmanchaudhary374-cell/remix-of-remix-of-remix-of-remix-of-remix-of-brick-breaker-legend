export type BulletKind = 'ship' | 'drone' | 'robot' | 'paddle' | 'helper';



const SIZE = 48;

const SCALE = 3;



const palettes: Record<BulletKind, { dark: string; mid: string; glow: string; core: string }> = {

  ship:   { dark: '#064c8c', mid: '#00aaff', glow: '#00dfff', core: '#eaffff' },

  drone:  { dark: '#176326', mid: '#35ed67', glow: '#65ff85', core: '#f0fff0' },

  robot:  { dark: '#8c280b', mid: '#ff572e', glow: '#ff7945', core: '#fff0d8' },

  paddle: { dark: '#075b9c', mid: '#00cfff', glow: '#35eaff', core: '#ffffff' },

  helper: { dark: '#92600a', mid: '#ffc32d', glow: '#ffe16a', core: '#fffbe6' },

};



const spriteCache = new Map<BulletKind, HTMLCanvasElement>();



function createBulletSprite(kind: BulletKind): HTMLCanvasElement {

  const cached = spriteCache.get(kind);

  if (cached) return cached;



  const canvas = document.createElement('canvas');

  canvas.width = SIZE * SCALE;

  canvas.height = SIZE * SCALE;



  const ctx = canvas.getContext('2d');

  if (!ctx) return canvas;



  ctx.scale(SCALE, SCALE);



  const colors = palettes[kind];

  ctx.shadowColor = colors.glow;

  ctx.shadowBlur = 9;



  const body = ctx.createLinearGradient(12, 4, 36, 44);

  body.addColorStop(0, '#ffffff');

  body.addColorStop(0.22, colors.core);

  body.addColorStop(0.55, colors.mid);

  body.addColorStop(1, colors.dark);



  ctx.fillStyle = body;

  ctx.strokeStyle = colors.glow;

  ctx.lineWidth = 1.5;

  ctx.beginPath();



  if (kind === 'paddle') {

    ctx.moveTo(24, 3);

    ctx.lineTo(34, 17);

    ctx.lineTo(30, 43);

    ctx.lineTo(18, 43);

    ctx.lineTo(14, 17);

  } else if (kind === 'drone') {

    ctx.moveTo(24, 45);

    ctx.lineTo(9, 15);

    ctx.lineTo(18, 19);

    ctx.lineTo(24, 7);

    ctx.lineTo(30, 19);

    ctx.lineTo(39, 15);

  } else if (kind === 'robot') {

    ctx.moveTo(16, 5);

    ctx.lineTo(32, 5);

    ctx.lineTo(39, 17);

    ctx.lineTo(34, 39);

    ctx.lineTo(24, 45);

    ctx.lineTo(14, 39);

    ctx.lineTo(9, 17);

  } else {

    ctx.moveTo(24, 4);

    ctx.bezierCurveTo(34, 12, 37, 23, 31, 38);

    ctx.lineTo(24, 45);

    ctx.lineTo(17, 38);

    ctx.bezierCurveTo(11, 23, 14, 12, 24, 4);

  }



  ctx.closePath();

  ctx.fill();

  ctx.stroke();



  ctx.shadowBlur = 4;

  ctx.fillStyle = colors.core;

  ctx.beginPath();

  ctx.ellipse(24, 24, 3.2, 12, 0, 0, Math.PI * 2);

  ctx.fill();



  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';

  ctx.lineWidth = 1;

  ctx.beginPath();

  ctx.moveTo(22, 13);

  ctx.lineTo(19, 25);

  ctx.stroke();



  spriteCache.set(kind, canvas);

  return canvas;

}



export function drawBulletSprite(

  ctx: CanvasRenderingContext2D,

  centerX: number,

  centerY: number,

  width: number,

  height: number,

  kind: BulletKind,

): void {

  const sprite = createBulletSprite(kind);

  ctx.drawImage(sprite, centerX - width / 2, centerY - height / 2, width, height);

}