import React, { useEffect, useRef, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { PosterMetrics, TileGeometry, TilingConfig, UploadedImage } from '../types/tiler';
import { formatDimensions } from '../utils/tilingMath';
import { downloadSingleTilePng, loadImageElement, renderTileToCanvas } from '../utils/tileRenderer';

interface TileInspectorModalProps {
  tile: TileGeometry | null;
  image: UploadedImage | null;
  metrics: PosterMetrics;
  config: TilingConfig;
  onClose: () => void;
  onPrintSingleTile: (tile: TileGeometry) => void;
}

export const TileInspectorModal: React.FC<TileInspectorModalProps> = ({
  tile,
  image,
  metrics,
  config,
  onClose,
  onPrintSingleTile,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!tile || !image) return;
    let active = true;
    loadImageElement(image.src).then((img) => {
      if (!active || !canvasRef.current) return;
      const rendered = renderTileToCanvas(img, tile, metrics, config, 3.2);
      canvasRef.current.width = rendered.width;
      canvasRef.current.height = rendered.height;
      const ctx = canvasRef.current.getContext('2d');
      ctx?.drawImage(rendered, 0, 0);
    });
    return () => {
      active = false;
    };
  }, [tile, image, metrics, config]);

  if (!tile || !image) return null;

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      await downloadSingleTilePng(image.src, image.name, tile, metrics, config);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Page ${tile.index + 1} preview`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Page {tile.index + 1} of {metrics.totalPages}
            </h3>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              Row {tile.row + 1}, Column {tile.col + 1} · {config.pageSize}{' '}
              {config.orientation === 'portrait' ? 'Portrait' : 'Landscape'} (
              {formatDimensions(metrics.sheetW, metrics.sheetH, config.unit)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close page inspector"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preview Body */}
        <div className="p-5 bg-[#F1F3F6] flex-1 overflow-auto flex items-center justify-center">
          <div
            className="bg-white shadow-md border border-slate-200 overflow-hidden"
            style={{
              aspectRatio: `${metrics.sheetW} / ${metrics.sheetH}`,
              width: '100%',
              maxWidth: `min(100%, ${Math.round(360 * (metrics.sheetW / metrics.sheetH))}px)`,
            }}
          >
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>
        </div>

        {/* Actions */}
        <div className="p-4 pb-safe bg-white border-t border-slate-100 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPng}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? 'Saving...' : 'Save PNG'}</span>
          </button>
          <button
            type="button"
            onClick={() => onPrintSingleTile(tile)}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print Page {tile.index + 1}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
