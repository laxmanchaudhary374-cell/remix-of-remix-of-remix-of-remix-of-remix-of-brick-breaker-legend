export function drawFuturisticPaddle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  timeMs: number = 0
): void {
  if (![x, y, width, height, timeMs].every(Number.isFinite) || width <= 0 || height <= 0) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 400, height / 68);

  const roundedRect = (px: number, py: number, w: number, h: number, radius: number) => {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(px + r, py);
    ctx.arcTo(px + w, py, px + w, py + h, r);
    ctx.arcTo(px + w, py + h, px, py + h, r);
    ctx.arcTo(px, py + h, px, py, r);
    ctx.arcTo(px, py, px + w, py, r);
    ctx.closePath();
  };

  const fillRoundedRect = (px: number, py: number, w: number, h: number, radius: number, colour: string) => {
    roundedRect(px, py, w, h, radius);
    ctx.fillStyle = colour;
    ctx.fill();
  };

  const metal = ctx.createLinearGradient(0, 0, 0, 68);
  metal.addColorStop(0, '#181c24');
  metal.addColorStop(0.08, '#8f9eaa');
  metal.addColorStop(0.2, '#effaff');
  metal.addColorStop(0.34, '#707984');
  metal.addColorStop(0.52, '#20252c');
  metal.addColorStop(0.7, '#adb6bf');
  metal.addColorStop(0.88, '#f1f5f7');
  metal.addColorStop(1, '#252931');

  roundedRect(10, 5, 380, 58, 26);
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.strokeStyle = '#0d121b';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  for (const side of [0, 1]) {
    ctx.save();
    if (side === 1) {
      ctx.translate(400, 0);
      ctx.scale(-1, 1);
    }

    const redMetal = ctx.createLinearGradient(0, 0, 43, 0);
    redMetal.addColorStop(0, '#4a0c0c');
    redMetal.addColorStop(0.25, '#cf3026');
    redMetal.addColorStop(0.5, '#fa695a');
    redMetal.addColorStop(0.75, '#751514');
    redMetal.addColorStop(1, '#2a0d15');

    roundedRect(1, 3, 49, 62, 30);
    ctx.fillStyle = redMetal;
    ctx.fill();
    ctx.strokeStyle = '#210e12';
    ctx.lineWidth = 2;
    ctx.stroke();

    fillRoundedRect(39, 5, 4, 58, 1.5, '#210f17');
    fillRoundedRect(44, 7, 2, 54, 1, '#db8175');

    for (const yy of [14, 54]) {
      for (const xx of [22, 35]) {
        ctx.beginPath();
        ctx.arc(xx, yy, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = '#d9c2aa';
        ctx.fill();
        ctx.strokeStyle = '#351e20';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  for (const bandY of [7, 50]) {
    const rail = ctx.createLinearGradient(0, bandY, 0, bandY + 11);
    rail.addColorStop(0, '#303843');
    rail.addColorStop(0.3, '#dce4eb');
    rail.addColorStop(0.62, '#838e9b');
    rail.addColorStop(1, '#252931');

    fillRoundedRect(43, bandY, 314, 11, 2, '#121924');
    roundedRect(44, bandY + 1, 312, 9, 2);
    ctx.fillStyle = rail;
    ctx.fill();
    ctx.strokeStyle = '#222b36';
    ctx.lineWidth = 1;

    for (const sx of [105, 168, 232, 295]) {
      ctx.beginPath();
      ctx.moveTo(sx, bandY);
      ctx.lineTo(sx + 2, bandY + 11);
      ctx.stroke();
    }

    for (const sx of [69, 151, 249, 331]) {
      ctx.beginPath();
      ctx.arc(sx, bandY + 5, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#303845';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx - 0.3, bandY + 4.5, 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#f1f9ff';
      ctx.fill();
    }
  }

  fillRoundedRect(44, 18, 312, 32, 5, '#070f1b');
  fillRoundedRect(46, 20, 308, 28, 3, '#263f57');

  const plasma = ctx.createLinearGradient(0, 21, 0, 47);
  plasma.addColorStop(0, '#00213e');
  plasma.addColorStop(0.14, '#0066b1');
  plasma.addColorStop(0.4, '#02acff');
  plasma.addColorStop(0.5, '#d5ffff');
  plasma.addColorStop(0.61, '#02c5ff');
  plasma.addColorStop(0.86, '#005fac');
  plasma.addColorStop(1, '#001b35');

  roundedRect(48, 21, 304, 26, 2);
  ctx.fillStyle = plasma;
  ctx.fill();

  ctx.save();
  roundedRect(48, 21, 304, 26, 2);
  ctx.clip();

  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(106,242,255,0.58)';

  for (let i = 0; i < 13; i++) {
    const a = 54 + i * 24;

    ctx.beginPath();
    ctx.moveTo(a, 25);
    ctx.lineTo(a + 5, 25);
    ctx.lineTo(a + 9, 29);
    ctx.lineTo(a + 15, 29);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(a, 43);
    ctx.lineTo(a + 5, 43);
    ctx.lineTo(a + 9, 39);
    ctx.lineTo(a + 15, 39);
    ctx.stroke();

    ctx.fillStyle = 'rgba(168,250,255,0.7)';
    ctx.fillRect(a + 15, 24, 3, 1.5);
    ctx.fillRect(a + 15, 42, 3, 1.5);
  }

  const pulse = 0.85 + 0.15 * Math.sin(timeMs * 0.004);

  ctx.shadowColor = '#00eaff';
  ctx.shadowBlur = 11;
  fillRoundedRect(56, 32.5, 288, 3, 1.5, `rgba(60,245,255,${pulse})`);

  ctx.shadowBlur = 5;
  fillRoundedRect(83, 33.35, 234, 1.3, 0.6, '#edffff');

  const flare = ctx.createRadialGradient(200, 34, 0, 200, 34, 60);
  flare.addColorStop(0, 'rgba(239,255,255,0.8)');
  flare.addColorStop(0.13, 'rgba(32,247,255,0.55)');
  flare.addColorStop(1, 'rgba(0,156,255,0)');

  ctx.fillStyle = flare;
  ctx.fillRect(135, 21, 130, 26);

  ctx.restore();

  ctx.strokeStyle = 'rgba(188,241,255,0.9)';
  ctx.lineWidth = 1;
  roundedRect(47.5, 20.5, 305, 27, 3);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0,7,16,0.7)';
  ctx.beginPath();
  ctx.moveTo(48, 18);
  ctx.lineTo(352, 18);
  ctx.moveTo(48, 50);
  ctx.lineTo(352, 50);
  ctx.stroke();

  ctx.restore();
}
