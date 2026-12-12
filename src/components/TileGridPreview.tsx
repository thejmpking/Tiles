import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  Grid2x2,
  ImagePlus,
  Layers,
  Maximize2,
  RotateCw,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { PosterMetrics, TileGeometry, TilingConfig, UploadedImage } from '../types/tiler';
import {
  downloadRepeatSheetPng,
  loadImageElement,
  renderRepeatSheetToCanvas,
  renderTileToCanvas,
} from '../utils/tileRenderer';
import { formatDimensions, getDpiAssessment } from '../utils/tilingMath';

interface TileGridPreviewProps {
  config: TilingConfig;
  metrics: PosterMetrics;
  image: UploadedImage | null;
  onUploadClick: () => void;
  onFileDrop: (file: File) => void;
  onLoadSample: (variant: 'bauhaus' | 'botanical') => void;
  onRotateImage: () => void;
  onSelectTile: (tile: TileGeometry) => void;
}

export const TileGridPreview: React.FC<TileGridPreviewProps> = ({
  config,
  metrics,
  image,
  onUploadClick,
  onFileDrop,
  onLoadSample,
  onRotateImage,
  onSelectTile,
}) => {
  const [viewMode, setViewMode] = useState<'sheets' | 'assembled'>('sheets');
  const [isDragging, setIsDragging] = useState(false);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [savingPng, setSavingPng] = useState(false);
  const repeatSheetCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    if (!image) {
      setLoadedImg(null);
      return;
    }
    loadImageElement(image.src)
      .then((el) => {
        if (active) setLoadedImg(el);
      })
      .catch(() => {
        if (active) setLoadedImg(null);
      });
    return () => {
      active = false;
    };
  }, [image]);

  useEffect(() => {
    if (config.tilingMode !== 'repeat' || !loadedImg || !repeatSheetCanvasRef.current) return;
    const rendered = renderRepeatSheetToCanvas(loadedImg, metrics, config, 3.2, {
      showPreviewMarginGuide: true,
    });
    const dest = repeatSheetCanvasRef.current;
    dest.width = rendered.width;
    dest.height = rendered.height;
    dest.getContext('2d')?.drawImage(rendered, 0, 0);
  }, [config, metrics, loadedImg]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onFileDrop(file);
    }
  };

  const handleDownloadSheetPng = async () => {
    if (!image) return;
    setSavingPng(true);
    try {
      await downloadRepeatSheetPng(image.src, image.name, metrics, config);
    } finally {
      setSavingPng(false);
    }
  };

  const dpiInfo = getDpiAssessment(metrics.effectiveDpi);

  const totalCanvasW =
    viewMode === 'assembled'
      ? metrics.totalPosterW + (metrics.sheetW - metrics.printableW)
      : config.cols * metrics.sheetW;
  const totalCanvasH =
    viewMode === 'assembled'
      ? metrics.totalPosterH + (metrics.sheetH - metrics.printableH)
      : config.rows * metrics.sheetH;

  const gridAspect = (config.cols * metrics.sheetW) / (config.rows * metrics.sheetH);
  const sheetsMaxWidth = Math.max(260, Math.round(520 * gridAspect));

  const singleSheetAspect = metrics.sheetW / metrics.sheetH;
  const repeatMaxWidth = Math.max(240, Math.round(520 * singleSheetAspect));

  return (
    <section
      id="preview"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative rounded-2xl bg-white border transition-colors ${
        isDragging ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200'
      }`}
    >
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Grid2x2 className="w-4 h-4 text-blue-700 shrink-0" />
            <span>
              {config.pageSize} {config.orientation === 'portrait' ? 'Portrait' : 'Landscape'} Sheet
              {config.tilingMode === 'split' ? ' Grid' : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            <span>Sheet: {formatDimensions(metrics.sheetW, metrics.sheetH, config.unit)}</span>
            <span aria-hidden="true">·</span>
            {config.tilingMode === 'repeat' ? (
              <>
                <span>
                  {config.cols} × {config.rows} ({metrics.totalTiles}{' '}
                  {metrics.totalTiles === 1 ? 'tile' : 'tiles'})
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Each tile: {formatDimensions(metrics.cellW, metrics.cellH, config.unit)}
                </span>
              </>
            ) : (
              <>
                <span>
                  {config.cols} × {config.rows} ({metrics.totalPages}{' '}
                  {metrics.totalPages === 1 ? 'page' : 'pages'})
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Total: {formatDimensions(metrics.totalPosterW, metrics.totalPosterH, config.unit)}
                </span>
              </>
            )}

            {image && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    dpiInfo.tone === 'low'
                      ? 'text-amber-700 font-medium'
                      : dpiInfo.tone === 'good'
                      ? 'text-emerald-700 font-medium'
                      : 'text-slate-600'
                  }`}
                >
                  {dpiInfo.tone === 'low' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                  {dpiInfo.tone === 'good' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                  <span>{dpiInfo.label}</span>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {image && (
            <button
              type="button"
              onClick={onRotateImage}
              title="Rotate image 90 degrees"
              className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <RotateCw className="w-4 h-4" />
              <span className="hidden sm:inline">Rotate</span>
            </button>
          )}

          {image && config.tilingMode === 'repeat' && (
            <button
              type="button"
              disabled={savingPng}
              onClick={handleDownloadSheetPng}
              className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{savingPng ? 'Saving...' : 'Save PNG'}</span>
            </button>
          )}

          {config.tilingMode === 'split' && (
            <div
              role="group"
              aria-label="Preview view mode"
              className="flex items-center p-1 rounded-xl bg-slate-100"
            >
              <button
                type="button"
                onClick={() => setViewMode('sheets')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'sheets'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('assembled')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'assembled'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Assembled</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Drafting Board Canvas Area */}
      <div className="p-4 sm:p-6 bg-[#F1F3F6] rounded-b-2xl">
        {!image ? (
          <div className="flex flex-col items-center justify-center py-6 sm:py-10 px-4">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 text-center">
              Upload an image to tile on your {config.pageSize} sheet
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 text-center max-w-md mt-1.5">
              Your image will automatically fit into all {config.cols} × {config.rows} tiles.
            </p>

            <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={onUploadClick}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Upload Image</span>
              </button>

              <div className="flex items-center gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => onLoadSample('bauhaus')}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                  <span>Sample Poster</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLoadSample('botanical')}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
                  <span>Landscape Print</span>
                </button>
              </div>
            </div>
          </div>
        ) : config.tilingMode === 'repeat' ? (
          <div className="flex flex-col items-center">
            <div
              className="bg-white rounded-sm border border-slate-300 shadow-md overflow-hidden w-full"
              style={{
                aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}`,
                maxWidth: `min(100%, ${repeatMaxWidth}px)`,
              }}
            >
              <canvas ref={repeatSheetCanvasRef} className="w-full h-full block" />
            </div>

            <div className="w-full max-w-[760px] mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                <span>
                  {config.pageSize} {config.orientation} ·{' '}
                  {formatDimensions(metrics.sheetW, metrics.sheetH, config.unit)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                <Scissors className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {metrics.totalTiles} tiles · {config.tileGapMm} mm gap · {config.marginMm} mm margin
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            {viewMode === 'assembled' ? (
              <AssembledPosterCanvas
                img={loadedImg}
                metrics={metrics}
                config={config}
                aspectRatio={`${totalCanvasW} / ${totalCanvasH}`}
                onSelectTile={onSelectTile}
              />
            ) : (
              <div
                className="w-full mx-auto grid gap-2 sm:gap-3"
                style={{
                  gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                  maxWidth: `min(100%, ${sheetsMaxWidth}px)`,
                }}
              >
                {metrics.tiles.map((tile) => (
                  <SingleTileThumbnail
                    key={`${tile.index}-${config.cols}-${config.rows}-${config.pageSize}-${config.orientation}-${config.fitMode}-${config.marginMm}-${config.overlapMm}-${config.rotationDeg}-${config.showCutMarks}-${config.showTileLabels}`}
                    img={loadedImg}
                    tile={tile}
                    metrics={metrics}
                    config={config}
                    onSelect={() => onSelectTile(tile)}
                  />
                ))}
              </div>
            )}

            <div className="w-full max-w-[760px] mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                <span>Tap any sheet to inspect or print individually</span>
              </div>
              {config.overlapMm > 0 && (
                <div className="flex items-center gap-1.5 font-mono tabular-nums">
                  <Scissors className="w-3.5 h-3.5 text-slate-400" />
                  <span>{config.overlapMm} mm tape overlap per seam</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

interface AssembledPosterCanvasProps {
  img: HTMLImageElement | null;
  metrics: PosterMetrics;
  config: TilingConfig;
  aspectRatio: string;
  onSelectTile: (tile: TileGeometry) => void;
}

const AssembledPosterCanvas: React.FC<AssembledPosterCanvasProps> = ({
  img,
  metrics,
  config,
  onSelectTile,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;

    const maxPreviewDim = 1400;
    const scale = Math.min(
      maxPreviewDim / metrics.totalPosterW,
      maxPreviewDim / metrics.totalPosterH,
      4
    );

    const w = Math.max(1, Math.round(metrics.totalPosterW * scale));
    const h = Math.max(1, Math.round(metrics.totalPosterH * scale));
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(
      (metrics.imgRectX + metrics.imgRectW / 2) * scale,
      (metrics.imgRectY + metrics.imgRectH / 2) * scale
    );
    ctx.rotate((config.rotationDeg * Math.PI) / 180);
    const swapped = config.rotationDeg === 90 || config.rotationDeg === 270;
    const drawW = (swapped ? metrics.imgRectH : metrics.imgRectW) * scale;
    const drawH = (swapped ? metrics.imgRectW : metrics.imgRectH) * scale;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = Math.max(1, scale * 0.5);
    ctx.setLineDash([6, 4]);

    for (let c = 1; c < config.cols; c++) {
      const seamX = c * metrics.stepX * scale;
      ctx.beginPath();
      ctx.moveTo(seamX, 0);
      ctx.lineTo(seamX, h);
      ctx.stroke();

      if (config.overlapMm > 0) {
        const overlapEnd = (c * metrics.stepX + config.overlapMm) * scale;
        ctx.fillStyle = 'rgba(29, 78, 216, 0.10)';
        ctx.fillRect(seamX, 0, overlapEnd - seamX, h);
      }
    }

    for (let r = 1; r < config.rows; r++) {
      const seamY = r * metrics.stepY * scale;
      ctx.beginPath();
      ctx.moveTo(0, seamY);
      ctx.lineTo(w, seamY);
      ctx.stroke();

      if (config.overlapMm > 0) {
        const overlapEnd = (r * metrics.stepY + config.overlapMm) * scale;
        ctx.fillStyle = 'rgba(29, 78, 216, 0.10)';
        ctx.fillRect(0, seamY, w, overlapEnd - seamY);
      }
    }
    ctx.restore();
  }, [img, metrics, config]);

  return (
    <div className="w-full flex justify-center">
      <div
        className="relative bg-white shadow-md border border-slate-200 overflow-hidden select-none"
        style={{
          aspectRatio: `${metrics.totalPosterW} / ${metrics.totalPosterH}`,
          width: '100%',
          maxWidth: `min(100%, ${Math.round(520 * (metrics.totalPosterW / metrics.totalPosterH))}px)`,
        }}
      >
        <canvas ref={canvasRef} className="w-full h-full block object-contain" />

        {metrics.tiles.map((tile) => {
          const leftPct = (tile.posterX / metrics.totalPosterW) * 100;
          const topPct = (tile.posterY / metrics.totalPosterH) * 100;
          const widthPct = (tile.printableW / metrics.totalPosterW) * 100;
          const heightPct = (tile.printableH / metrics.totalPosterH) * 100;

          return (
            <button
              key={tile.index}
              type="button"
              onClick={() => onSelectTile(tile)}
              aria-label={`Inspect page ${tile.index + 1}, row ${tile.row + 1} column ${tile.col + 1}`}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
              className="absolute group border border-transparent hover:border-blue-600 hover:bg-blue-600/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 transition-colors cursor-pointer flex items-start justify-start p-1.5"
            >
              <span className="px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-mono tabular-nums leading-none opacity-85 group-hover:opacity-100 group-hover:bg-blue-700 transition-colors">
                {tile.index + 1}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SingleTileThumbnailProps {
  img: HTMLImageElement | null;
  tile: TileGeometry;
  metrics: PosterMetrics;
  config: TilingConfig;
  onSelect: () => void;
}

const SingleTileThumbnail: React.FC<SingleTileThumbnailProps> = ({
  img,
  tile,
  metrics,
  config,
  onSelect,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const dest = canvasRef.current;
    if (!dest || !img) return;
    const rendered = renderTileToCanvas(img, tile, metrics, config, 1.4, {
      showPreviewMarginGuide: true,
    });
    dest.width = rendered.width;
    dest.height = rendered.height;
    const ctx = dest.getContext('2d');
    if (ctx) {
      ctx.drawImage(rendered, 0, 0);
    }
  }, [img, tile, metrics, config]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative bg-white rounded-lg border border-slate-200 shadow-xs hover:border-blue-600 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-all overflow-hidden text-left cursor-pointer"
      style={{ aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}` }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-mono tabular-nums leading-none group-hover:bg-blue-700 transition-colors">
        {tile.index + 1} · R{tile.row + 1}C{tile.col + 1}
      </div>
    </button>
  );
};
