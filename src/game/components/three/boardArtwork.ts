import * as THREE from 'three';
import { BOARD_COLS, BOARD_ROWS, BOARD_SIZE, LADDERS, SNAKES, getTileCenter } from '../../data/board';

const TILE_PALETTE = ['#fef9c3', '#e0f2fe', '#dcfce7', '#f3e8ff'];

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawLadder(
  ctx: CanvasRenderingContext2D,
  from: number,
  to: number,
  cellSize: number
) {
  const start = getTileCenter(from, cellSize);
  const end = getTileCenter(to, cellSize);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const railOffset = cellSize * 0.11;
  const nx = -Math.sin(angle) * railOffset;
  const ny = Math.cos(angle) * railOffset;

  ctx.save();
  ctx.lineCap = 'round';

  // Soft drop shadow
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = cellSize * 0.065;
  ctx.beginPath();
  ctx.moveTo(start.x + nx + 5, start.y + ny + 7);
  ctx.lineTo(end.x + nx + 5, end.y + ny + 7);
  ctx.moveTo(start.x - nx + 5, start.y - ny + 7);
  ctx.lineTo(end.x - nx + 5, end.y - ny + 7);
  ctx.stroke();

  // Rungs
  const rungCount = Math.max(4, Math.floor(len / (cellSize * 0.34)));
  for (let i = 1; i < rungCount; i++) {
    const t = i / rungCount;
    const cx = start.x + dx * t;
    const cy = start.y + dy * t;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = cellSize * 0.058;
    ctx.beginPath();
    ctx.moveTo(cx + nx, cy + ny);
    ctx.lineTo(cx - nx, cy - ny);
    ctx.stroke();

    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = cellSize * 0.02;
    ctx.beginPath();
    ctx.moveTo(cx + nx, cy + ny);
    ctx.lineTo(cx - nx, cy - ny);
    ctx.stroke();
  }

  // Rails
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = cellSize * 0.068;
  ctx.beginPath();
  ctx.moveTo(start.x + nx, start.y + ny);
  ctx.lineTo(end.x + nx, end.y + ny);
  ctx.moveTo(start.x - nx, start.y - ny);
  ctx.lineTo(end.x - nx, end.y - ny);
  ctx.stroke();

  // Rail highlights
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = cellSize * 0.022;
  ctx.beginPath();
  ctx.moveTo(start.x + nx, start.y + ny);
  ctx.lineTo(end.x + nx, end.y + ny);
  ctx.moveTo(start.x - nx, start.y - ny);
  ctx.lineTo(end.x - nx, end.y - ny);
  ctx.stroke();

  ctx.restore();
}

function drawSnake(
  ctx: CanvasRenderingContext2D,
  from: number,
  to: number,
  index: number,
  cellSize: number
) {
  const head = getTileCenter(from, cellSize);
  const tail = getTileCenter(to, cellSize);
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const dir = index % 2 === 0 ? 1 : -1;
  const amp = cellSize * 0.27 * dir;

  const c1x = head.x + dx * 0.25 + nx * amp;
  const c1y = head.y + dy * 0.25 + ny * amp;
  const c2x = head.x + dx * 0.52 - nx * amp;
  const c2y = head.y + dy * 0.52 - ny * amp;
  const midX = head.x + dx * 0.6;
  const midY = head.y + dy * 0.6;
  const c3x = head.x + dx * 0.78 + nx * amp * 0.72;
  const c3y = head.y + dy * 0.78 + ny * amp * 0.72;

  const palettes = [
    { body: '#e11d48', stripe: '#fda4af', head: '#be123c' },
    { body: '#dc2626', stripe: '#fecaca', head: '#991b1b' },
    { body: '#7c3aed', stripe: '#ddd6fe', head: '#5b21b6' },
    { body: '#ea580c', stripe: '#fed7aa', head: '#c2410c' },
    { body: '#db2777', stripe: '#fbcfe8', head: '#9d174d' },
  ];
  const color = palettes[index % palettes.length];

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, midX, midY);
    ctx.quadraticCurveTo(c3x, c3y, tail.x, tail.y);
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Drop shadow
  ctx.save();
  ctx.translate(5, 7);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = cellSize * 0.15;
  tracePath();
  ctx.stroke();
  ctx.restore();

  // Body
  ctx.strokeStyle = color.body;
  ctx.lineWidth = cellSize * 0.125;
  tracePath();
  ctx.stroke();

  // Belly/scale stripes
  ctx.strokeStyle = color.stripe;
  ctx.lineWidth = cellSize * 0.048;
  ctx.setLineDash([cellSize * 0.06, cellSize * 0.13]);
  tracePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Tail tip
  ctx.fillStyle = color.head;
  ctx.beginPath();
  ctx.arc(tail.x, tail.y, cellSize * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Tongue
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = cellSize * 0.022;
  ctx.beginPath();
  ctx.moveTo(head.x, head.y - cellSize * 0.1);
  ctx.lineTo(head.x, head.y - cellSize * 0.19);
  ctx.lineTo(head.x - cellSize * 0.045, head.y - cellSize * 0.24);
  ctx.moveTo(head.x, head.y - cellSize * 0.19);
  ctx.lineTo(head.x + cellSize * 0.045, head.y - cellSize * 0.24);
  ctx.stroke();

  // Head
  ctx.fillStyle = color.head;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = cellSize * 0.022;
  ctx.beginPath();
  ctx.arc(head.x, head.y, cellSize * 0.125, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes
  [-0.045, 0.045].forEach((ox) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(head.x + ox * cellSize, head.y - cellSize * 0.03, cellSize * 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(head.x + ox * cellSize, head.y - cellSize * 0.035, cellSize * 0.015, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

/**
 * Menghasilkan gambar papan Ular Tangga 6x6 lengkap dengan ilustrasi ular & tangga 2D
 * beresolusi tinggi (1536x1536) persis seperti gaya versi sebelumnya, lalu ditempelkan ke permukaan papan 3D.
 */
export function createFullBoardArtworkTexture(): THREE.CanvasTexture {
  const size = 1536;
  const cellSize = size / BOARD_COLS;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark border backing (creates clean 4px grid lines)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, size, size);

  // 1) Draw all 36 pastel tiles
  for (let tile = 1; tile <= BOARD_SIZE; tile++) {
    const zeroBased = tile - 1;
    const rowFromBottom = Math.floor(zeroBased / BOARD_COLS);
    const colInRow = zeroBased % BOARD_COLS;
    const col = rowFromBottom % 2 === 0 ? colInRow : BOARD_COLS - 1 - colInRow;
    const rowFromTop = BOARD_ROWS - 1 - rowFromBottom;

    const x = col * cellSize + 3;
    const y = rowFromTop * cellSize + 3;
    const w = cellSize - 6;
    const h = cellSize - 6;

    if (tile === 1) {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#bbf7d0');
      grad.addColorStop(1, '#86efac');
      ctx.fillStyle = grad;
    } else if (tile === BOARD_SIZE) {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#fde68a');
      grad.addColorStop(1, '#fbbf24');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = TILE_PALETTE[tile % TILE_PALETTE.length];
    }
    ctx.fillRect(x, y, w, h);
  }

  // 2) Draw classic illustrated Ladders & Snakes
  Object.entries(LADDERS).forEach(([from, to]) => {
    drawLadder(ctx, Number(from), to, cellSize);
  });
  Object.entries(SNAKES).forEach(([from, to], idx) => {
    drawSnake(ctx, Number(from), to, idx, cellSize);
  });

  // 3) Draw crisp numbers & jump badges ON TOP of snakes/ladders so always 100% readable
  for (let tile = 1; tile <= BOARD_SIZE; tile++) {
    const zeroBased = tile - 1;
    const rowFromBottom = Math.floor(zeroBased / BOARD_COLS);
    const colInRow = zeroBased % BOARD_COLS;
    const col = rowFromBottom % 2 === 0 ? colInRow : BOARD_COLS - 1 - colInRow;
    const rowFromTop = BOARD_ROWS - 1 - rowFromBottom;

    const x = col * cellSize;
    const y = rowFromTop * cellSize;

    // Number pill (top-left)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    roundRect(ctx, x + 12, y + 12, 64, 46, 12);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tile), x + 44, y + 36);

    // Jump badge (top-right)
    const ladderTo = LADDERS[tile];
    const snakeTo = SNAKES[tile];
    if (ladderTo) {
      ctx.fillStyle = 'rgba(5, 150, 105, 0.92)';
      roundRect(ctx, x + cellSize - 84, y + 12, 72, 38, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 21px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`▲${ladderTo}`, x + cellSize - 48, y + 32);
    } else if (snakeTo) {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.92)';
      roundRect(ctx, x + cellSize - 84, y + 12, 72, 38, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 21px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`▼${snakeTo}`, x + cellSize - 48, y + 32);
    }

    // START / FINISH badges
    if (tile === 1) {
      ctx.fillStyle = '#065f46';
      roundRect(ctx, x + 16, y + cellSize - 56, 124, 40, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('START', x + 78, y + cellSize - 35);
    } else if (tile === BOARD_SIZE) {
      ctx.fillStyle = '#92400e';
      roundRect(ctx, x + 16, y + cellSize - 56, 146, 40, 10);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('★ FINISH', x + 89, y + cellSize - 35);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
