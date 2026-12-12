import {
  FitMode,
  PageSizeId,
  PageSizeSpec,
  PosterMetrics,
  RepeatCellGeometry,
  TileGeometry,
  TilingConfig,
  UploadedImage,
} from '../types/tiler';

export const PAGE_SIZES: Record<PageSizeId, PageSizeSpec> = {
  A4: { id: 'A4', name: 'A4', widthMm: 210, heightMm: 297, region: 'ISO' },
  A3: { id: 'A3', name: 'A3', widthMm: 297, heightMm: 420, region: 'ISO' },
  A5: { id: 'A5', name: 'A5', widthMm: 148, heightMm: 210, region: 'ISO' },
  Letter: { id: 'Letter', name: 'US Letter', widthMm: 215.9, heightMm: 279.4, region: 'US' },
  Legal: { id: 'Legal', name: 'US Legal', widthMm: 215.9, heightMm: 355.6, region: 'US' },
  Tabloid: { id: 'Tabloid', name: 'Tabloid', widthMm: 279.4, heightMm: 431.8, region: 'US' },
};

export const PAGE_SIZE_ORDER: PageSizeId[] = ['A4', 'A3', 'Letter', 'A5', 'Legal', 'Tabloid'];

export function formatLength(mm: number, unit: 'mm' | 'in', decimals = 0): string {
  if (unit === 'in') {
    const inches = mm / 25.4;
    return `${inches.toFixed(1)} in`;
  }
  return `${mm.toFixed(decimals)} mm`;
}

export function formatDimensions(wMm: number, hMm: number, unit: 'mm' | 'in'): string {
  if (unit === 'in') {
    return `${(wMm / 25.4).toFixed(1)} × ${(hMm / 25.4).toFixed(1)} in`;
  }
  return `${Math.round(wMm)} × ${Math.round(hMm)} mm`;
}

function fitRectInsideBox(
  boxW: number,
  boxH: number,
  imgW: number,
  imgH: number,
  fitMode: FitMode
): { x: number; y: number; w: number; h: number } {
  if (imgW <= 0 || imgH <= 0 || fitMode === 'stretch') {
    return { x: 0, y: 0, w: boxW, h: boxH };
  }

  const boxAspect = boxW / boxH;
  const imgAspect = imgW / imgH;

  if (fitMode === 'contain') {
    if (imgAspect > boxAspect) {
      const w = boxW;
      const h = boxW / imgAspect;
      return { x: 0, y: (boxH - h) / 2, w, h };
    } else {
      const h = boxH;
      const w = boxH * imgAspect;
      return { x: (boxW - w) / 2, y: 0, w, h };
    }
  }

  // cover
  if (imgAspect > boxAspect) {
    const h = boxH;
    const w = boxH * imgAspect;
    return { x: (boxW - w) / 2, y: 0, w, h };
  } else {
    const w = boxW;
    const h = boxW / imgAspect;
    return { x: 0, y: (boxH - h) / 2, w, h };
  }
}

export function computePosterMetrics(
  config: TilingConfig,
  image: UploadedImage | null
): PosterMetrics {
  const spec = PAGE_SIZES[config.pageSize];
  const sheetW = config.orientation === 'portrait' ? spec.widthMm : spec.heightMm;
  const sheetH = config.orientation === 'portrait' ? spec.heightMm : spec.widthMm;

  const safeMargin = Math.max(0, Math.min(config.marginMm, Math.min(sheetW, sheetH) * 0.2));
  const printableW = Math.max(10, sheetW - safeMargin * 2);
  const printableH = Math.max(10, sheetH - safeMargin * 2);

  const cols = Math.max(1, Math.min(10, Math.round(config.cols)));
  const rows = Math.max(1, Math.min(10, Math.round(config.rows)));

  const rotated90 = config.rotationDeg === 90 || config.rotationDeg === 270;
  const effectiveImgW = image
    ? rotated90
      ? image.naturalHeight
      : image.naturalWidth
    : printableW;
  const effectiveImgH = image
    ? rotated90
      ? image.naturalWidth
      : image.naturalHeight
    : printableH;

  // --- Repeat-on-Sheet mode (fit entire image inside each row x col cell on 1 sheet) ---
  const maxGapX = cols > 1 ? (printableW * 0.5) / (cols - 1) : 20;
  const maxGapY = rows > 1 ? (printableH * 0.5) / (rows - 1) : 20;
  const safeGap = Math.max(0, Math.min(config.tileGapMm, maxGapX, maxGapY));

  const cellW = Math.max(4, (printableW - (cols - 1) * safeGap) / cols);
  const cellH = Math.max(4, (printableH - (rows - 1) * safeGap) / rows);

  const fittedCellImg = fitRectInsideBox(
    cellW,
    cellH,
    effectiveImgW,
    effectiveImgH,
    config.fitMode
  );

  const repeatCells: RepeatCellGeometry[] = [];
  let cellIdx = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cellX = safeMargin + col * (cellW + safeGap);
      const cellY = safeMargin + row * (cellH + safeGap);
      repeatCells.push({
        index: cellIdx++,
        row,
        col,
        cellX,
        cellY,
        cellW,
        cellH,
        imgDrawX: cellX + fittedCellImg.x,
        imgDrawY: cellY + fittedCellImg.y,
        imgDrawW: fittedCellImg.w,
        imgDrawH: fittedCellImg.h,
      });
    }
  }

  // --- Split-across-pages mode (1 image tiled across cols x rows sheets) ---
  const maxOverlap = Math.min(printableW, printableH) * 0.35;
  const safeOverlap = Math.max(0, Math.min(config.overlapMm, maxOverlap));
  const stepX = printableW - safeOverlap;
  const stepY = printableH - safeOverlap;

  const totalPosterW = cols * printableW - (cols - 1) * safeOverlap;
  const totalPosterH = rows * printableH - (rows - 1) * safeOverlap;

  const fittedPoster = fitRectInsideBox(
    totalPosterW,
    totalPosterH,
    effectiveImgW,
    effectiveImgH,
    config.fitMode
  );

  const tiles: TileGeometry[] = [];
  let index = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const posterX = col * stepX;
      const posterY = row * stepY;

      const drawX = safeMargin + (fittedPoster.x - posterX);
      const drawY = safeMargin + (fittedPoster.y - posterY);

      const overlapX =
        Math.min(posterX + printableW, fittedPoster.x + fittedPoster.w) >
        Math.max(posterX, fittedPoster.x) + 0.05;
      const overlapY =
        Math.min(posterY + printableH, fittedPoster.y + fittedPoster.h) >
        Math.max(posterY, fittedPoster.y) + 0.05;

      tiles.push({
        index,
        row,
        col,
        posterX,
        posterY,
        printableW,
        printableH,
        drawX,
        drawY,
        drawW: fittedPoster.w,
        drawH: fittedPoster.h,
        hasImageContent: Boolean(image) && overlapX && overlapY,
      });
      index++;
    }
  }

  let effectiveDpi: number | null = null;
  if (image) {
    if (config.tilingMode === 'repeat') {
      const dpiX = effectiveImgW / (fittedCellImg.w / 25.4);
      const dpiY = effectiveImgH / (fittedCellImg.h / 25.4);
      effectiveDpi = Math.round(Math.min(dpiX, dpiY));
    } else if (fittedPoster.w > 0 && fittedPoster.h > 0) {
      const dpiX = effectiveImgW / (fittedPoster.w / 25.4);
      const dpiY = effectiveImgH / (fittedPoster.h / 25.4);
      effectiveDpi = Math.round(Math.min(dpiX, dpiY));
    }
  }

  return {
    sheetW,
    sheetH,
    printableW,
    printableH,
    stepX,
    stepY,
    totalPosterW,
    totalPosterH,
    effectiveImgW,
    effectiveImgH,
    imgRectX: fittedPoster.x,
    imgRectY: fittedPoster.y,
    imgRectW: fittedPoster.w,
    imgRectH: fittedPoster.h,
    effectiveDpi,
    totalPages: config.tilingMode === 'repeat' ? 1 : rows * cols,
    totalTiles: rows * cols,
    cellW,
    cellH,
    repeatCells,
    tiles,
  };
}

export function getDpiAssessment(dpi: number | null): {
  label: string;
  tone: 'good' | 'ok' | 'low' | 'none';
} {
  if (dpi === null) return { label: 'No image', tone: 'none' };
  if (dpi >= 180) return { label: `${dpi} DPI · Sharp print quality`, tone: 'good' };
  if (dpi >= 100) return { label: `${dpi} DPI · Good print quality`, tone: 'good' };
  if (dpi >= 60) return { label: `${dpi} DPI · Moderate resolution`, tone: 'ok' };
  return { label: `${dpi} DPI · Low resolution for this size`, tone: 'low' };
}
