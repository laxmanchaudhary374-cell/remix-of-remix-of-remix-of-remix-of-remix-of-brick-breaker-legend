/** Procedural alien rescue cage. No images, DOM or dependencies required.
 * Place as a visual layer only; gameplay collision & rescue logic stay in the game.
 * animalType: 0 = fox, 1 = rabbit, 2 = owl, 3 = alien critter.
 */
export function drawRescueCage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  timeMs: number,
  animalType = 0,
  showHelp = true,
): void {
  if (![x, y, width, height, timeMs, animalType].every(Number.isFinite) || width <= 0 || height <= 0) return;

  const t = timeMs / 1000;
  const tau = Math.PI * 2;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 320, height / 360);

  const box = (a: number, b: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(a, b, w, h);
  };

  const oval = (a: number, b: number, rx: number, ry: number, c: string) => {
    ctx.beginPath();
    ctx.ellipse(a, b, Math.max(rx, 0.1), Math.max(ry, 0.1), 0, 0, tau);
    ctx.fillStyle = c;
    ctx.fill();
  };

  const line = (points: number[][], c: string, lw: number) => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(p => ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  const panel = (a: number, b: number, w: number, h: number, top: string, bottom: string) => {
    const g = ctx.createLinearGradient(0, b, 0, b + h);
    g.addColorStop(0, top);
    g.addColorStop(0.4, '#324455');
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(a, b, w, h);
    ctx.strokeStyle = '#070e18';
    ctx.lineWidth = 3;
    ctx.strokeRect(a, b, w, h);
  };

  // Empty cage interior. Transparent around the structure.
  const back = ctx.createLinearGradient(0, 45, 0, 330);
  back.addColorStop(0, 'rgba(6,18,39,.88)');
  back.addColorStop(0.5, 'rgba(7,23,44,.85)');
  back.addColorStop(1, 'rgba(2,8,26,.95)');
  ctx.fillStyle = back;
  ctx.fillRect(26, 40, 268, 285);

  for (let i = 0; i < 13; i++) {
    const py = 56 + i * 20;
    box(35, py, 250, 1, 'rgba(43,135,165,.25)');
  }

  // Floor and ceiling energy rings, with softly animated glow.
  ctx.save();
  ctx.shadowBlur = 14;
  ctx.shadowColor = '#00dbff';
  oval(160, 309, 129, 30, '#081b35');
  oval(160, 307, 104, 18, '#037ab6');
  oval(160, 306, 78, 11, '#20c9ef');
  oval(160, 306, 65, 7, '#0a2847');
  oval(160, 54, 139, 29, '#213249');
  oval(160, 56, 101, 16, '#0476bd');
  oval(160, 57, 76, 9, '#052341');
  ctx.restore();

  // Creature, animated separately behind the front energy bars.
  const kind = ((Math.floor(animalType) % 4) + 4) % 4;
  const bob = Math.sin(t * 2.5 + kind) * 5;
  const walk = Math.sin(t * 1.7 + kind) * 13;
  const blink = Math.sin(t * 0.9 + kind * 1.4) > 0.985;

  ctx.save();
  ctx.translate(160 + walk, 218 + bob);

  // Feet and lower body.
  oval(-29, 61, 18, 11, '#314259');
  oval(29, 61, 18, 11, '#314259');

  const bodyColor = ['#f68a47', '#f5f6fc', '#9d7de5', '#64ddb6'][kind];
  oval(0, 22, 53, 56, bodyColor);
  oval(0, 40, 34, 32, kind === 3 ? '#beeedd' : '#ffdda6');

  // Hands reaching towards the viewer, one waving.
  ctx.save();
  ctx.translate(-47, 12);
  ctx.rotate(-0.1);
  oval(0, 11, 15, 26, bodyColor);
  ctx.restore();

  ctx.save();
  ctx.translate(45, 8);
  ctx.rotate(-0.4 + Math.sin(t * 4) * 0.3);
  oval(0, -13, 15, 28, bodyColor);
  oval(0, -39, 17, 12, bodyColor);
  ctx.restore();

  // Head plus ears / wings / antennae.
  oval(0, -32, 50, 45, bodyColor);

  if (kind === 0) {
    // Fox: pointed ears and white muzzle.
    line([[-39, -49], [-32, -96], [-7, -70]], '#f68a47', 19);
    line([[39, -49], [32, -96], [7, -70]], '#f68a47', 19);
    oval(0, -13, 29, 19, '#ffe9cf');
  } else if (kind === 1) {
    // Rabbit: long floppy ears.
    ctx.save();
    ctx.rotate(-0.13);
    oval(-24, -91, 13, 47, '#f5f6fc');
    oval(-24, -92, 6, 34, '#f4a2bc');
    ctx.restore();
    oval(27, -88, 13, 47, '#f5f6fc');
    oval(27, -89, 6, 31, '#f4a2bc');
  } else if (kind === 2) {
    // Owl: ear tufts and chest feather.
    line([[-42, -52], [-36, -85], [-14, -68]], '#9d7de5', 15);
    line([[42, -52], [36, -85], [14, -68]], '#9d7de5', 15);
    oval(0, -7, 19, 13, '#efbb5f');
  } else {
    // Alien critter: antennae with glowing tips.
    line([[-18, -65], [-29, -91]], '#64ddb6', 5);
    line([[18, -65], [29, -91]], '#64ddb6', 5);
    oval(-29, -94, 10, 10, '#00f5e8');
    oval(29, -94, 10, 10, '#00f5e8');
  }

  // Face with blinking eyes and worried eyebrows.
  for (const eyeX of [-19, 19]) {
    oval(eyeX, -36, kind === 2 ? 14 : 12, blink ? 2 : 15, '#ffffff');
    if (!blink) {
      oval(eyeX + 3, -34, 6, 10, '#101c36');
      oval(eyeX + 5, -38, 2.5, 3.5, '#ffffff');
    }
  }

  line([[-30, -61], [-13, -56]], '#4b3450', 3);
  line([[13, -56], [30, -61]], '#4b3450', 3);

  if (kind === 2) {
    line([[-9, -14], [0, -4], [9, -14]], '#ffb934', 5);
  } else {
    oval(0, -14, 5, 4, '#42384a');
    ctx.beginPath();
    ctx.arc(0, -5, 8, 0.1, Math.PI - 0.1);
    ctx.strokeStyle = '#543b4b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Little heart on the chest.
  oval(-8, 23, 6, 7, '#eb3e69');
  oval(1, 23, 6, 7, '#eb3e69');
  line([[-14, 25], [-3, 37], [7, 25]], '#eb3e69', 7);

  ctx.restore();

  // HELP! callout, behind the front rim.
  if (showHelp) {
    const bubbleY = 87 + Math.sin(t * 2) * 4;
    ctx.save();
    ctx.shadowColor = '#19dbff';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f1feff';
    ctx.beginPath();
    ctx.roundRect(103, bubbleY, 114, 47, 16);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(147, bubbleY + 44);
    ctx.lineTo(160, bubbleY + 62);
    ctx.lineTo(173, bubbleY + 44);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#123049';
    ctx.font = 'bold 23px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HELP!', 160, bubbleY + 24);
  }

  // Foreground energy bars.
  for (let i = 0; i < 9; i++) {
    const bx = 43 + i * 29.25;
    ctx.save();
    ctx.shadowColor = '#05dfff';
    ctx.shadowBlur = 13;
    ctx.globalAlpha = 0.87 + 0.1 * Math.sin(t * 3 + i);
    box(bx - 3, 67, 6, 248, '#0075c9');
    box(bx - 1, 67, 2, 248, '#a4fbff');
    ctx.restore();
    oval(bx, 67, 5, 4, '#5dccff');
    oval(bx, 315, 5, 4, '#a8f8ff');
  }

  // Ribbed armour uprights, top and bottom plates.
  panel(8, 40, 29, 287, '#90abbf', '#111b2b');
  panel(283, 40, 29, 287, '#90abbf', '#111b2b');

  for (const px of [8, 283]) {
    box(px + 10, 136, 9, 92, '#661a35');
    ctx.save();
    ctx.shadowColor = '#ff4356';
    ctx.shadowBlur = 15;
    box(px + 13, 146, 3, 74, '#ff566b');
    ctx.restore();
    for (let j = 0; j < 8; j++) box(px + 5, 57 + j * 31, 4, 3, '#e8f9ff');
  }

  panel(21, 11, 278, 47, '#9bb4c6', '#0b1424');
  panel(18, 314, 284, 46, '#91a9bc', '#09121e');

  for (let i = 0; i < 6; i++) {
    const px = 43 + i * 46;
    ctx.strokeStyle = '#142437';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, 16, 41, 34);
    ctx.strokeRect(px, 322, 41, 29);
    oval(px + 6, 21, 2, 2, '#ddf7ff');
    oval(px + 6, 331, 2, 2, '#ddf7ff');
  }

  ctx.save();
  ctx.shadowBlur = 12;
  ctx.shadowColor = '#04d3ff';
  box(91, 37, 138, 5, '#59ecff');
  box(91, 341, 138, 6, '#59ecff');
  ctx.restore();

  box(142, 18, 36, 6, '#fc4d64');
  box(144, 329, 32, 5, '#fc4d64');

  ctx.restore();
}
