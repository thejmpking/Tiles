export type PageSizeId = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal' | 'Tabloid';

export interface PageSizeSpec {
  id: PageSizeId;
  name: string;
  widthMm: number;
  heightMm: number;
  region: 'ISO' | 'US';
}

export type Orientation = 'portrait' | 'landscape';

export type FitMode = 'contain' | 'cover' | 'stretch';

export type TilingMode = 'repeat' | 'split';

export type UnitSystem = 'mm' | 'in';

export type RotationDeg = 0 | 90 | 180 | 270;

export interface TilingConfig {
  tilingMode: TilingMode;
  pageSize: PageSizeId;
  orientation: Orientation;
  cols: number;
  rows: number;
  fitMode: FitMode;
  marginMm: number;
  tileGapMm: number;
  overlapMm: number;
  showCutMarks: boolean;
  showTileLabels: boolean;
  rotationDeg: RotationDeg;
  unit: UnitSystem;
}

export interface UploadedImage {
  name: string;
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  fileSizeBytes?: number;
}

export interface TileGeometry {
  index: number;
  row: number;
  col: number;
  /** Poster-space window origin in mm (used in split mode) */
  posterX: number;
  posterY: number;
  /** Printable box width & height in mm */
  printableW: number;
  printableH: number;
  /** Where the full image rect sits in sheet coordinates (mm) */
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  /** Whether any part of the image overlaps this sheet */
  hasImageContent: boolean;
}

export interface RepeatCellGeometry {
  index: number;
  row: number;
  col: number;
  /** Cell box in sheet mm coordinates */
  cellX: number;
  cellY: number;
  cellW: number;
  cellH: number;
  /** Image placement in sheet mm coordinates (clipped to cell box) */
  imgDrawX: number;
  imgDrawY: number;
  imgDrawW: number;
  imgDrawH: number;
}

export interface PosterMetrics {
  sheetW: number;
  sheetH: number;
  printableW: number;
  printableH: number;
  stepX: number;
  stepY: number;
  totalPosterW: number;
  totalPosterH: number;
  effectiveImgW: number;
  effectiveImgH: number;
  imgRectX: number;
  imgRectY: number;
  imgRectW: number;
  imgRectH: number;
  effectiveDpi: number | null;
  totalPages: number;
  totalTiles: number;
  cellW: number;
  cellH: number;
  repeatCells: RepeatCellGeometry[];
  tiles: TileGeometry[];
}
