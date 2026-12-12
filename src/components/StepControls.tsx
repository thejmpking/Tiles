import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns3,
  Copy,
  Expand,
  FileDown,
  FileText,
  Grid2x2,
  Hash,
  ImagePlus,
  ImageUp,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Printer,
  RectangleHorizontal,
  RectangleVertical,
  RotateCw,
  Rows3,
  Ruler,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
} from 'lucide-react';
import {
  FitMode,
  PageSizeId,
  PosterMetrics,
  TileGeometry,
  TilingConfig,
  TilingMode,
  UploadedImage,
} from '../types/tiler';
import {
  loadImageElement,
  renderRepeatSheetToCanvas,
  renderTileToCanvas,
} from '../utils/tileRenderer';
import {
  formatDimensions,
  getDpiAssessment,
  PAGE_SIZE_ORDER,
  PAGE_SIZES,
} from '../utils/tilingMath';

export type WizardStep = 1 | 2 | 3 | 4 | 5;

export const WIZARD_STEPS: Array<{
  id: WizardStep;
  shortLabel: string;
  title: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 1, shortLabel: 'Size', title: 'Select Page Size', Icon: FileText },
  { id: 2, shortLabel: 'Orient', title: 'Select Orientation', Icon: RectangleVertical },
  { id: 3, shortLabel: 'Upload', title: 'Upload Image', Icon: ImageUp },
  { id: 4, shortLabel: 'Grid', title: 'Columns & Rows', Icon: Grid2x2 },
  { id: 5, shortLabel: 'Print', title: 'Preview & Print', Icon: Printer },
];

interface StepIndicatorProps {
  currentStep: WizardStep;
  hasImage: boolean;
  onSelectStep: (step: WizardStep) => void;
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({
  currentStep,
  hasImage,
  onSelectStep,
}) => {
  return (
    <nav aria-label="Setup steps" className="w-full mb-5">
      <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {WIZARD_STEPS.map((step) => {
          const isActive = step.id === currentStep;
          const isCompleted =
            step.id < currentStep || (step.id === 3 && hasImage && currentStep !== 3);
          const StepIcon = step.Icon;

          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`w-full min-h-[52px] px-1.5 sm:px-3 py-2 rounded-xl border text-center transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 ${
                  isActive
                    ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                    : isCompleted
                    ? 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
                    : 'border-slate-200/80 bg-white/70 text-slate-500 hover:bg-white hover:text-slate-900'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : isCompleted
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isCompleted && !isActive ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  ) : (
                    <StepIcon className="w-3.5 h-3.5" />
                  )}
                </span>
                <span className="text-[11px] sm:text-xs font-medium whitespace-nowrap truncate max-w-full">
                  {step.shortLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

/* ---------------- Step 1: Page Size ---------------- */

interface StepPageSizeProps {
  config: TilingConfig;
  onChangeConfig: (patch: Partial<TilingConfig>) => void;
}

export const StepPageSize: React.FC<StepPageSizeProps> = ({ config, onChangeConfig }) => {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Choose paper size
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Pick the sheet size loaded in your printer.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Ruler className="w-4 h-4 text-slate-400 hidden sm:block" />
          <div
            className="flex items-center p-1 rounded-xl bg-slate-100"
            role="group"
            aria-label="Measurement units"
          >
            {(['mm', 'in'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChangeConfig({ unit: u })}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-mono font-medium transition-colors ${
                  config.unit === u
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {PAGE_SIZE_ORDER.map((id: PageSizeId) => {
          const spec = PAGE_SIZES[id];
          const active = config.pageSize === id;
          const dimLabel = formatDimensions(spec.widthMm, spec.heightMm, config.unit);

          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeConfig({ pageSize: id })}
              className={`min-h-[92px] p-4 rounded-2xl border text-left transition-all active:scale-[0.98] flex flex-col justify-between ${
                active
                  ? 'border-blue-700 bg-blue-50/70 ring-2 ring-blue-700/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-2">
                  <FileText
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  />
                  <span
                    className={`text-base font-bold ${
                      active ? 'text-blue-900' : 'text-slate-900'
                    }`}
                  >
                    {spec.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">{spec.region}</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600 mt-3">
                {dimLabel}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/* ---------------- Step 2: Orientation ---------------- */

interface StepOrientationProps {
  config: TilingConfig;
  onChangeConfig: (patch: Partial<TilingConfig>) => void;
}

export const StepOrientation: React.FC<StepOrientationProps> = ({ config, onChangeConfig }) => {
  const spec = PAGE_SIZES[config.pageSize];

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7">
      <div className="mb-5">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Select page orientation
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Choose how each {spec.name} sheet is oriented.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {(['portrait', 'landscape'] as const).map((orient) => {
          const active = config.orientation === orient;
          const w = orient === 'portrait' ? spec.widthMm : spec.heightMm;
          const h = orient === 'portrait' ? spec.heightMm : spec.widthMm;
          const OrientIcon = orient === 'portrait' ? RectangleVertical : RectangleHorizontal;

          return (
            <button
              key={orient}
              type="button"
              onClick={() => onChangeConfig({ orientation: orient })}
              className={`min-h-[140px] p-5 rounded-2xl border flex sm:flex-col items-center justify-start sm:justify-center gap-4 text-left sm:text-center transition-all active:scale-[0.98] ${
                active
                  ? 'border-blue-700 bg-blue-50/70 ring-2 ring-blue-700/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                  active
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <OrientIcon className="w-7 h-7 stroke-[1.75]" />
              </div>
              <div>
                <div
                  className={`text-base font-bold capitalize ${
                    active ? 'text-blue-900' : 'text-slate-900'
                  }`}
                >
                  {orient}
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                  {formatDimensions(w, h, config.unit)} per sheet
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/* ---------------- Step 3: Upload Image ---------------- */

interface StepImageUploadProps {
  config: TilingConfig;
  metrics: PosterMetrics;
  image: UploadedImage | null;
  onUploadClick: () => void;
  onFileDrop: (file: File) => void;
  onLoadSample: (variant: 'bauhaus' | 'botanical') => void;
  onRotateImage: () => void;
  onClearImage: () => void;
}

export const StepImageUpload: React.FC<StepImageUploadProps> = ({
  config,
  metrics,
  image,
  onUploadClick,
  onFileDrop,
  onLoadSample,
  onRotateImage,
  onClearImage,
}) => {
  const [isDragging, setIsDragging] = useState(false);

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

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`bg-white rounded-2xl border p-5 sm:p-7 transition-colors ${
        isDragging ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200'
      }`}
    >
      <div className="mb-5">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Upload your image
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Pick a photo or artwork first so you can preview how it fits in every tile on your{' '}
          {config.pageSize} {config.orientation} sheet.
        </p>
      </div>

      {!image ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 sm:p-10 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
            <ImageUp className="w-6 h-6" />
          </div>

          <button
            type="button"
            onClick={onUploadClick}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Choose Photo or Artwork</span>
          </button>

          <p className="text-xs text-slate-500 mt-3">
            Supports JPG, PNG, WebP, and SVG · Drag and drop supported
          </p>

          <div className="mt-6 pt-5 border-t border-slate-200 w-full max-w-sm">
            <div className="text-xs text-slate-500 mb-2.5">Or test with a built-in print:</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onLoadSample('bauhaus')}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                <span>Sample Poster</span>
              </button>
              <button
                type="button"
                onClick={() => onLoadSample('botanical')}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-slate-600" />
                <span>Landscape Print</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
          <div className="w-36 h-36 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 p-1.5">
            <img
              src={image.src}
              alt={image.name}
              referrerPolicy="no-referrer"
              style={{ transform: `rotate(${config.rotationDeg}deg)` }}
              className="max-w-full max-h-full object-contain transition-transform"
            />
          </div>

          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="text-sm font-semibold text-slate-900 truncate">{image.name}</div>
            <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
              {metrics.effectiveImgW} × {metrics.effectiveImgH} px ·{' '}
              {getDpiAssessment(metrics.effectiveDpi).label}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={onUploadClick}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-900 inline-flex items-center gap-1.5 transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-blue-700" />
                <span>Replace Image</span>
              </button>
              <button
                type="button"
                onClick={onRotateImage}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCw className="w-4 h-4" />
                <span>Rotate 90°</span>
              </button>
              <button
                type="button"
                onClick={onClearImage}
                aria-label="Remove image"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-slate-500 inline-flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* ---------------- Step 4: Columns & Rows with Live Exact-Sheet Preview ---------------- */

const GRID_PRESETS: Array<{ cols: number; rows: number; label: string }> = [
  { cols: 1, rows: 2, label: '1 × 2' },
  { cols: 2, rows: 2, label: '2 × 2' },
  { cols: 2, rows: 3, label: '2 × 3' },
  { cols: 3, rows: 3, label: '3 × 3' },
  { cols: 3, rows: 4, label: '3 × 4' },
];

interface StepGridLayoutProps {
  config: TilingConfig;
  metrics: PosterMetrics;
  image: UploadedImage | null;
  onChangeConfig: (patch: Partial<TilingConfig>) => void;
  onUploadClick: () => void;
  onRotateImage: () => void;
}

interface SplitSheetTileProps {
  img: HTMLImageElement;
  tile: TileGeometry;
  metrics: PosterMetrics;
  config: TilingConfig;
}

const SplitSheetTile: React.FC<SplitSheetTileProps> = ({ img, tile, metrics, config }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const dest = canvasRef.current;
    if (!dest) return;
    const rendered = renderTileToCanvas(img, tile, metrics, config, 1.25, {
      showPreviewMarginGuide: true,
    });
    dest.width = rendered.width;
    dest.height = rendered.height;
    dest.getContext('2d')?.drawImage(rendered, 0, 0);
  }, [img, tile, metrics, config]);

  return (
    <div
      className="relative bg-white rounded-sm border border-slate-300 shadow-xs overflow-hidden"
      style={{ aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}` }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
      <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-mono tabular-nums leading-none">
        {tile.index + 1}
      </span>
    </div>
  );
};

export const StepGridLayout: React.FC<StepGridLayoutProps> = ({
  config,
  metrics,
  image,
  onChangeConfig,
  onUploadClick,
  onRotateImage,
}) => {
  const repeatCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);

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
    if (config.tilingMode !== 'repeat' || !loadedImg || !repeatCanvasRef.current) return;
    const rendered = renderRepeatSheetToCanvas(loadedImg, metrics, config, 2.2, {
      showPreviewMarginGuide: true,
    });
    const dest = repeatCanvasRef.current;
    dest.width = rendered.width;
    dest.height = rendered.height;
    dest.getContext('2d')?.drawImage(rendered, 0, 0);
  }, [config, metrics, loadedImg]);

  const updateCols = (delta: number) => {
    onChangeConfig({ cols: Math.max(1, Math.min(10, config.cols + delta)) });
  };
  const updateRows = (delta: number) => {
    onChangeConfig({ rows: Math.max(1, Math.min(10, config.rows + delta)) });
  };

  const singleSheetAspect = metrics.sheetW / metrics.sheetH;
  const repeatMaxWidthPx = Math.max(190, Math.round(300 * singleSheetAspect));

  const splitGridAspect = (config.cols * metrics.sheetW) / (config.rows * metrics.sheetH);
  const splitMaxWidthPx = Math.max(200, Math.round(280 * splitGridAspect));

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            How many columns and rows?
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {config.tilingMode === 'repeat'
              ? `Fits your image inside each of the ${metrics.totalTiles} tiles on one ${config.pageSize} ${config.orientation} sheet.`
              : `Splits your image across ${metrics.totalPages} ${config.pageSize} ${config.orientation} sheets.`}
          </p>
        </div>

        {image && (
          <button
            type="button"
            onClick={onRotateImage}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        {/* Live Exact-Sheet Preview */}
        <div className="order-1 md:order-2 rounded-2xl bg-[#F1F3F6] border border-slate-200 p-4 sm:p-5 flex flex-col items-center justify-center min-h-[270px]">
          <div className="mb-2.5 text-[11px] font-mono tabular-nums text-slate-600 text-center">
            Sheet: {config.pageSize} {config.orientation} ·{' '}
            {formatDimensions(metrics.sheetW, metrics.sheetH, config.unit)}
          </div>

          {config.tilingMode === 'repeat' ? (
            image && loadedImg ? (
              <div
                className="bg-white rounded-sm border border-slate-300 shadow-md overflow-hidden w-full"
                style={{
                  aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}`,
                  maxWidth: `min(100%, ${repeatMaxWidthPx}px)`,
                }}
              >
                <canvas ref={repeatCanvasRef} className="w-full h-full block" />
              </div>
            ) : (
              <div className="w-full flex flex-col items-center">
                <div
                  className="bg-white rounded-sm border border-slate-300 shadow-sm p-2 w-full grid gap-1"
                  style={{
                    aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}`,
                    maxWidth: `min(100%, ${repeatMaxWidthPx}px)`,
                    gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
                  }}
                >
                  {metrics.repeatCells.map((cell) => (
                    <div
                      key={cell.index}
                      className="border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-[10px] font-mono tabular-nums text-slate-400"
                    >
                      {cell.index + 1}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onUploadClick}
                  className="mt-3 text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Upload an image to preview tiles</span>
                </button>
              </div>
            )
          ) : image && loadedImg ? (
            <div
              className="grid gap-1.5 w-full"
              style={{
                gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                maxWidth: `min(100%, ${splitMaxWidthPx}px)`,
              }}
            >
              {metrics.tiles.map((tile) => (
                <SplitSheetTile
                  key={tile.index}
                  img={loadedImg}
                  tile={tile}
                  metrics={metrics}
                  config={config}
                />
              ))}
            </div>
          ) : (
            <div className="w-full flex flex-col items-center">
              <div
                className="grid gap-1.5 w-full"
                style={{
                  gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
                  maxWidth: `min(100%, ${splitMaxWidthPx}px)`,
                }}
              >
                {metrics.tiles.map((tile) => (
                  <div
                    key={tile.index}
                    style={{ aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}` }}
                    className="bg-white rounded-sm border border-slate-300 shadow-2xs flex items-center justify-center text-[10px] font-mono tabular-nums text-slate-500"
                  >
                    {tile.index + 1}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onUploadClick}
                className="mt-3 text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Upload an image to preview split</span>
              </button>
            </div>
          )}

          <div className="mt-3 text-[11px] font-mono tabular-nums text-slate-500 text-center">
            {config.tilingMode === 'repeat' ? (
              <>
                {config.cols} × {config.rows} ({metrics.totalTiles}{' '}
                {metrics.totalTiles === 1 ? 'tile' : 'tiles'}) · Each tile:{' '}
                {formatDimensions(metrics.cellW, metrics.cellH, config.unit)}
              </>
            ) : (
              <>
                {config.cols} × {config.rows} ({metrics.totalPages}{' '}
                {metrics.totalPages === 1 ? 'sheet' : 'sheets'}) · Total:{' '}
                {formatDimensions(metrics.totalPosterW, metrics.totalPosterH, config.unit)}
              </>
            )}
          </div>
        </div>

        {/* Steppers, Mode, Presets & Fit Toggle */}
        <div className="order-2 md:order-1 space-y-4">
          {/* Tiling Mode Toggle */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Tiling layout</div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  { id: 'repeat', label: 'Fit in Each Tile', Icon: Copy },
                  { id: 'split', label: 'Split Across Pages', Icon: SplitSquareHorizontal },
                ] as Array<{ id: TilingMode; label: string; Icon: React.FC<{ className?: string }> }>
              ).map((m) => {
                const active = config.tilingMode === m.id;
                const ModeIcon = m.Icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeConfig({ tilingMode: m.id })}
                    className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ModeIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 p-3 bg-slate-50/70">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 mb-2.5">
                <Columns3 className="w-3.5 h-3.5 text-slate-500" />
                <span>Columns</span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => updateCols(-1)}
                  disabled={config.cols <= 1}
                  aria-label="Decrease columns"
                  className="min-h-[46px] min-w-[46px] rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {config.cols}
                </span>
                <button
                  type="button"
                  onClick={() => updateCols(1)}
                  disabled={config.cols >= 10}
                  aria-label="Increase columns"
                  className="min-h-[46px] min-w-[46px] rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-3 bg-slate-50/70">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 mb-2.5">
                <Rows3 className="w-3.5 h-3.5 text-slate-500" />
                <span>Rows</span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => updateRows(-1)}
                  disabled={config.rows <= 1}
                  aria-label="Decrease rows"
                  className="min-h-[46px] min-w-[46px] rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {config.rows}
                </span>
                <button
                  type="button"
                  onClick={() => updateRows(1)}
                  disabled={config.rows >= 10}
                  aria-label="Increase rows"
                  className="min-h-[46px] min-w-[46px] rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 disabled:opacity-40 transition-all"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2">
              <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
              <span>Quick presets</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {GRID_PRESETS.map((preset) => {
                const active = config.cols === preset.cols && config.rows === preset.rows;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeConfig({ cols: preset.cols, rows: preset.rows })}
                    className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-mono tabular-nums font-medium transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">Image scaling</div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  { id: 'contain', label: 'Fit Inside', Icon: Minimize2 },
                  { id: 'cover', label: 'Fill Tile', Icon: Maximize2 },
                  { id: 'stretch', label: 'Stretch', Icon: Expand },
                ] as const
              ).map((opt) => {
                const active = config.fitMode === opt.id;
                const FitIcon = opt.Icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeConfig({ fitMode: opt.id })}
                    className={`min-h-[40px] px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FitIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ---------------- Step 5: Fit, Margin & Print Panel ---------------- */

interface StepFitAndPrintControlsProps {
  config: TilingConfig;
  metrics: PosterMetrics;
  hasImage: boolean;
  isPreparingPrint: boolean;
  pdfProgress: { current: number; total: number } | null;
  onChangeConfig: (patch: Partial<TilingConfig>) => void;
  onPrintAll: () => void;
  onDownloadPdf: () => void;
}

export const StepFitAndPrintControls: React.FC<StepFitAndPrintControlsProps> = ({
  config,
  metrics,
  hasImage,
  isPreparingPrint,
  pdfProgress,
  onChangeConfig,
  onPrintAll,
  onDownloadPdf,
}) => {
  const fitOptions: Array<{
    id: FitMode;
    label: string;
    Icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'contain', label: 'Fit Inside', Icon: Minimize2 },
    { id: 'cover', label: 'Fill Tile', Icon: Maximize2 },
    { id: 'stretch', label: 'Stretch', Icon: Expand },
  ];

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <SlidersHorizontal className="w-4 h-4 text-slate-500" />
          <span>Fit &amp; Print Settings</span>
        </div>

        {/* Tiling Mode */}
        <div>
          <div className="text-xs font-medium text-slate-600 mb-2">Tiling Layout</div>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
            {(
              [
                { id: 'repeat', label: 'Fit in Each Tile', Icon: Copy },
                { id: 'split', label: 'Split Poster', Icon: SplitSquareHorizontal },
              ] as Array<{ id: TilingMode; label: string; Icon: React.FC<{ className?: string }> }>
            ).map((m) => {
              const active = config.tilingMode === m.id;
              const ModeIcon = m.Icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeConfig({ tilingMode: m.id })}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ModeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fit Mode */}
        <div>
          <div className="text-xs font-medium text-slate-600 mb-2">Image Scaling</div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100">
            {fitOptions.map((opt) => {
              const active = config.fitMode === opt.id;
              const FitIcon = opt.Icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeConfig({ fitMode: opt.id })}
                  className={`min-h-[40px] px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FitIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            {config.fitMode === 'contain' && 'Keeps 100% of your image visible inside each tile.'}
            {config.fitMode === 'cover' && 'Fills each tile edge-to-edge, trimming excess edges.'}
            {config.fitMode === 'stretch' && 'Stretches the image to match the exact tile shape.'}
          </p>
        </div>

        {/* Margins & Tile Spacing / Overlap */}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
              Page Margin
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100">
              {[0, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeConfig({ marginMm: m })}
                  className={`min-h-[36px] rounded-md text-[11px] font-mono tabular-nums font-medium transition-colors ${
                    config.marginMm === m
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}mm
                </button>
              ))}
            </div>
          </div>

          {config.tilingMode === 'repeat' ? (
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                Tile Gap
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100">
                {[0, 3, 6].map((gap) => (
                  <button
                    key={gap}
                    type="button"
                    onClick={() => onChangeConfig({ tileGapMm: gap })}
                    className={`min-h-[36px] rounded-md text-[11px] font-mono tabular-nums font-medium transition-colors ${
                      config.tileGapMm === gap
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {gap}mm
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                Tape Overlap
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100">
                {[0, 5, 10].map((ov) => (
                  <button
                    key={ov}
                    type="button"
                    onClick={() => onChangeConfig({ overlapMm: ov })}
                    className={`min-h-[36px] rounded-md text-[11px] font-mono tabular-nums font-medium transition-colors ${
                      config.overlapMm === ov
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ov}mm
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="min-h-[44px] px-3 rounded-xl border border-slate-200 flex items-center gap-2 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={config.showCutMarks}
              onChange={(e) => onChangeConfig({ showCutMarks: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <Scissors className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="text-xs font-medium text-slate-700">Cut lines</span>
          </label>

          <label className="min-h-[44px] px-3 rounded-xl border border-slate-200 flex items-center gap-2 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={config.showTileLabels}
              onChange={(e) => onChangeConfig({ showTileLabels: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <Hash className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="text-xs font-medium text-slate-700">Tile numbers</span>
          </label>
        </div>
      </section>

      {/* Desktop Print & Export Card */}
      <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <button
          type="button"
          disabled={!hasImage || isPreparingPrint}
          onClick={onPrintAll}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-all whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          <span>
            {isPreparingPrint
              ? 'Preparing Print...'
              : config.tilingMode === 'repeat'
              ? `Print ${config.pageSize} Sheet (${metrics.totalTiles} ${
                  metrics.totalTiles === 1 ? 'tile' : 'tiles'
                })`
              : `Print All ${metrics.totalPages} ${metrics.totalPages === 1 ? 'Page' : 'Pages'}`}
          </span>
        </button>

        <button
          type="button"
          disabled={!hasImage || Boolean(pdfProgress)}
          onClick={onDownloadPdf}
          className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <FileDown className="w-4 h-4" />
          <span>
            {pdfProgress
              ? `Generating PDF (${pdfProgress.current}/${pdfProgress.total})...`
              : config.tilingMode === 'repeat'
              ? 'Download Print-Ready PDF'
              : 'Download Multi-Page PDF'}
          </span>
        </button>
      </div>
    </div>
  );
};
