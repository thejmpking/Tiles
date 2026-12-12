import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FileDown,
  ImagePlus,
  LayoutGrid,
  Printer,
  RotateCcw,
} from 'lucide-react';
import {
  StepFitAndPrintControls,
  StepGridLayout,
  StepImageUpload,
  StepIndicator,
  StepOrientation,
  StepPageSize,
  WIZARD_STEPS,
  WizardStep,
} from './components/StepControls';
import { TileGridPreview } from './components/TileGridPreview';
import { TileInspectorModal } from './components/TileInspectorModal';
import { RotationDeg, TileGeometry, TilingConfig, UploadedImage } from './types/tiler';
import { createSamplePoster } from './utils/sampleImages';
import {
  exportTiledPdf,
  loadImageElement,
  renderAllTilesAsDataUrls,
  renderTileToCanvas,
} from './utils/tileRenderer';
import { computePosterMetrics, formatDimensions } from './utils/tilingMath';

const DEFAULT_CONFIG: TilingConfig = {
  tilingMode: 'repeat',
  pageSize: 'A4',
  orientation: 'portrait',
  cols: 2,
  rows: 2,
  fitMode: 'contain',
  marginMm: 5,
  tileGapMm: 3,
  overlapMm: 5,
  showCutMarks: true,
  showTileLabels: false,
  rotationDeg: 0,
  unit: 'mm',
};

export default function App() {
  const [step, setStep] = useState<WizardStep>(1);
  const [config, setConfig] = useState<TilingConfig>(DEFAULT_CONFIG);
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [selectedTile, setSelectedTile] = useState<TileGeometry | null>(null);
  const [printPages, setPrintPages] = useState<string[]>([]);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const metrics = useMemo(() => computePosterMetrics(config, image), [config, image]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<TilingConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleFileSelected = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorBanner('Please select a valid image file (PNG, JPG, WebP, or SVG).');
      return;
    }

    setErrorBanner(null);
    const nextUrl = URL.createObjectURL(file);

    const probe = new Image();
    probe.onload = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      objectUrlRef.current = nextUrl;

      setImage({
        name: file.name,
        src: nextUrl,
        naturalWidth: probe.naturalWidth,
        naturalHeight: probe.naturalHeight,
        fileSizeBytes: file.size,
      });
      setConfig((prev) => ({ ...prev, rotationDeg: 0 }));
      setStep(4);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(nextUrl);
      setErrorBanner('Could not decode that image file. Please try a JPG or PNG.');
    };
    probe.src = nextUrl;
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
    e.target.value = '';
  };

  const handleLoadSample = useCallback((variant: 'bauhaus' | 'botanical') => {
    setErrorBanner(null);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const sample = createSamplePoster(variant);
    setImage(sample);
    setConfig((prev) => ({
      ...prev,
      rotationDeg: 0,
    }));
    setStep(4);
  }, []);

  const handleClearImage = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setImage(null);
    setSelectedTile(null);
    setPrintPages([]);
  }, []);

  const handleRotateImage = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      rotationDeg: (((prev.rotationDeg + 90) % 360) as RotationDeg),
    }));
  }, []);

  const handleStartOver = useCallback(() => {
    handleClearImage();
    setConfig(DEFAULT_CONFIG);
    setErrorBanner(null);
    setStep(1);
  }, [handleClearImage]);

  const triggerUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const goToStep = useCallback((next: WizardStep) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBack = () => {
    if (step > 1) {
      goToStep((step - 1) as WizardStep);
    }
  };

  const handleNext = () => {
    if (step < 5) {
      goToStep((step + 1) as WizardStep);
    }
  };

  const waitForPrintImagesAndPrint = async (urls: string[]) => {
    setPrintPages(urls);
    await Promise.all(
      urls.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
          })
      )
    );
    await new Promise((r) => setTimeout(r, 80));
    window.print();
  };

  const handlePrintAll = async () => {
    if (!image) return;
    setErrorBanner(null);
    setIsPreparingPrint(true);
    try {
      const pxPerMm = metrics.totalPages > 12 ? 5 : 6.5;
      const urls = await renderAllTilesAsDataUrls(image.src, metrics, config, pxPerMm);
      await waitForPrintImagesAndPrint(urls);
    } catch {
      setErrorBanner('Unable to prepare print sheets. Try reducing grid size or exporting PDF.');
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const handlePrintSingleTile = async (tile: TileGeometry) => {
    if (!image) return;
    setErrorBanner(null);
    setIsPreparingPrint(true);
    try {
      const imgEl = await loadImageElement(image.src);
      const canvas = renderTileToCanvas(imgEl, tile, metrics, config, 7);
      await waitForPrintImagesAndPrint([canvas.toDataURL('image/jpeg', 0.94)]);
    } catch {
      setErrorBanner('Unable to prepare that page for printing.');
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!image) return;
    setErrorBanner(null);
    setPdfProgress({ current: 0, total: metrics.totalPages });
    try {
      await exportTiledPdf(image.src, image.name, metrics, config, (current, total) => {
        setPdfProgress({ current, total });
      });
    } catch {
      setErrorBanner('Could not generate PDF on this device. Try fewer pages or direct Print.');
    } finally {
      setPdfProgress(null);
    }
  };

  const nextStepTitle = step < 5 ? WIZARD_STEPS[step].shortLabel : '';

  return (
    <>
      {/* Dynamic @page rule matching selected paper size and orientation */}
      <style>{`
        @media print {
          @page {
            size: ${metrics.sheetW}mm ${metrics.sheetH}mm;
            margin: 0;
          }
        }
      `}</style>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload image file"
      />

      <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900 no-print pb-24 lg:pb-12">
        {/* Top Bar (<= 56px sticky on mobile, clean 3-zone contract) */}
        <header className="sticky top-0 z-30 h-13 sm:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <span className="w-7 h-7 rounded-lg bg-blue-700 text-white inline-flex items-center justify-center shrink-0">
                <LayoutGrid className="w-4 h-4" />
              </span>
              <span>TilePress</span>
            </button>

            {/* Concise live config summary in middle zone */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap truncate">
              <span>{config.pageSize}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{config.orientation}</span>
              <span aria-hidden="true">·</span>
              <span>
                {config.cols} × {config.rows} (
                {config.tilingMode === 'repeat'
                  ? `${metrics.totalTiles} ${metrics.totalTiles === 1 ? 'tile' : 'tiles'}`
                  : `${metrics.totalPages} ${metrics.totalPages === 1 ? 'sheet' : 'sheets'}`}
                )
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(step > 1 || image) && (
                <button
                  type="button"
                  onClick={handleStartOver}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Step-by-Step Stage */}
        <main
          className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 ${
            step === 5 ? 'max-w-6xl' : 'max-w-3xl'
          }`}
        >
          <StepIndicator currentStep={step} hasImage={Boolean(image)} onSelectStep={goToStep} />

          {errorBanner && (
            <div
              role="alert"
              className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-3"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {step === 1 && (
            <StepPageSize config={config} onChangeConfig={handleUpdateConfig} />
          )}

          {step === 2 && (
            <StepOrientation config={config} onChangeConfig={handleUpdateConfig} />
          )}

          {step === 3 && (
            <StepImageUpload
              config={config}
              metrics={metrics}
              image={image}
              onUploadClick={triggerUpload}
              onFileDrop={handleFileSelected}
              onLoadSample={handleLoadSample}
              onRotateImage={handleRotateImage}
              onClearImage={handleClearImage}
            />
          )}

          {step === 4 && (
            <StepGridLayout
              config={config}
              metrics={metrics}
              image={image}
              onChangeConfig={handleUpdateConfig}
              onUploadClick={triggerUpload}
              onRotateImage={handleRotateImage}
            />
          )}

          {step === 5 && (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
              <div className="space-y-4 min-w-0">
                <TileGridPreview
                  config={config}
                  metrics={metrics}
                  image={image}
                  onUploadClick={triggerUpload}
                  onFileDrop={handleFileSelected}
                  onLoadSample={handleLoadSample}
                  onRotateImage={handleRotateImage}
                  onSelectTile={(tile) => setSelectedTile(tile)}
                />
              </div>

              <StepFitAndPrintControls
                config={config}
                metrics={metrics}
                hasImage={Boolean(image)}
                isPreparingPrint={isPreparingPrint}
                pdfProgress={pdfProgress}
                onChangeConfig={handleUpdateConfig}
                onPrintAll={handlePrintAll}
                onDownloadPdf={handleDownloadPdf}
              />
            </div>
          )}

          {/* Desktop Inline Step Navigation Footer */}
          <div className="hidden lg:flex items-center justify-between gap-4 mt-6 pt-4 border-t border-slate-200/80">
            <div>
              {step > 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="min-h-[46px] px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 inline-flex items-center gap-2 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}
            </div>

            <div>
              {step < 5 && (
                <button
                  type="button"
                  onClick={step === 3 && !image ? triggerUpload : handleNext}
                  className="min-h-[46px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs active:scale-[0.99] transition-all"
                >
                  {step === 3 && !image ? (
                    <>
                      <ImagePlus className="w-4 h-4" />
                      <span>Upload Image</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {step === 4 ? 'Preview & Print' : `Next: ${nextStepTitle}`}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </main>

        {/* Mobile Sticky Bottom Navigation / Print Bar (<= 15% sticky height cap) */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 pt-2.5 pb-safe">
          {step < 5 ? (
            <div className="flex items-center justify-between gap-3 max-w-xl mx-auto">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98] transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div className="text-xs font-mono tabular-nums text-slate-500 pl-1">
                  Step {step} of 5
                </div>
              )}

              <button
                type="button"
                onClick={step === 3 && !image ? triggerUpload : handleNext}
                className="flex-1 sm:flex-initial min-h-[46px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {step === 3 && !image ? (
                  <>
                    <ImagePlus className="w-4 h-4" />
                    <span>Upload Image</span>
                  </>
                ) : (
                  <>
                    <span>{step === 4 ? 'Preview & Print' : `Next: ${nextStepTitle}`}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 max-w-xl mx-auto">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Back to upload"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 truncate font-mono tabular-nums">
                  {config.tilingMode === 'repeat'
                    ? `${config.pageSize} · ${metrics.totalTiles} tiles`
                    : `${metrics.totalPages} × ${config.pageSize}`}
                </div>
                <div className="text-[11px] text-slate-500 truncate font-mono tabular-nums">
                  {config.tilingMode === 'repeat'
                    ? `Tile: ${formatDimensions(metrics.cellW, metrics.cellH, config.unit)}`
                    : formatDimensions(metrics.totalPosterW, metrics.totalPosterH, config.unit)}
                </div>
              </div>

              {image ? (
                <>
                  <button
                    type="button"
                    disabled={Boolean(pdfProgress)}
                    onClick={handleDownloadPdf}
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>
                      {pdfProgress ? `${pdfProgress.current}/${pdfProgress.total}` : 'PDF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isPreparingPrint}
                    onClick={handlePrintAll}
                    className="min-h-[44px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{isPreparingPrint ? 'Preparing...' : 'Print'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={triggerUpload}
                  className="min-h-[44px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Upload Image</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Single Tile Inspector Modal */}
      <TileInspectorModal
        tile={selectedTile}
        image={image}
        metrics={metrics}
        config={config}
        onClose={() => setSelectedTile(null)}
        onPrintSingleTile={handlePrintSingleTile}
      />

      {/* Print-Only Paginated Sheets */}
      <div className="print-only" aria-hidden="true">
        {printPages.map((src, idx) => (
          <div
            key={idx}
            className="print-page"
            style={{
              width: `${metrics.sheetW}mm`,
              height: `${metrics.sheetH}mm`,
            }}
          >
            <img
              src={src}
              alt={`Print tile ${idx + 1}`}
              referrerPolicy="no-referrer"
              style={{
                width: `${metrics.sheetW}mm`,
                height: `${metrics.sheetH}mm`,
                display: 'block',
              }}
            />
          </div>
        ))}
      </div>
    </>
  );
}
