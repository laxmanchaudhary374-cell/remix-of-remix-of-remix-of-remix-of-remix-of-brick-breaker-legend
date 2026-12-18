// Detailed, code-drawn cage animals (fox, rabbit, owl, cat).
// Drawn entirely with Canvas 2D. No images.

const TAU = Math.PI * 2;

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string | CanvasGradient,
  rotation = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function shape(ctx: CanvasRenderingContext2D, points: Array<[number, number]>, fill: string) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function fur(ctx: CanvasRenderingContext2D, x: number, y: number, length: number, color: string, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.35, -1.5, length, 0);
  ctx.stroke();
  ctx.restore();
}

function shade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  stops: Array<[number, string]>,
) {
  const g = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.4, radius * 0.05, x, y, radius * 1.2);
  stops.forEach(([stop, color]) => g.addColorStop(stop, color));
  return g;
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, blink: boolean, eyeColor = '#211914') {
  if (blink) {
    ctx.strokeStyle = '#4b3027';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 3.5, y);
    ctx.quadraticCurveTo(x, y + 2, x + 3.5, y);
    ctx.stroke();
    return;
  }
  ellipse(ctx, x, y, 3.1, 4.2, '#fff4df');
  ellipse(ctx, x + 0.2, y + 0.2, 2.1, 3.1, eyeColor);
  ellipse(ctx, x + 0.8, y - 1.1, 0.9, 1.1, '#ffffff');
}

function drawFox(ctx: CanvasRenderingContext2D, blink: boolean) {
  shape(ctx, [[-24, -30], [-31, -57], [-10, -43], [-7, -25]], '#a94d22');
  shape(ctx, [[24, -30], [31, -57], [10, -43], [7, -25]], '#a94d22');
  shape(ctx, [[-24, -37], [-27, -49], [-15, -41], [-12, -30]], '#e6a18a');
  shape(ctx, [[24, -37], [27, -49], [15, -41], [12, -30]], '#e6a18a');

  ellipse(ctx, 0, 29, 28, 35, shade(ctx, 0, 29, 35, [[0, '#f7a34b'], [0.65, '#c7652c'], [1, '#71351f']]));
  ellipse(ctx, 0, 35, 16, 27, '#f4dfbd');

  ctx.save();
  ctx.translate(23, 48);
  ctx.rotate(-0.65);
  ellipse(ctx, 0, 0, 11, 25, '#bd5b26');
  ellipse(ctx, 0, 17, 9, 9, '#fff0d8');
  ctx.restore();

  ellipse(ctx, 0, -15, 28, 27, shade(ctx, 0, -15, 30, [[0, '#ffbd67'], [0.7, '#d87532'], [1, '#843b20']]));

  ellipse(ctx, -11, -7, 13, 11, '#f5e0c2');
  ellipse(ctx, 11, -7, 13, 11, '#f5e0c2');
  shape(ctx, [[-12, -3], [0, 7], [12, -3], [5, 11], [-5, 11]], '#fff0d7');
  ellipse(ctx, 0, 5, 4, 3, '#39221d');

  eye(ctx, -10, -19, blink);
  eye(ctx, 10, -19, blink);

  for (let i = 0; i < 7; i++) {
    fur(ctx, -20 + i * 6, 14 + (i % 2) * 5, 5, '#f6bd78', 0.4);
    fur(ctx, -18 + i * 6, 39 + (i % 2) * 4, 5, '#b45a30', 0.6);
  }

  ctx.strokeStyle = '#76503d';
  ctx.lineWidth = 0.8;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 9, 2 + i * 3);
      ctx.lineTo(side * 25, -1 + i * 5);
      ctx.stroke();
    }
  }
}

function drawRabbit(ctx: CanvasRenderingContext2D, blink: boolean) {
  ctx.save();
  ctx.rotate(-0.12);
  ellipse(ctx, -13, -43, 8, 25, '#d6b6a0', -0.1);
  ellipse(ctx, -13, -43, 4.5, 19, '#e99b9e', -0.1);
  ctx.restore();

  ctx.save();
  ctx.rotate(0.12);
  ellipse(ctx, 13, -43, 8, 25, '#d6b6a0', 0.1);
  ellipse(ctx, 13, -43, 4.5, 19, '#e99b9e', 0.1);
  ctx.restore();

  ellipse(ctx, 0, 29, 27, 34, shade(ctx, 0, 29, 35, [[0, '#fffaf0'], [0.7, '#d9c9b8'], [1, '#88766c']]));
  ellipse(ctx, 0, 38, 15, 22, '#fff4e5');
  ellipse(ctx, 0, -13, 26, 25, shade(ctx, 0, -13, 28, [[0, '#fffaf2'], [0.7, '#e2d4c6'], [1, '#9b887d']]));

  ellipse(ctx, -10, -5, 11, 9, '#fff5e9');
  ellipse(ctx, 10, -5, 11, 9, '#fff5e9');
  ellipse(ctx, 0, 3, 3.2, 2.5, '#d98992');

  eye(ctx, -9, -18, blink, '#382a25');
  eye(ctx, 9, -18, blink, '#382a25');

  ctx.strokeStyle = '#9a766b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(0, 10);
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(-5, 14, -9, 10);
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(5, 14, 9, 10);
  ctx.stroke();

  ctx.strokeStyle = '#b19a8b';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 9, 2 + i * 3);
      ctx.lineTo(side * 25, -2 + i * 5);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 6; i++) fur(ctx, -18 + i * 7, 28 + (i % 2) * 5, 4, '#c9b6a8', 0.3);

  ellipse(ctx, -17, 58, 7, 5, '#eee0d3');
  ellipse(ctx, 17, 58, 7, 5, '#eee0d3');
}

function drawOwl(ctx: CanvasRenderingContext2D, blink: boolean) {
  shape(ctx, [[-20, -29], [-29, -46], [-8, -37]], '#76513b');
  shape(ctx, [[20, -29], [29, -46], [8, -37]], '#76513b');

  ellipse(ctx, 0, 25, 29, 39, shade(ctx, 0, 25, 40, [[0, '#bd9361'], [0.7, '#78533b'], [1, '#392c28']]));
  ellipse(ctx, 0, 34, 19, 26, '#e8d3a9');

  for (let row = 0; row < 4; row++) {
    for (let col = -2; col <= 2; col++) fur(ctx, col * 7, 19 + row * 8, 4, '#b28c63', 0.2);
  }

  ellipse(ctx, 0, -12, 28, 27, '#8c6347');

  ellipse(ctx, -12, -12, 13, 16, '#eadfc7');
  ellipse(ctx, 12, -12, 13, 16, '#eadfc7');
  ellipse(ctx, -12, -12, 9, 11, '#c7a77b');
  ellipse(ctx, 12, -12, 9, 11, '#c7a77b');

  eye(ctx, -12, -13, blink, '#171311');
  eye(ctx, 12, -13, blink, '#171311');

  shape(ctx, [[-5, 1], [5, 1], [0, 9]], '#d99b36');

  ellipse(ctx, -24, 27, 7, 20, '#62432f', -0.2);
  ellipse(ctx, 24, 27, 7, 20, '#62432f', 0.2);
}

function drawCat(ctx: CanvasRenderingContext2D, blink: boolean) {
  shape(ctx, [[-23, -27], [-29, -55], [-6, -39], [-5, -25]], '#9a9691');
  shape(ctx, [[23, -27], [29, -55], [6, -39], [5, -25]], '#9a9691');
  shape(ctx, [[-22, -35], [-25, -48], [-13, -40]], '#d59b9b');
  shape(ctx, [[22, -35], [25, -48], [13, -40]], '#d59b9b');

  ellipse(ctx, 0, 30, 27, 34, shade(ctx, 0, 30, 36, [[0, '#d7d5d1'], [0.7, '#96938f'], [1, '#555452']]));
  ellipse(ctx, 0, 38, 15, 23, '#eeeae3');

  ctx.save();
  ctx.translate(22, 42);
  ctx.rotate(-0.65);
  ellipse(ctx, 0, 0, 5, 24, '#888581');
  ctx.restore();

  ellipse(ctx, 0, -15, 27, 26, shade(ctx, 0, -15, 29, [[0, '#f0ede7'], [0.7, '#b5b1ab'], [1, '#66635f']]));

  ellipse(ctx, -12, -5, 12, 9, '#f4eee5');
  ellipse(ctx, 12, -5, 12, 9, '#f4eee5');

  shape(ctx, [[-4, -1], [4, -1], [0, 3]], '#d48d91');
  ctx.strokeStyle = '#74645e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.lineTo(0, 9);
  ctx.moveTo(0, 9);
  ctx.quadraticCurveTo(-5, 13, -8, 9);
  ctx.moveTo(0, 9);
  ctx.quadraticCurveTo(5, 13, 8, 9);
  ctx.stroke();

  eye(ctx, -10, -19, blink, '#63834d');
  eye(ctx, 10, -19, blink, '#63834d');

  ctx.strokeStyle = '#d5cec4';
  ctx.lineWidth = 0.8;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 10, 2 + i * 2);
      ctx.lineTo(side * 28, -4 + i * 6);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 5; i++) fur(ctx, -19 + i * 9, 17 + (i % 2) * 5, 5, '#77736f', 0.4);
}

/**
 * Draws one animated animal centred at (cx, cy).
 * animalType: 0 = fox, 1 = rabbit, 2 = owl, 3 = cat.
 * The animal blinks, breathes and sways using timeMs.
 */
export function drawCageAnimal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  timeMs: number,
  animalType = 0,
): void {
  const t = timeMs / 1000;
  const blinkCycle = t % 4.7;
  const blink = blinkCycle > 4.48 && blinkCycle < 4.62;
  const breathing = Math.sin(t * 2.1) * 1.1;
  const sway = Math.sin(t * 1.1) * 1.5;

  ctx.save();
  ctx.translate(cx + sway, cy + breathing);
  ctx.scale(scale, scale);

  ellipse(ctx, 0, 65, 25, 5, 'rgba(0,0,0,0.24)');

  switch (((Math.floor(animalType) % 4) + 4) % 4) {
    case 0:
      drawFox(ctx, blink);
      break;
    case 1:
      drawRabbit(ctx, blink);
      break;
    case 2:
      drawOwl(ctx, blink);
      break;
    default:
      drawCat(ctx, blink);
      break;
  }

  ctx.restore();
}
