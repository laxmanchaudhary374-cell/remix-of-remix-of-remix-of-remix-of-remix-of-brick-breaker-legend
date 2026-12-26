// Premium Power-Up Renderer
// All power-ups use uniform blue glowing circle background with white/colored icons

import { PowerUp, PowerUpType } from '@/types/game';

// Power-up pill dimensions - made bigger for mobile visibility
const POWERUP_WIDTH = 50;
const POWERUP_HEIGHT = 26;

// ============ SHARED HELPER ============

// Draw blue glowing circle background (used by ALL power-ups)
const drawBlueCircleBackground = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  const circleRadius = size * 0.42;
  
  // Outer glow
  const outerGlow = ctx.createRadialGradient(x, y, circleRadius * 0.7, x, y, circleRadius * 1.4);
  outerGlow.addColorStop(0, 'hsla(200, 100%, 60%, 0.5)');
  outerGlow.addColorStop(1, 'transparent');
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(x, y, circleRadius * 1.4, 0, Math.PI * 2);
  ctx.fill();
  
  // Main blue circle
  const circleGrad = ctx.createRadialGradient(x - circleRadius * 0.3, y - circleRadius * 0.3, 0, x, y, circleRadius);
  circleGrad.addColorStop(0, 'hsl(200, 90%, 65%)');
  circleGrad.addColorStop(0.5, 'hsl(205, 85%, 50%)');
  circleGrad.addColorStop(1, 'hsl(210, 80%, 40%)');
  
  ctx.fillStyle = circleGrad;
  ctx.beginPath();
  ctx.arc(x, y, circleRadius, 0, Math.PI * 2);
  ctx.fill();
  
  // Inner highlight ring
  ctx.strokeStyle = 'hsla(195, 100%, 75%, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, circleRadius - 2, 0, Math.PI * 2);
  ctx.stroke();
  
  // Outer bright edge
  ctx.strokeStyle = 'hsla(190, 100%, 80%, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, circleRadius + 1, 0, Math.PI * 2);
  ctx.stroke();
  
  // Highlight arc on top
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, circleRadius - 4, -Math.PI * 0.8, -Math.PI * 0.2);
  ctx.stroke();
};

// ============ ICON DRAWING FUNCTIONS ============

// Draw fiery ball icon (ball engulfed in flames inside blue circle)
const drawFireballIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  // Flame tongues around the ball
  ctx.fillStyle = 'hsl(30, 100%, 55%)';
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const flameLen = size * (0.18 + Math.sin(i * 1.5) * 0.05);
    const tipX = x + Math.cos(angle) * flameLen;
    const tipY = y + Math.sin(angle) * flameLen;
    const base1X = x + Math.cos(angle - 0.3) * size * 0.1;
    const base1Y = y + Math.sin(angle - 0.3) * size * 0.1;
    const base2X = x + Math.cos(angle + 0.3) * size * 0.1;
    const base2Y = y + Math.sin(angle + 0.3) * size * 0.1;
    
    ctx.beginPath();
    ctx.moveTo(base1X, base1Y);
    ctx.quadraticCurveTo(tipX, tipY, base2X, base2Y);
    ctx.fill();
  }
  
  // Main ball (hot core - white/yellow)
  const ballGrad = ctx.createRadialGradient(x - size * 0.05, y - size * 0.05, 0, x, y, size * 0.12);
  ballGrad.addColorStop(0, 'white');
  ballGrad.addColorStop(0.5, 'hsl(45, 100%, 70%)');
  ballGrad.addColorStop(1, 'hsl(30, 100%, 55%)');
  
  ctx.fillStyle = ballGrad;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.12, 0, Math.PI * 2);
  ctx.fill();
};

const drawMultiballIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);

  // 2 balls (gives 1 extra ball = 2 total)
  const ballRadius = size * 0.13;
  const spacing = size * 0.17;

  [x - spacing, x + spacing].forEach(bx => {
    const ballGrad = ctx.createRadialGradient(bx - ballRadius * 0.3, y - ballRadius * 0.3, 0, bx, y, ballRadius);
    ballGrad.addColorStop(0, 'white');
    ballGrad.addColorStop(0.5, 'hsl(0, 0%, 90%)');
    ballGrad.addColorStop(1, 'hsl(0, 0%, 75%)');
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(bx, y, ballRadius, 0, Math.PI * 2);
    ctx.fill();
  });
};

// Draw 7-ball icon (7 white balls in cluster pattern inside blue circle)
const drawSevenballIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  const ballRadius = size * 0.08;
  // 7 balls: 1 center + 6 around
  const positions = [
    { dx: 0, dy: 0 },           // center
    { dx: 0, dy: -0.2 },        // top
    { dx: 0.18, dy: -0.08 },    // top right
    { dx: 0.18, dy: 0.12 },     // bottom right
    { dx: 0, dy: 0.2 },         // bottom
    { dx: -0.18, dy: 0.12 },    // bottom left
    { dx: -0.18, dy: -0.08 },   // top left
  ];
  
  positions.forEach(pos => {
    const bx = x + pos.dx * size;
    const by = y + pos.dy * size;
    const ballGrad = ctx.createRadialGradient(bx - ballRadius * 0.3, by - ballRadius * 0.3, 0, bx, by, ballRadius);
    ballGrad.addColorStop(0, 'white');
    ballGrad.addColorStop(0.5, 'hsl(0, 0%, 90%)');
    ballGrad.addColorStop(1, 'hsl(0, 0%, 75%)');
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(bx, by, ballRadius, 0, Math.PI * 2);
    ctx.fill();
  });
};

// Draw big ball icon (large steel ball in blue circle)
const drawBigballIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  const ballRadius = size * 0.25;
  
  // Main steel ball
  const ballGrad = ctx.createRadialGradient(x - ballRadius * 0.3, y - ballRadius * 0.3, 0, x, y, ballRadius);
  ballGrad.addColorStop(0, 'hsl(210, 15%, 95%)');
  ballGrad.addColorStop(0.2, 'hsl(210, 10%, 80%)');
  ballGrad.addColorStop(0.5, 'hsl(215, 12%, 60%)');
  ballGrad.addColorStop(0.8, 'hsl(220, 15%, 45%)');
  ballGrad.addColorStop(1, 'hsl(225, 20%, 30%)');
  
  ctx.fillStyle = ballGrad;
  ctx.beginPath();
  ctx.arc(x, y, ballRadius, 0, Math.PI * 2);
  ctx.fill();
  
  // Highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(x - ballRadius * 0.3, y - ballRadius * 0.3, ballRadius * 0.25, 0, Math.PI * 2);
  ctx.fill();
};

// Draw slow icon (arrow pointing DOWN in blue circle)
const drawSlowIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  // White arrow pointing DOWN
  ctx.fillStyle = 'white';
  ctx.beginPath();
  const s = size * 0.15;
  ctx.moveTo(x, y + s * 1.2);              // Bottom point
  ctx.lineTo(x + s * 0.9, y - s * 0.1);    // Top right of head
  ctx.lineTo(x + s * 0.35, y - s * 0.1);   // Inner right
  ctx.lineTo(x + s * 0.35, y - s * 1.0);   // Top right of stem
  ctx.lineTo(x - s * 0.35, y - s * 1.0);   // Top left of stem
  ctx.lineTo(x - s * 0.35, y - s * 0.1);   // Inner left
  ctx.lineTo(x - s * 0.9, y - s * 0.1);    // Top left of head
  ctx.closePath();
  ctx.fill();
};

// Draw speed up icon (arrow pointing UP in blue circle)
const drawSpeedupIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  // White arrow pointing UP
  ctx.fillStyle = 'white';
  ctx.beginPath();
  const s = size * 0.15;
  ctx.moveTo(x, y - s * 1.2);              // Top point
  ctx.lineTo(x + s * 0.9, y + s * 0.1);    // Bottom right of head
  ctx.lineTo(x + s * 0.35, y + s * 0.1);   // Inner right
  ctx.lineTo(x + s * 0.35, y + s * 1.0);   // Bottom right of stem
  ctx.lineTo(x - s * 0.35, y + s * 1.0);   // Bottom left of stem
  ctx.lineTo(x - s * 0.35, y + s * 0.1);   // Inner left
  ctx.lineTo(x - s * 0.9, y + s * 0.1);    // Bottom left of head
  ctx.closePath();
  ctx.fill();
};

// Draw widen paddle icon (BIG paddle with outward arrows in blue circle)
const drawWidenIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  const paddleWidth = size * 0.50;
  const paddleHeight = size * 0.14;
  
  // Big white paddle
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.roundRect(x - paddleWidth/2, y - paddleHeight/2, paddleWidth, paddleHeight, paddleHeight/2);
  ctx.fill();
  
  // Outward arrows
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  
  // Left arrow
  ctx.beginPath();
  ctx.moveTo(x - paddleWidth/2 - size * 0.03, y);
  ctx.lineTo(x - paddleWidth/2 - size * 0.18, y);
  ctx.moveTo(x - paddleWidth/2 - size * 0.18, y);
  ctx.lineTo(x - paddleWidth/2 - size * 0.12, y - size * 0.07);
  ctx.moveTo(x - paddleWidth/2 - size * 0.18, y);
  ctx.lineTo(x - paddleWidth/2 - size * 0.12, y + size * 0.07);
  ctx.stroke();
  
  // Right arrow
  ctx.beginPath();
  ctx.moveTo(x + paddleWidth/2 + size * 0.03, y);
  ctx.lineTo(x + paddleWidth/2 + size * 0.18, y);
  ctx.moveTo(x + paddleWidth/2 + size * 0.18, y);
  ctx.lineTo(x + paddleWidth/2 + size * 0.12, y - size * 0.07);
  ctx.moveTo(x + paddleWidth/2 + size * 0.18, y);
  ctx.lineTo(x + paddleWidth/2 + size * 0.12, y + size * 0.07);
  ctx.stroke();
};

// Draw shrink paddle icon (SMALL paddle with inward arrows in blue circle)
const drawShrinkIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);

  const paddleWidth = size * 0.16;
  const paddleHeight = size * 0.08;

  // Small white paddle in center
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.roundRect(x - paddleWidth/2, y - paddleHeight/2, paddleWidth, paddleHeight, paddleHeight/2);
  ctx.fill();

  // Inward arrows on both sides pointing toward the small paddle
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';

  // Left arrow pointing right (inward)
  ctx.beginPath();
  ctx.moveTo(x - size * 0.28, y);
  ctx.lineTo(x - paddleWidth/2 - size * 0.03, y);
  // Arrow head
  ctx.moveTo(x - paddleWidth/2 - size * 0.03, y);
  ctx.lineTo(x - paddleWidth/2 - size * 0.09, y - size * 0.06);
  ctx.moveTo(x - paddleWidth/2 - size * 0.03, y);
  ctx.lineTo(x - paddleWidth/2 - size * 0.09, y + size * 0.06);
  ctx.stroke();

  // Right arrow pointing left (inward)
  ctx.beginPath();
  ctx.moveTo(x + size * 0.28, y);
  ctx.lineTo(x + paddleWidth/2 + size * 0.03, y);
  // Arrow head
  ctx.moveTo(x + paddleWidth/2 + size * 0.03, y);
  ctx.lineTo(x + paddleWidth/2 + size * 0.09, y - size * 0.06);
  ctx.moveTo(x + paddleWidth/2 + size * 0.03, y);
  ctx.lineTo(x + paddleWidth/2 + size * 0.09, y + size * 0.06);
  ctx.stroke();
};

// Draw clear horseshoe magnet logo (easy to understand)
const drawMagnetIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);

  const s = size * 0.38;
  ctx.save();
  ctx.translate(x, y + s * 0.08);

  // Horseshoe shape
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, s * 0.55);
  ctx.lineTo(-s * 0.55, -s * 0.15);
  ctx.quadraticCurveTo(-s * 0.55, -s * 0.55, 0, -s * 0.55);
  ctx.quadraticCurveTo(s * 0.55, -s * 0.55, s * 0.55, -s * 0.15);
  ctx.lineTo(s * 0.55, s * 0.55);
  ctx.lineTo(s * 0.28, s * 0.55);
  ctx.lineTo(s * 0.28, -s * 0.05);
  ctx.quadraticCurveTo(s * 0.28, -s * 0.28, 0, -s * 0.28);
  ctx.quadraticCurveTo(-s * 0.28, -s * 0.28, -s * 0.28, -s * 0.05);
  ctx.lineTo(-s * 0.28, s * 0.55);
  ctx.closePath();

  // Classic red-blue magnet gradient
  const grad = ctx.createLinearGradient(-s * 0.55, 0, s * 0.55, 0);
  grad.addColorStop(0, '#e53935');
  grad.addColorStop(0.48, '#e53935');
  grad.addColorStop(0.52, '#1e88e5');
  grad.addColorStop(1, '#1e88e5');
  ctx.fillStyle = grad;
  ctx.fill();

  // White poles
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-s * 0.55, s * 0.35, s * 0.27, s * 0.22);
  ctx.fillRect(s * 0.28, s * 0.35, s * 0.27, s * 0.22);

  // Small "N" and "S"
  ctx.fillStyle = '#111';
  ctx.font = `bold ${s * 0.22}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', -s * 0.415, s * 0.46);
  ctx.fillText('S', s * 0.415, s * 0.46);

  ctx.restore();
};

// Draw auto paddle icon ("AUTO" text in blue circle)
const drawAutoPaddleIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  // Yellow "AUTO" text
  ctx.fillStyle = 'hsl(50, 100%, 55%)';
  ctx.font = `bold ${size * 0.2}px Orbitron, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'hsl(50, 100%, 40%)';
  ctx.shadowBlur = 3;
  ctx.fillText('AUTO', x, y);
  ctx.shadowBlur = 0;
};

// Draw shock/lightning icon (white bolt in blue circle)
const drawShockIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  // White lightning bolt
  ctx.fillStyle = 'white';
  ctx.beginPath();
  const s = size * 0.2;
  ctx.moveTo(x + s * 0.15, y - s * 1.1);
  ctx.lineTo(x - s * 0.4, y - s * 0.1);
  ctx.lineTo(x + s * 0.1, y - s * 0.1);
  ctx.lineTo(x - s * 0.15, y + s * 1.1);
  ctx.lineTo(x + s * 0.4, y + s * 0.1);
  ctx.lineTo(x - s * 0.1, y + s * 0.1);
  ctx.closePath();
  ctx.fill();
};

// Draw laser icon (paddle with laser beams in blue circle)
const drawLaserIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  const paddleWidth = size * 0.4;
  const paddleHeight = size * 0.1;
  
  // White paddle
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.roundRect(x - paddleWidth/2, y + size * 0.1, paddleWidth, paddleHeight, paddleHeight/2);
  ctx.fill();
  
  // Red laser beams
  ctx.fillStyle = 'hsl(0, 85%, 55%)';
  ctx.fillRect(x - paddleWidth * 0.35, y - size * 0.2, size * 0.04, size * 0.28);
  ctx.fillRect(x + paddleWidth * 0.35 - size * 0.04, y - size * 0.2, size * 0.04, size * 0.28);
  
  // Laser tips
  ctx.beginPath();
  ctx.moveTo(x - paddleWidth * 0.35, y - size * 0.2);
  ctx.lineTo(x - paddleWidth * 0.35 + size * 0.02, y - size * 0.28);
  ctx.lineTo(x - paddleWidth * 0.35 + size * 0.04, y - size * 0.2);
  ctx.fill();
  
  ctx.beginPath();
  ctx.moveTo(x + paddleWidth * 0.35 - size * 0.04, y - size * 0.2);
  ctx.lineTo(x + paddleWidth * 0.35 - size * 0.02, y - size * 0.28);
  ctx.lineTo(x + paddleWidth * 0.35, y - size * 0.2);
  ctx.fill();
};

const drawHelperIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  ctx.fillStyle = 'hsl(190, 100%, 75%)';
  ctx.font = `bold ${size * 0.28}px Orbitron, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HELPER', x, y);
};

// Draw shield icon (barrier in blue circle)
const drawShieldIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  // Shield shape
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.25);
  ctx.lineTo(x - size * 0.18, y - size * 0.12);
  ctx.lineTo(x - size * 0.18, y + size * 0.05);
  ctx.quadraticCurveTo(x - size * 0.15, y + size * 0.2, x, y + size * 0.25);
  ctx.quadraticCurveTo(x + size * 0.15, y + size * 0.2, x + size * 0.18, y + size * 0.05);
  ctx.lineTo(x + size * 0.18, y - size * 0.12);
  ctx.closePath();
  ctx.fill();
  
  // Inner shield detail
  ctx.strokeStyle = 'hsl(200, 80%, 50%)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.15);
  ctx.lineTo(x - size * 0.1, y - size * 0.05);
  ctx.lineTo(x - size * 0.1, y + size * 0.05);
  ctx.quadraticCurveTo(x - size * 0.08, y + size * 0.12, x, y + size * 0.15);
  ctx.quadraticCurveTo(x + size * 0.08, y + size * 0.12, x + size * 0.1, y + size * 0.05);
  ctx.lineTo(x + size * 0.1, y - size * 0.05);
  ctx.closePath();
  ctx.stroke();
};

// Draw extra life icon (large heart in blue circle)
const drawExtraLifeIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  drawBlueCircleBackground(ctx, x, y, size);
  
  const heartSize = size * 0.30;
  
  // Red heart - BIGGER
  const heartGrad = ctx.createRadialGradient(x - heartSize * 0.2, y - heartSize * 0.3, 0, x, y, heartSize);
  heartGrad.addColorStop(0, 'hsl(350, 100%, 75%)');
  heartGrad.addColorStop(0.5, 'hsl(350, 90%, 55%)');
  heartGrad.addColorStop(1, 'hsl(340, 80%, 40%)');
  
  ctx.fillStyle = heartGrad;
  ctx.beginPath();
  ctx.moveTo(x, y + heartSize * 0.5);
  ctx.bezierCurveTo(x - heartSize * 1.2, y - heartSize * 0.2, x - heartSize * 0.6, y - heartSize * 0.9, x, y - heartSize * 0.3);
  ctx.bezierCurveTo(x + heartSize * 0.6, y - heartSize * 0.9, x + heartSize * 1.2, y - heartSize * 0.2, x, y + heartSize * 0.5);
  ctx.fill();
  
  // Highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x - heartSize * 0.25, y - heartSize * 0.2, heartSize * 0.2, 0, Math.PI * 2);
  ctx.fill();
};

// Draw the reference-style white sheet ghost inside the shared power-up circle.
const drawGhostIcon = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
) => {
  drawBlueCircleBackground(ctx, x, y, size);

  const s = size * 0.36;
  const purple = '#292268';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Thick dark-purple outline.
  ctx.beginPath();
  ctx.moveTo(x - s * 0.92, y + s * 0.92);
  ctx.bezierCurveTo(
    x - s * 0.70, y + s * 0.60,
    x - s * 0.63, y + s * 0.22,
    x - s * 0.62, y - s * 0.18,
  );
  ctx.bezierCurveTo(
    x - s * 0.62, y - s * 0.78,
    x - s * 0.28, y - s,
    x, y - s,
  );
  ctx.bezierCurveTo(
    x + s * 0.34, y - s,
    x + s * 0.62, y - s * 0.72,
    x + s * 0.62, y - s * 0.16,
  );
  ctx.bezierCurveTo(
    x + s * 0.62, y + s * 0.18,
    x + s * 0.77, y + s * 0.48,
    x + s * 0.94, y + s * 0.74,
  );
  ctx.bezierCurveTo(
    x + s * 0.73, y + s * 0.83,
    x + s * 0.53, y + s * 0.68,
    x + s * 0.40, y + s * 0.55,
  );
  ctx.bezierCurveTo(
    x + s * 0.28, y + s * 0.76,
    x + s * 0.10, y + s * 0.96,
    x - s * 0.02, y + s * 0.86,
  );
  ctx.bezierCurveTo(
    x - s * 0.18, y + s * 0.70,
    x - s * 0.23, y + s * 0.47,
    x - s * 0.31, y + s * 0.28,
  );
  ctx.bezierCurveTo(
    x - s * 0.48, y + s * 0.62,
    x - s * 0.68, y + s * 0.85,
    x - s * 0.92, y + s * 0.92,
  );
  ctx.closePath();

  ctx.fillStyle = '#ffffff';
   ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.fill();
  ctx.stroke();

  // Reference-style tall oval eyes.
  ctx.fillStyle = purple;
  ctx.beginPath();
  ctx.ellipse(x - s * 0.25, y - s * 0.27, s * 0.12, s * 0.23, 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(x + s * 0.25, y - s * 0.27, s * 0.12, s * 0.23, -0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
};

// ============ MAIN RENDERER ============

export const drawPowerUp = (
  ctx: CanvasRenderingContext2D,
  powerUp: PowerUp,
  gameTime: number
): void => {
  const { x, y, width, height, type } = powerUp;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const iconSize = Math.min(width, height) * 1.3;
  
  ctx.save();
  
  // Animated pulse
  const pulse = 1 + Math.sin(gameTime * 5) * 0.08;
  
  // Get glow color
  const { glowColor } = getPowerUpColors(type);
  
  // Subtle glow
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 15 * pulse;
  
  ctx.shadowBlur = 0;
  
  // Draw the icon
  drawPowerUpIcon(ctx, type, centerX, centerY, iconSize);
  
  ctx.restore();
};

const drawPowerUpIcon = (
  ctx: CanvasRenderingContext2D,
  type: PowerUpType,
  x: number,
  y: number,
  size: number
): void => {
  switch (type) {
    case 'fireball':
      drawFireballIcon(ctx, x, y, size);
      break;
    case 'multiball':
      drawMultiballIcon(ctx, x, y, size);
      break;
    case 'sevenball':
      drawSevenballIcon(ctx, x, y, size);
      break;
    case 'bigball':
      drawBigballIcon(ctx, x, y, size);
      break;
    case 'slow':
      drawSlowIcon(ctx, x, y, size);
      break;
    case 'widen':
      drawWidenIcon(ctx, x, y, size);
      break;
    case 'shrink':
      drawShrinkIcon(ctx, x, y, size);
      break;
    case 'extralife':
      drawExtraLifeIcon(ctx, x, y, size);
      break;
    case 'laser':
      drawLaserIcon(ctx, x, y, size);
      break;
    case 'helper':
      drawHelperIcon(ctx, x, y, size);
      break;
    case 'magnet':
      drawMagnetIcon(ctx, x, y, size);
      break;
    case 'shield':
      drawShieldIcon(ctx, x, y, size);
      break;
    case 'speedup':
      drawSpeedupIcon(ctx, x, y, size);
      break;
    case 'autopaddle':
      drawAutoPaddleIcon(ctx, x, y, size);
      break;
    case 'shock':
      drawShockIcon(ctx, x, y, size);
      break;
    case 'ghost':
      drawGhostIcon(ctx, x, y, size);
      break;
  }
};

const getPowerUpColors = (type: PowerUpType): { bgColor: string; glowColor: string; isNegative: boolean } => {
  const configs: Record<PowerUpType, { bgColor: string; glowColor: string; isNegative: boolean }> = {
    fireball: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    multiball: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    sevenball: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    bigball: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    slow: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    widen: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    shrink: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: true },
    extralife: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    laser: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    helper: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    magnet: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    shield: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    speedup: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: true },
    autopaddle: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    shock: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: false },
    ghost: { bgColor: 'hsl(200, 85%, 50%)', glowColor: 'hsla(200, 100%, 60%, 0.7)', isNegative: true },
  };
  return configs[type];
};

// Export power-up dimensions for game utils
export const POWERUP_DIMENSIONS = { width: POWERUP_WIDTH, height: POWERUP_HEIGHT };

