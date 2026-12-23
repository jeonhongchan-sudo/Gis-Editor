/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, DxfDrawingMeta, Point2D } from '../types/cad';

export interface CadTextLayout {
  height: number;
  rotationDeg: number;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  xScale: number;
  obliqueDeg: number;
}

const WIDE_CHAR_REGEX = /[\u3131-\uD79D\u4E00-\u9FFF\u3040-\u30FF\uFF00-\uFFEF]/;

/**
 * Resolves exact CAD text layout (height, rotation, alignment, width factor, oblique angle)
 * from entity attributes with layer & drawing metadata fallbacks.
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

  const rawXScale = Number(a.TXT_XSCALE);
  const xScale =
    Number.isFinite(rawXScale) && rawXScale > 0.05 && rawXScale <= 20 ? rawXScale : 1;

  const rawOblique = Number(a.TXT_OBLIQUE);
  const obliqueDeg =
    Number.isFinite(rawOblique) && Math.abs(rawOblique) <= 60 ? rawOblique : 0;

  return {
    height,
    rotationDeg,
    textAlign,
    textBaseline,
    xScale,
    obliqueDeg
  };
}

export function estimateCadTextWidthPx(text: string, heightPx: number, xScale = 1): number {
  let w = 0;
  for (const ch of text || '') {
    w += WIDE_CHAR_REGEX.test(ch) ? heightPx * 0.96 : heightPx * 0.62;
  }
  return Math.max(heightPx * 0.6, w) * xScale;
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
    minY = -heightPx * 0.95;
    maxY = heightPx * 0.18;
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

  const widthPxUnscaled = estimateCadTextWidthPx(text, heightPx, 1);
  const rawWidthPx = widthPxUnscaled * layout.xScale;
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
  const widthWorld = estimateCadTextWidthPx(text, layout.height, layout.xScale);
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
