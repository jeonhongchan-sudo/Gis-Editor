/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, DxfDrawingMeta, DxfStyleDef, Point2D } from '../types/cad';
import { getCadStylePreset } from './cadStylePresets';

export interface CadTextLayout {
  height: number;
  rotationDeg: number;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  xScale: number;
  obliqueDeg: number;
  isShxFont: boolean;
  styleName: string;
}

const WIDE_CHAR_REGEX = /[\u1100-\u11FF\u3131-\uD7AF\u4E00-\u9FFF\u3040-\u30FF\uFF00-\uFFEF]/;
const WIDE_SYMBOL_REGEX = /[MWmwØø⌀%&@#+=]/;
const NARROW_PUNCT_REGEX = /[.,:;!|'` ]/;
const SLASH_BRACKET_REGEX = /[/\\()\[\]{}<>~_\-*]/;
const NARROW_ALNUM_REGEX = /[1ilItfrj]/;

const capScaleCache = new Map<string, number>();
let cadMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (!cadMeasureCtx && typeof document !== 'undefined') {
    cadMeasureCtx = document.createElement('canvas').getContext('2d');
  }
  return cadMeasureCtx;
}

/**
 * Resolves the DXF STYLE widthFactor and font classification (`isShxFont`) for CAD text layout.
 */
export function resolveCadStyleMetrics(
  styleName?: unknown,
  dxfMeta?: DxfDrawingMeta
): {
  styleDef?: DxfStyleDef;
  styleName: string;
  widthFactor: number;
  isShxFont: boolean;
} {
  const rawName = typeof styleName === 'string' ? styleName.trim() : '';
  const matchedStyle =
    rawName && dxfMeta?.styles?.length
      ? dxfMeta.styles.find(s => s?.name && s.name.trim().toUpperCase() === rawName.toUpperCase())
      : undefined;

  const preset = getCadStylePreset(rawName || matchedStyle?.name);
  const resolvedStyleName = matchedStyle?.name || preset?.name || rawName || 'STANDARD';

  const wfRaw = matchedStyle?.widthFactor;
  const widthFactor =
    typeof wfRaw === 'number' && Number.isFinite(wfRaw) && wfRaw >= 0.05 && wfRaw <= 20
      ? wfRaw
      : preset?.widthFactor ?? 1;

  const fontFile = String(matchedStyle?.fontFile || preset?.fontFile || '').trim();
  const isTrueType = /\.(ttf|ttc|otf)$/i.test(fontFile);

  return {
    styleDef: matchedStyle,
    styleName: resolvedStyleName,
    widthFactor,
    isShxFont: !isTrueType
  };
}

/**
 * Measures Cap-Height ratio of the active browser font so AutoCAD TEXTHEIGHT (cap height)
 * renders at true 1:1 cap height on HTML5 Canvas (where font-size sets CSS em-square).
 */
export function getCadCapHeightScale(fontCss: string): number {
  const cached = capScaleCache.get(fontCss);
  if (cached !== undefined) return cached;

  const ctx = getMeasureContext();
  if (!ctx) return 1.38;

  ctx.font = `400 100px ${fontCss}`;
  const metrics = ctx.measureText('H');
  const ascent = metrics.actualBoundingBoxAscent;
  const rawScale =
    typeof ascent === 'number' && Number.isFinite(ascent) && ascent > 45 && ascent < 105
      ? 100 / ascent
      : 1.38;
  const clamped = Math.max(1.2, Math.min(1.5, Number(rawScale.toFixed(4))));
  capScaleCache.set(fontCss, clamped);
  return clamped;
}

/**
 * Measures unscaled Canvas width for `text` rendered at `400 ${fontPx}px ${fontCss}`.
 */
export function measureCanvasTextWidthPx(
  text: string,
  fontPx: number,
  fontCss: string
): number {
  if (!text) return 0;
  const ctx = getMeasureContext();
  if (!ctx) return estimateSystemCadTextWidthPx(text, fontPx / 1.38, 1, false);
  ctx.font = `400 ${fontPx}px ${fontCss}`;
  return ctx.measureText(text).width;
}

export function getFallbackCharWidthRatio(ch: string, isShx = true): number {
  const asciiScale = isShx ? 1.0 : 0.84;
  if (WIDE_CHAR_REGEX.test(ch)) return 1.0;
  if (WIDE_SYMBOL_REGEX.test(ch)) return 0.93 * asciiScale;
  if (NARROW_PUNCT_REGEX.test(ch)) return 0.54 * asciiScale;
  if (SLASH_BRACKET_REGEX.test(ch)) return 0.74 * asciiScale;
  if (NARROW_ALNUM_REGEX.test(ch)) return 0.69 * asciiScale;
  if (ch >= 'a' && ch <= 'z') return 0.70 * asciiScale;
  return 0.84 * asciiScale;
}

export function estimateSystemCadTextWidthPx(
  text: string,
  heightPx: number,
  xScale = 1,
  isShx = true
): number {
  if (!text) return 0;
  let w = 0;
  for (const ch of text) {
    w += heightPx * getFallbackCharWidthRatio(ch, isShx);
  }
  return Math.max(heightPx * 0.6, w) * xScale;
}

/**
 * Resolves exact CAD text layout (height, rotation, alignment, width factor, oblique angle,
 * and resolved user fonts if installed on device).
 */
export function resolveCadTextLayout(
  attrs?: Record<string, string | number>,
  layer?: CADLayer,
  dxfMeta?: DxfDrawingMeta,
  fallbackHeight?: number,
  fallbackRotation?: number
): CadTextLayout {
  const a = attrs || {};

  const rawHeight = Number(
    a.TEXTHEIGHT ?? a.textheight ?? a.HEIGHT ?? a.height ?? fallbackHeight
  );
  const height =
    Number.isFinite(rawHeight) && rawHeight > 0
      ? rawHeight
      : layer?.defaultTextHeight && Number.isFinite(layer.defaultTextHeight) && layer.defaultTextHeight > 0
        ? layer.defaultTextHeight
        : dxfMeta?.defaultTextHeight && Number.isFinite(dxfMeta.defaultTextHeight) && dxfMeta.defaultTextHeight > 0
          ? dxfMeta.defaultTextHeight
          : 1;

  const rawRot = Number(a.ROTATION ?? a.rotation ?? fallbackRotation ?? 0);
  const rotationDeg = Number.isFinite(rawRot) ? rawRot : 0;

  let textAlign: CanvasTextAlign = 'left';
  let textBaseline: CanvasTextBaseline = 'alphabetic';

  const mtextAtt = Number(a.MTEXT_ATT);
  if (Number.isInteger(mtextAtt) && mtextAtt >= 1 && mtextAtt <= 9) {
    const col = (mtextAtt - 1) % 3;
    const row = Math.floor((mtextAtt - 1) / 3);
    textAlign = col === 0 ? 'left' : col === 1 ? 'center' : 'right';
    textBaseline = row === 0 ? 'top' : row === 1 ? 'middle' : 'bottom';
  } else {
    const halign = Number(a.TXT_HALIGN ?? 0);
    const valign = Number(a.TXT_VALIGN ?? 0);

    if (Number.isInteger(halign)) {
      if (halign === 1 || halign === 3 || halign === 5) textAlign = 'center';
      else if (halign === 2) textAlign = 'right';
      else if (halign === 4) {
        textAlign = 'center';
        textBaseline = 'middle';
      }
    }

    if (halign !== 4 && Number.isInteger(valign)) {
      if (valign === 1) textBaseline = 'bottom';
      else if (valign === 2) textBaseline = 'middle';
      else if (valign === 3) textBaseline = 'top';
    }
  }

  const styleInfo = resolveCadStyleMetrics(
    a.TEXTSTYLE || layer?.defaultTextStyle || dxfMeta?.defaultTextStyle,
    dxfMeta
  );

  const rawXScale = Number(a.TXT_XSCALE);
  const xScale =
    Number.isFinite(rawXScale) && rawXScale > 0.05 && rawXScale <= 20
      ? rawXScale
      : styleInfo.widthFactor;

  const rawOblique = Number(a.TXT_OBLIQUE);
  const obliqueDeg =
    Number.isFinite(rawOblique) && Math.abs(rawOblique) <= 60 ? rawOblique : 0;

  return {
    height,
    rotationDeg,
    textAlign,
    textBaseline,
    xScale,
    obliqueDeg,
    isShxFont: styleInfo.isShxFont,
    styleName: styleInfo.styleName
  };
}

/**
 * Estimates AutoCAD text width using system font metrics.
 */
export function estimateCadTextWidthPx(
  text: string,
  heightPx: number,
  xScale = 1,
  isShx = true
): number {
  return estimateSystemCadTextWidthPx(text, heightPx, xScale, isShx);
}

/**
 * Computes horizontal canvas scale for system fonts rendering CAD text styles.
 */
export function computeCadCanvasXScale(
  text: string,
  fontCss: string,
  baseXScale = 1,
  isShx = true
): number {
  if (!text || !isShx) return baseXScale;
  const capScale = getCadCapHeightScale(fontCss);
  const measuredCanvas100 = measureCanvasTextWidthPx(text, 100 * capScale, fontCss);
  if (measuredCanvas100 <= 1) return baseXScale;
  const targetShx100 = estimateSystemCadTextWidthPx(text, 100, 1, true);
  const fit = Math.max(0.84, Math.min(1.32, targetShx100 / measuredCanvas100));
  return Number((baseXScale * fit).toFixed(4));
}

export function getCadTextLocalBounds(
  widthPx: number,
  heightPx: number,
  textAlign: CanvasTextAlign,
  textBaseline: CanvasTextBaseline
): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = 0;
  let maxX = widthPx;
  if (textAlign === 'center') {
    minX = -widthPx / 2;
    maxX = widthPx / 2;
  } else if (textAlign === 'right' || textAlign === 'end') {
    minX = -widthPx;
    maxX = 0;
  }

  let minY = -heightPx;
  let maxY = 0;
  if (textBaseline === 'top' || textBaseline === 'hanging') {
    minY = 0;
    maxY = heightPx;
  } else if (textBaseline === 'middle') {
    minY = -heightPx / 2;
    maxY = heightPx / 2;
  } else if (textBaseline === 'alphabetic') {
    minY = -heightPx * 0.98;
    maxY = heightPx * 0.14;
  }

  return { minX, minY, maxX, maxY };
}

/**
 * Tests whether a world coordinate hits the rotated, aligned bounding box of a CAD text label.
 */
export function hitTestCadTextWorld(
  targetWorld: Point2D,
  anchor: Point2D,
  text: string,
  layout: CadTextLayout,
  zoom: number,
  padPx = 5
): boolean {
  const heightPx = layout.height * zoom;
  if (heightPx < 0.8 || !text.trim()) return false;

  const rawWidthPx = estimateCadTextWidthPx(
    text,
    heightPx,
    layout.xScale,
    layout.isShxFont
  );
  const bounds = getCadTextLocalBounds(rawWidthPx, heightPx, layout.textAlign, layout.textBaseline);

  const dxPx = (targetWorld.x - anchor.x) * zoom;
  const dyPx = -(targetWorld.y - anchor.y) * zoom;
  const rad = (-layout.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lx = dxPx * cos + dyPx * sin;
  const ly = -dxPx * sin + dyPx * cos;

  return (
    lx >= bounds.minX - padPx &&
    lx <= bounds.maxX + padPx &&
    ly >= bounds.minY - padPx &&
    ly <= bounds.maxY + padPx
  );
}

/**
 * Returns the world-space horizontal baseline endpoints of a CAD text entity for marquee selection.
 */
export function getCadTextBaselineSegment(
  anchor: Point2D,
  text: string,
  layout: CadTextLayout,
  zoom: number
): { start: Point2D; end: Point2D } {
  const safeZoom = Math.max(zoom, 1e-6);
  const widthWorld = estimateCadTextWidthPx(
    text,
    layout.height,
    layout.xScale,
    layout.isShxFont
  );
  const minPx = getCadTextLocalBounds(widthWorld * safeZoom, layout.height * safeZoom, layout.textAlign, layout.textBaseline);
  const x0 = minPx.minX / safeZoom;
  const x1 = minPx.maxX / safeZoom;
  const midYLocal = -(minPx.minY + minPx.maxY) / (2 * safeZoom);

  const rad = (layout.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const toWorld = (lx: number, ly: number): Point2D => ({
    x: anchor.x + lx * cos - ly * sin,
    y: anchor.y + lx * sin + ly * cos
  });

  return {
    start: toWorld(x0, midYLocal),
    end: toWorld(x1, midYLocal)
  };
}
