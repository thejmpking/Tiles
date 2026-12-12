import { jsPDF } from 'jspdf';
import { PosterMetrics, RotationDeg, TileGeometry, TilingConfig } from '../types/tiler';

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Draws the source image onto a canvas context applying rotationDeg inside target box (x, y, w, h).
 */
export function drawRotatedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  rotationDeg: RotationDeg
) {
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);

  const swapped = rotationDeg === 90 || rotationDeg === 270;
  const drawW = swapped ? h : w;
  const drawH = swapped ? w : h;

  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

/**
 * Renders a single sheet containing all rows x cols tiles with the complete image fitted inside each cell.
 */
export function renderRepeatSheetToCanvas(
  img: HTMLImageElement,
  metrics: PosterMetrics,
  config: TilingConfig,
  pxPerMm: number,
  options?: { showPreviewMarginGuide?: boolean }
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(metrics.sheetW * pxPerMm));
  canvas.height = Math.max(1, Math.round(metrics.sheetH * pxPerMm));

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Crisp paper white background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const marginPx = ((metrics.sheetW - metrics.printableW) / 2) * pxPerMm;
  const printableWPx = metrics.printableW * pxPerMm;
  const printableHPx = metrics.printableH * pxPerMm;

  // Optional screen preview margin guide
  if (options?.showPreviewMarginGuide && marginPx > 0.5) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
    ctx.setLineDash([Math.max(2, 1.5 * pxPerMm), Math.max(2, 1.5 * pxPerMm)]);
    ctx.strokeRect(marginPx, marginPx, printableWPx, printableHPx);
    ctx.restore();
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  for (const cell of metrics.repeatCells) {
    const cx = cell.cellX * pxPerMm;
    const cy = cell.cellY * pxPerMm;
    const cw = cell.cellW * pxPerMm;
    const ch = cell.cellH * pxPerMm;

    // Clip strictly to this tile cell so cover-mode never bleeds into neighbors
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cw, ch);
    ctx.clip();

    drawRotatedImage(
      ctx,
      img,
      cell.imgDrawX * pxPerMm,
      cell.imgDrawY * pxPerMm,
      cell.imgDrawW * pxPerMm,
      cell.imgDrawH * pxPerMm,
      config.rotationDeg
    );
    ctx.restore();

    // Subtle cut lines around each tile for easy trimming
    if (config.showCutMarks) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = Math.max(1, 0.22 * pxPerMm);
      ctx.setLineDash([Math.max(2, 1.5 * pxPerMm), Math.max(2, 1.5 * pxPerMm)]);
      ctx.strokeRect(cx + 0.5, cy + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
      ctx.restore();
    }

    // Optional small corner tile index label
    if (config.showTileLabels) {
      ctx.save();
      const label = `${cell.index + 1}`;
      const fontSize = Math.max(8, Math.round(Math.min(2.6 * pxPerMm, ch * 0.14)));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
      const padX = Math.max(2, 1.2 * pxPerMm);
      const boxH = fontSize * 1.4;
      const boxW = ctx.measureText(label).width + padX * 2;
      const bx = cx + Math.max(1, 1.2 * pxPerMm);
      const by = cy + Math.max(1, 1.2 * pxPerMm);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + padX, by + boxH / 2);
      ctx.restore();
    }
  }

  return canvas;
}

/**
 * Renders a single printable sheet tile (Split-across-pages mode) onto a Canvas at pxPerMm resolution.
 */
export function renderTileToCanvas(
  img: HTMLImageElement,
  tile: TileGeometry,
  metrics: PosterMetrics,
  config: TilingConfig,
  pxPerMm: number,
  options?: { showPreviewMarginGuide?: boolean }
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(metrics.sheetW * pxPerMm));
  canvas.height = Math.max(1, Math.round(metrics.sheetH * pxPerMm));

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const marginPx = ((metrics.sheetW - metrics.printableW) / 2) * pxPerMm;
  const printableWPx = metrics.printableW * pxPerMm;
  const printableHPx = metrics.printableH * pxPerMm;

  ctx.save();
  ctx.beginPath();
  ctx.rect(marginPx, marginPx, printableWPx, printableHPx);
  ctx.clip();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  drawRotatedImage(
    ctx,
    img,
    tile.drawX * pxPerMm,
    tile.drawY * pxPerMm,
    tile.drawW * pxPerMm,
    tile.drawH * pxPerMm,
    config.rotationDeg
  );

  ctx.restore();

  if (options?.showPreviewMarginGuide && marginPx > 0.5) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
    ctx.setLineDash([Math.max(2, 1.5 * pxPerMm), Math.max(2, 1.5 * pxPerMm)]);
    ctx.strokeRect(marginPx, marginPx, printableWPx, printableHPx);
    ctx.restore();
  }

  if (config.showCutMarks) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);

    const tickLen = Math.min(4 * pxPerMm, Math.max(2 * pxPerMm, marginPx * 0.7));
    const left = marginPx;
    const right = marginPx + printableWPx;
    const top = marginPx;
    const bottom = marginPx + printableHPx;

    const drawCornerTicks = (cx: number, cy: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dx * tickLen, cy);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + dy * tickLen);
      ctx.stroke();
    };

    if (marginPx >= 1.5 * pxPerMm) {
      drawCornerTicks(left, top, -1, -1);
      drawCornerTicks(right, top, 1, -1);
      drawCornerTicks(left, bottom, -1, 1);
      drawCornerTicks(right, bottom, 1, 1);
    } else {
      ctx.setLineDash([2 * pxPerMm, 2 * pxPerMm]);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.strokeRect(left + 0.5, top + 0.5, printableWPx - 1, printableHPx - 1);
    }
    ctx.restore();
  }

  if (config.showTileLabels) {
    ctx.save();
    const labelText = `R${tile.row + 1} · C${tile.col + 1}  (${tile.index + 1}/${metrics.totalPages})`;
    const fontSize = Math.max(9, Math.round(2.8 * pxPerMm));
    ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;

    if (marginPx >= 4 * pxPerMm) {
      ctx.fillStyle = 'rgba(71, 85, 105, 0.85)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, marginPx, canvas.height - marginPx / 2);
    } else {
      const paddingX = 2 * pxPerMm;
      const boxH = fontSize * 1.5;
      const metricsText = ctx.measureText(labelText);
      const boxW = metricsText.width + paddingX * 2;
      const bx = marginPx + 2 * pxPerMm;
      const by = marginPx + printableHPx - boxH - 2 * pxPerMm;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, bx + paddingX, by + boxH / 2);
    }
    ctx.restore();
  }

  return canvas;
}

/**
 * Generates high-resolution JPEG data URLs for printing via window.print().
 */
export async function renderAllTilesAsDataUrls(
  imageSrc: string,
  metrics: PosterMetrics,
  config: TilingConfig,
  pxPerMm = 7
): Promise<string[]> {
  const img = await loadImageElement(imageSrc);

  if (config.tilingMode === 'repeat') {
    const canvas = renderRepeatSheetToCanvas(img, metrics, config, pxPerMm);
    return [canvas.toDataURL('image/jpeg', 0.95)];
  }

  return metrics.tiles.map((tile) => {
    const canvas = renderTileToCanvas(img, tile, metrics, config, pxPerMm);
    return canvas.toDataURL('image/jpeg', 0.94);
  });
}

/**
 * Exports a ready-to-print PDF sized in exact millimeters using jsPDF.
 */
export async function exportTiledPdf(
  imageSrc: string,
  imageName: string,
  metrics: PosterMetrics,
  config: TilingConfig,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const img = await loadImageElement(imageSrc);
  const baseName = imageName.replace(/\.[^/.]+$/, '') || 'tiled-print';

  const pdf = new jsPDF({
    orientation: config.orientation,
    unit: 'mm',
    format: [metrics.sheetW, metrics.sheetH],
    compress: true,
  });

  if (config.tilingMode === 'repeat') {
    const canvas = renderRepeatSheetToCanvas(img, metrics, config, 8);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, metrics.sheetW, metrics.sheetH, undefined, 'FAST');
    onProgress?.(1, 1);
    pdf.save(`${baseName}-${config.pageSize}-${config.cols}x${config.rows}-grid.pdf`);
    return;
  }

  const totalPages = metrics.totalPages;
  const pxPerMm = totalPages > 16 ? 4.5 : totalPages > 6 ? 5.5 : 7;

  for (let i = 0; i < metrics.tiles.length; i++) {
    const tile = metrics.tiles[i];
    if (i > 0) {
      pdf.addPage([metrics.sheetW, metrics.sheetH], config.orientation);
    }
    const canvas = renderTileToCanvas(img, tile, metrics, config, pxPerMm);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, metrics.sheetW, metrics.sheetH, undefined, 'FAST');
    onProgress?.(i + 1, metrics.tiles.length);
    await new Promise((r) => setTimeout(r, 0));
  }

  pdf.save(`${baseName}-${config.pageSize}-${config.cols}x${config.rows}-poster.pdf`);
}

/**
 * Downloads the full repeat-grid sheet as a high-res PNG.
 */
export async function downloadRepeatSheetPng(
  imageSrc: string,
  imageName: string,
  metrics: PosterMetrics,
  config: TilingConfig
): Promise<void> {
  const img = await loadImageElement(imageSrc);
  const canvas = renderRepeatSheetToCanvas(img, metrics, config, 8);
  const link = document.createElement('a');
  const baseName = imageName.replace(/\.[^/.]+$/, '') || 'sheet';
  link.download = `${baseName}-${config.pageSize}-${config.cols}x${config.rows}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/**
 * Downloads a single split tile as a high-res PNG file.
 */
export async function downloadSingleTilePng(
  imageSrc: string,
  imageName: string,
  tile: TileGeometry,
  metrics: PosterMetrics,
  config: TilingConfig
): Promise<void> {
  const img = await loadImageElement(imageSrc);
  const canvas = renderTileToCanvas(img, tile, metrics, config, 8);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const baseName = imageName.replace(/\.[^/.]+$/, '') || 'tile';
  link.download = `${baseName}-R${tile.row + 1}C${tile.col + 1}.png`;
  link.href = dataUrl;
  link.click();
}
