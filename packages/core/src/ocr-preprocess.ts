/* ============================================================================
 * M2 — Pure Local Image Preprocessing & Page Segmentation
 * Works on raw RGBA buffers (browser Canvas ImageData OR Node/Vitest tests).
 * Never mutates the caller's original buffer or degrades original documents.
 * ============================================================================ */

export interface RawRgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface ImageQualityMetrics {
  meanBrightness: number;   // 0..255
  contrastStdDev: number;   // 0..128
  sharpnessScore: number;   // normalized Laplacian variance proxy 0..100
  inkCoverageRatio: number; // fraction of dark foreground pixels 0..1
  skewAngleDeg: number;     // estimated skew in [-6, +6] degrees
  qualityLabel: 'good' | 'fair' | 'poor';
  notes: string[];
}

export interface NormalizedBBox {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export interface SegmentedBand {
  bbox: NormalizedBBox;
  kind: 'text' | 'math' | 'diagram' | 'heading' | 'uncertain';
  inkRatio: number;
  heightPx: number;
  widthPx: number;
}

export interface PreprocessOptions {
  stretchContrast?: boolean;
  denoise?: boolean;
  adaptiveThreshold?: boolean;
  windowSize?: number;
  thresholdOffset?: number;
}

/** Converts RGBA buffer into a single-channel luminance array (0..255). */
export function toGrayscale(img: RawRgbaImage): Uint8Array {
  const n = img.width * img.height;
  const gray = new Uint8Array(n);
  const d = img.data;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    // Rec. 709 luminance preserving handwritten pen contrast
    gray[i] = Math.round(0.2126 * (d[p] ?? 0) + 0.7152 * (d[p + 1] ?? 0) + 0.0722 * (d[p + 2] ?? 0));
  }
  return gray;
}

/** Percentile contrast stretch (clips extreme 1%/99% outliers without clipping ink strokes). */
export function stretchGrayscaleContrast(gray: Uint8Array): Uint8Array {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]!]!++;

  const total = gray.length;
  const lowTarget = Math.floor(total * 0.01);
  const highTarget = Math.floor(total * 0.99);

  let acc = 0;
  let lo = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= lowTarget) {
      lo = v;
      break;
    }
  }
  acc = 0;
  let hi = 255;
  for (let v = 255; v >= 0; v--) {
    acc += hist[v]!;
    if (acc >= total - highTarget) {
      hi = v;
      break;
    }
  }

  const out = new Uint8Array(gray.length);
  const span = Math.max(1, hi - lo);
  if (span < 8) {
    out.set(gray);
    return out;
  }
  for (let i = 0; i < gray.length; i++) {
    const scaled = ((gray[i]! - lo) * 255) / span;
    out[i] = scaled < 0 ? 0 : scaled > 255 ? 255 : Math.round(scaled);
  }
  return out;
}

/** 3x3 median filter for speckle noise reduction while keeping sharp math symbols. */
export function medianDenoise3x3(gray: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(gray.length);
  out.set(gray);
  if (width < 3 || height < 3) return out;
  const win = new Uint8Array(9);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let k = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const row = (y + dy) * width;
        for (let dx = -1; dx <= 1; dx++) {
          win[k++] = gray[row + x + dx]!;
        }
      }
      // Insertion sort 9 items
      for (let i = 1; i < 9; i++) {
        const v = win[i]!;
        let j = i - 1;
        while (j >= 0 && win[j]! > v) {
          win[j + 1] = win[j]!;
          j--;
        }
        win[j + 1] = v;
      }
      out[y * width + x] = win[4]!;
    }
  }
  return out;
}

/**
 * Integral-image adaptive thresholding (Bradley-Roth / local mean offset) in O(W*H).
 * Returns binary Uint8Array: 0 = ink (foreground), 255 = paper (background).
 */
export function adaptiveThreshold(
  gray: Uint8Array,
  width: number,
  height: number,
  windowSize = 21,
  offset = 12
): Uint8Array {
  const integral = new Float64Array((width + 1) * (height + 1));
  const iw = width + 1;

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOff = (y + 1) * iw;
    const prevOff = y * iw;
    const srcOff = y * width;
    for (let x = 0; x < width; x++) {
      rowSum += gray[srcOff + x]!;
      integral[rowOff + x + 1] = integral[prevOff + x + 1]! + rowSum;
    }
  }

  const out = new Uint8Array(gray.length);
  const half = Math.max(2, Math.floor(windowSize / 2));

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * iw + (x1 + 1)]! -
        integral[y0 * iw + (x1 + 1)]! -
        integral[(y1 + 1) * iw + x0]! +
        integral[y0 * iw + x0]!;
      const localMean = sum / area;
      const val = gray[y * width + x]!;
      out[y * width + x] = val < localMean - offset ? 0 : 255;
    }
  }
  return out;
}

/**
 * Estimates page skew angle in [-6, +6] degrees via horizontal ink projection variance.
 * Downsamples large images internally so low-end CPUs finish in milliseconds.
 */
export function estimateSkewAngleDeg(binary: Uint8Array, width: number, height: number): number {
  const step = Math.max(1, Math.floor(Math.max(width, height) / 360));
  const sw = Math.max(1, Math.floor(width / step));
  const sh = Math.max(1, Math.floor(height / step));

  let bestAngle = 0;
  let bestVar = -1;

  for (let angle = -6; angle <= 6; angle += 1) {
    const rad = (angle * Math.PI) / 180;
    const tanA = Math.tan(rad);
    const proj = new Float64Array(sh + 64);
    const midX = sw / 2;

    for (let sy = 0; sy < sh; sy++) {
      const y = sy * step;
      for (let sx = 0; sx < sw; sx++) {
        const x = sx * step;
        if (binary[y * width + x]! < 128) {
          const shifted = Math.round(sy + (sx - midX) * tanA + 32);
          if (shifted >= 0 && shifted < proj.length) proj[shifted]! += 1;
        }
      }
    }

    let mean = 0;
    for (let i = 0; i < proj.length; i++) mean += proj[i]!;
    mean /= proj.length;

    let variance = 0;
    for (let i = 0; i < proj.length; i++) {
      const d = proj[i]! - mean;
      variance += d * d;
    }
    if (variance > bestVar) {
      bestVar = variance;
      bestAngle = angle;
    }
  }

  return bestAngle;
}

/** Measures real image quality metrics for honest confidence adjustments. */
export function assessImageQuality(img: RawRgbaImage): ImageQualityMetrics {
  const gray = toGrayscale(img);
  const n = Math.max(1, gray.length);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += gray[i]!;
  const meanBrightness = sum / n;

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = gray[i]! - meanBrightness;
    varSum += d * d;
  }
  const contrastStdDev = Math.sqrt(varSum / n);

  // Laplacian variance proxy for sharpness
  let lapSum = 0;
  let lapCount = 0;
  const w = img.width;
  const h = img.height;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const idx = y * w + x;
      const lap = Math.abs(
        4 * gray[idx]! - gray[idx - 1]! - gray[idx + 1]! - gray[idx - w]! - gray[idx + w]!
      );
      lapSum += lap;
      lapCount++;
    }
  }
  const meanLap = lapCount > 0 ? lapSum / lapCount : 0;
  const sharpnessScore = Math.max(0, Math.min(100, Math.round(meanLap * 2.5)));

  const bin = adaptiveThreshold(gray, w, h, 21, 12);
  let inkPixels = 0;
  for (let i = 0; i < bin.length; i++) {
    if (bin[i] === 0) inkPixels++;
  }
  const inkCoverageRatio = inkPixels / n;
  const skewAngleDeg = inkPixels > 20 ? estimateSkewAngleDeg(bin, w, h) : 0;

  const notes: string[] = [];
  if (meanBrightness < 85) notes.push('Page is dark — contrast enhancement recommended.');
  if (meanBrightness > 180 && inkCoverageRatio < 0.005 && contrastStdDev < 10) {
    notes.push('Page appears nearly blank.');
  }
  if (contrastStdDev < 22 && inkCoverageRatio >= 0.005) notes.push('Low contrast detected — may reduce OCR accuracy.');
  if (sharpnessScore < 18 && inkCoverageRatio >= 0.005) notes.push('Image looks blurry or low resolution.');
  if (Math.abs(skewAngleDeg) >= 3) notes.push(`Detected ~${skewAngleDeg}° skew angle.`);

  let qualityLabel: ImageQualityMetrics['qualityLabel'] = 'good';
  if (contrastStdDev < 18 || sharpnessScore < 14 || meanBrightness < 70) {
    qualityLabel = 'poor';
  } else if (contrastStdDev < 32 || sharpnessScore < 28 || Math.abs(skewAngleDeg) >= 3) {
    qualityLabel = 'fair';
  }

  return {
    meanBrightness: Number(meanBrightness.toFixed(1)),
    contrastStdDev: Number(contrastStdDev.toFixed(1)),
    sharpnessScore,
    inkCoverageRatio: Number(inkCoverageRatio.toFixed(4)),
    skewAngleDeg,
    qualityLabel,
    notes
  };
}

/** Runs non-destructive local preprocessing pipeline and returns a fresh RGBA buffer. */
export function preprocessImageBuffer(img: RawRgbaImage, opts: PreprocessOptions = {}): {
  rgba: Uint8ClampedArray;
  binary: Uint8Array;
  width: number;
  height: number;
} {
  let gray = toGrayscale(img);
  if (opts.stretchContrast !== false) gray = stretchGrayscaleContrast(gray);
  if (opts.denoise) gray = medianDenoise3x3(gray, img.width, img.height);

  const binary = adaptiveThreshold(
    gray,
    img.width,
    img.height,
    opts.windowSize ?? 21,
    opts.thresholdOffset ?? 12
  );
  const display = opts.adaptiveThreshold ? binary : gray;

  const rgba = new Uint8ClampedArray(img.width * img.height * 4);
  for (let i = 0, p = 0; i < display.length; i++, p += 4) {
    const v = display[i]!;
    rgba[p] = v;
    rgba[p + 1] = v;
    rgba[p + 2] = v;
    rgba[p + 3] = 255;
  }

  return { rgba, binary, width: img.width, height: img.height };
}

/**
 * Segments a binary page into normalized bounding-box bands via horizontal ink projection.
 * Separates short text lines, likely heading lines, and tall diagram/figure blocks.
 */
export function segmentBinaryPage(binary: Uint8Array, width: number, height: number): SegmentedBand[] {
  if (width <= 0 || height <= 0) return [];
  const rowCounts = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    let count = 0;
    const off = y * width;
    for (let x = 0; x < width; x++) {
      if (binary[off + x] === 0) count++;
    }
    rowCounts[y] = count;
  }

  const rowThreshold = Math.max(2, Math.floor(width * 0.008));
  const minGapRows = Math.max(2, Math.floor(height * 0.01));
  const rawBands: Array<{ y0: number; y1: number }> = [];

  let inBand = false;
  let bandStart = 0;
  let gap = 0;

  for (let y = 0; y < height; y++) {
    const active = rowCounts[y]! >= rowThreshold;
    if (active) {
      if (!inBand) {
        inBand = true;
        bandStart = y;
      }
      gap = 0;
    } else if (inBand) {
      gap++;
      if (gap >= minGapRows) {
        rawBands.push({ y0: bandStart, y1: y - gap });
        inBand = false;
        gap = 0;
      }
    }
  }
  if (inBand) rawBands.push({ y0: bandStart, y1: height - 1 });

  const bands: SegmentedBand[] = [];
  for (const b of rawBands) {
    const hPx = b.y1 - b.y0 + 1;
    if (hPx < Math.max(3, Math.floor(height * 0.008))) continue;

    let xMin = width;
    let xMax = 0;
    let ink = 0;
    for (let y = b.y0; y <= b.y1; y++) {
      const off = y * width;
      for (let x = 0; x < width; x++) {
        if (binary[off + x] === 0) {
          ink++;
          if (x < xMin) xMin = x;
          if (x > xMax) xMax = x;
        }
      }
    }
    if (xMax < xMin) continue;
    const wPx = xMax - xMin + 1;
    const inkRatio = ink / Math.max(1, wPx * hPx);
    const relH = hPx / height;

    let kind: SegmentedBand['kind'] = 'text';
    if (relH >= 0.16 && inkRatio < 0.35) kind = 'diagram';
    else if (relH >= 0.05 && relH < 0.16 && wPx / width < 0.72) kind = 'math';
    else if (relH >= 0.025 && relH < 0.055 && wPx / width < 0.65 && b.y0 / height < 0.25) kind = 'heading';

    bands.push({
      bbox: {
        x: Number((xMin / width).toFixed(4)),
        y: Number((b.y0 / height).toFixed(4)),
        w: Number((wPx / width).toFixed(4)),
        h: Number((hPx / height).toFixed(4))
      },
      kind,
      inkRatio: Number(inkRatio.toFixed(4)),
      heightPx: hPx,
      widthPx: wPx
    });
  }

  return bands.slice(0, 80);
}
