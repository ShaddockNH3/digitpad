export interface Point {
  x: number;
  y: number;
}

export type Stroke = Point[];

export interface InkBounds {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * 计算所有笔画（包含正在绘制的 liveStroke）在画布像素坐标系中的墨迹包围盒。
 */
export function computeInkBounds(
  strokes: readonly Stroke[],
  liveStroke: readonly Point[] | null,
  canvasWidth: number,
  canvasHeight: number,
  strokeWidthCss: number,
  canvasCssSize: number,
): InkBounds | null {
  if (canvasWidth < 1 || canvasHeight < 1 || canvasCssSize < 1) {
    return null;
  }

  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  let hasPoint = false;

  const scanStroke = (pts: readonly Point[]) => {
    for (const p of pts) {
      hasPoint = true;
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
  };

  for (const stroke of strokes) {
    scanStroke(stroke);
  }
  if (liveStroke && liveStroke.length > 0) {
    scanStroke(liveStroke);
  }

  if (!hasPoint) {
    return null;
  }

  const pad = strokeWidthCss / 2 / canvasCssSize;
  const sx = Math.max(0, Math.floor((x0 - pad) * canvasWidth));
  const sy = Math.max(0, Math.floor((y0 - pad) * canvasHeight));
  const ex = Math.min(canvasWidth, Math.ceil((x1 + pad) * canvasWidth));
  const ey = Math.min(canvasHeight, Math.ceil((y1 + pad) * canvasHeight));
  const sw = Math.max(3, ex - sx);
  const sh = Math.max(3, ey - sy);

  return {
    sx,
    sy,
    sw: Math.min(sw, canvasWidth - sx),
    sh: Math.min(sh, canvasHeight - sy),
  };
}

/**
 * 在 2D 画布上使用二次贝塞尔曲线平滑绘制单条归一化笔画。
 */
export function drawStrokePath(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  size: number,
  strokeWidth: number,
  color: string,
): void {
  const n = points.length;
  if (n === 0) return;

  ctx.beginPath();
  if (n === 1) {
    ctx.arc(
      points[0].x * size,
      points[0].y * size,
      strokeWidth / 2,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = color;
    ctx.fill();
    return;
  }

  ctx.moveTo(points[0].x * size, points[0].y * size);
  for (let i = 1; i < n - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    ctx.quadraticCurveTo(
      a.x * size,
      a.y * size,
      ((a.x + b.x) / 2) * size,
      ((a.y + b.y) / 2) * size,
    );
  }
  const last = points[n - 1];
  ctx.lineTo(last.x * size, last.y * size);
  ctx.stroke();
}
