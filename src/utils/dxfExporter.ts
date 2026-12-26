/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CADLayer,
  CADLine,
  CADPoint,
  CADPolygon,
  CADPolyline,
  CADText,
  DxfBlockDef,
  DxfDrawingMeta,
  DxfLineTypeDef,
  DxfStyleDef,
  Point2D
} from '../types/cad';

export interface DxfExportOptions {
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  layers: CADLayer[];
  dxfMeta?: DxfDrawingMeta;
  defaultPointTextHeight?: number;
}

// AutoCAD Color Index (ACI 1..255) RGB table for faithful ACI matching
const ACI_BASE_RGB: Record<number, [number, number, number]> = {
  1: [255, 0, 0],
  2: [255, 255, 0],
  3: [0, 255, 0],
  4: [0, 255, 255],
  5: [0, 0, 255],
  6: [255, 0, 255],
  7: [255, 255, 255],
  8: [128, 128, 128],
  9: [192, 192, 192],
  10: [255, 0, 0],
  11: [255, 127, 127],
  12: [204, 0, 0],
  14: [153, 0, 0],
  20: [255, 63, 0],
  21: [255, 159, 127],
  22: [204, 51, 0],
  30: [255, 127, 0],
  31: [255, 191, 127],
  32: [249, 115, 22],
  34: [153, 76, 0],
  40: [255, 191, 0],
  41: [255, 223, 127],
  42: [251, 191, 36],
  50: [255, 255, 0],
  51: [255, 255, 127],
  52: [204, 204, 0],
  60: [191, 255, 0],
  62: [153, 204, 0],
  70: [127, 255, 0],
  72: [102, 204, 0],
  80: [63, 255, 0],
  82: [51, 204, 0],
  90: [0, 255, 0],
  91: [127, 255, 127],
  92: [52, 211, 153],
  94: [0, 153, 0],
  100: [0, 255, 63],
  102: [0, 204, 51],
  110: [0, 255, 127],
  112: [0, 204, 102],
  120: [0, 255, 191],
  122: [0, 204, 153],
  130: [0, 255, 255],
  131: [127, 255, 255],
  132: [45, 212, 191],
  134: [0, 153, 153],
  140: [0, 191, 255],
  141: [56, 189, 248],
  142: [0, 153, 204],
  150: [0, 127, 255],
  151: [96, 165, 250],
  152: [0, 102, 204],
  160: [0, 63, 255],
  162: [0, 51, 204],
  170: [0, 0, 255],
  171: [127, 127, 255],
  172: [0, 0, 204],
  174: [0, 0, 153],
  180: [63, 0, 255],
  181: [159, 127, 255],
  190: [127, 0, 255],
  191: [191, 127, 255],
  200: [168, 85, 247],
  202: [153, 0, 204],
  210: [255, 0, 255],
  211: [255, 127, 255],
  212: [204, 0, 204],
  220: [255, 0, 191],
  221: [244, 114, 182],
  230: [255, 0, 127],
  231: [255, 127, 191],
  240: [255, 0, 63],
  241: [244, 63, 94],
  242: [204, 0, 51],
  250: [51, 51, 51],
  251: [91, 91, 91],
  252: [132, 132, 132],
  253: [173, 173, 173],
  254: [214, 214, 214],
  255: [255, 255, 255]
};

function parseHexToRgb(colorStr: unknown): [number, number, number] | null {
  if (typeof colorStr !== 'string') return null;
  const trimmed = colorStr.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return [
      parseInt(trimmed.slice(1, 3), 16),
      parseInt(trimmed.slice(3, 5), 16),
      parseInt(trimmed.slice(5, 7), 16)
    ];
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1], g = trimmed[2], b = trimmed[3];
    return [
      parseInt(r + r, 16),
      parseInt(g + g, 16),
      parseInt(b + b, 16)
    ];
  }
  const hslMatch = trimmed.match(/^hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)$/i);
  if (hslMatch) {
    const h = ((Number(hslMatch[1]) % 360) + 360) % 360 / 360;
    const s = Math.max(0, Math.min(1, Number(hslMatch[2]) / 100));
    const l = Math.max(0, Math.min(1, Number(hslMatch[3]) / 100));
    if (s === 0) {
      const v = Math.round(l * 255);
      return [v, v, v];
    }
    const hue2rgb = (p: number, q: number, t: number) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [
      Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      Math.round(hue2rgb(p, q, h) * 255),
      Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
    ];
  }
  return null;
}

function findClosestAci(rgb: [number, number, number]): number {
  const [r, g, b] = rgb;
  // Pure white or near-black default -> AutoCAD ACI 7 (auto white/black on theme)
  if ((r >= 245 && g >= 245 && b >= 245) || (r <= 15 && g <= 15 && b <= 15)) {
    return 7;
  }

  let bestAci = 7;
  let bestDist = Infinity;
  for (const [aciStr, [ar, ag, ab]] of Object.entries(ACI_BASE_RGB)) {
    const dist = (r - ar) * (r - ar) + (g - ag) * (g - ag) + (b - ab) * (b - ab);
    if (dist < bestDist) {
      bestDist = dist;
      bestAci = Number(aciStr);
    }
  }
  return bestAci;
}

function resolveDxfAci(colorStr: unknown, explicitAci?: unknown): number {
  const aciCandidate = Number(explicitAci);
  const hasValidAci = Number.isInteger(aciCandidate) && aciCandidate >= 1 && aciCandidate <= 255;
  if (hasValidAci) return aciCandidate;

  const rgb = parseHexToRgb(colorStr);
  if (!rgb) return 7;
  return findClosestAci(rgb);
}

function sanitizeDxfSymbolName(rawName: string, fallback = '0'): string {
  const cleaned = rawName
    .replace(/[<>/\\":;?*|=`,]/g, '_')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function sanitizeDxfText(raw: string): string {
  return raw.replace(/\r?\n/g, ' ').trim();
}

function fmtNum(val: number): string {
  if (!Number.isFinite(val)) return '0.0';
  const rounded = Math.abs(val) < 1e-12 ? 0 : val;
  return String(Number(rounded.toFixed(6)));
}

function normalizeDeg(deg: unknown): number {
  const n = Number(deg);
  if (!Number.isFinite(n)) return 0;
  const mod = ((n % 360) + 360) % 360;
  return Number(mod.toFixed(4));
}

function tryDetectUneditedCircle(
  pts: Point2D[],
  attrs?: Record<string, string | number>
): { cx: number; cy: number; r: number } | null {
  if (String(attrs?.DXF_TYPE || '').toUpperCase() !== 'CIRCLE') return null;
  const r = Number(attrs?.CIR_R);
  if (!Number.isFinite(r) || r <= 0 || pts.length < 16) return null;

  const unique =
    pts.length >= 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-4
      ? pts.slice(0, -1)
      : pts;
  if (unique.length < 16) return null;

  let sumX = 0;
  let sumY = 0;
  for (const p of unique) {
    sumX += p.x;
    sumY += p.y;
  }
  const cx = sumX / unique.length;
  const cy = sumY / unique.length;
  const tol = Math.max(0.01, r * 0.01);
  for (const p of unique) {
    if (Math.abs(Math.hypot(p.x - cx, p.y - cy) - r) > tol) {
      return null;
    }
  }
  return { cx, cy, r };
}

function tryDetectUneditedArc(
  pts: Point2D[],
  isClosed: boolean,
  attrs?: Record<string, string | number>
): { cx: number; cy: number; r: number; startAngle: number; endAngle: number } | null {
  if (isClosed || String(attrs?.DXF_TYPE || '').toUpperCase() !== 'ARC') return null;
  const origCx = Number(attrs?.CIR_CX);
  const origCy = Number(attrs?.CIR_CY);
  const r = Number(attrs?.CIR_R);
  const sAng = Number(attrs?.ARC_SANG);
  const eAng = Number(attrs?.ARC_EANG);
  if (!Number.isFinite(origCx) || !Number.isFinite(origCy) || !Number.isFinite(r) || r <= 0) return null;
  if (!Number.isFinite(sAng) || !Number.isFinite(eAng) || pts.length < 8) return null;

  const sRad = (sAng * Math.PI) / 180;
  const eRad = (eAng * Math.PI) / 180;
  const expectedStart = { x: origCx + Math.cos(sRad) * r, y: origCy + Math.sin(sRad) * r };
  const expectedEnd = { x: origCx + Math.cos(eRad) * r, y: origCy + Math.sin(eRad) * r };

  const dx = pts[0].x - expectedStart.x;
  const dy = pts[0].y - expectedStart.y;
  const endShiftErr = Math.hypot(
    pts[pts.length - 1].x - (expectedEnd.x + dx),
    pts[pts.length - 1].y - (expectedEnd.y + dy)
  );
  if (endShiftErr > Math.max(0.02, r * 0.01)) return null;

  const cx = origCx + dx;
  const cy = origCy + dy;
  const tol = Math.max(0.02, r * 0.01);
  for (const p of pts) {
    if (Math.abs(Math.hypot(p.x - cx, p.y - cy) - r) > tol) return null;
  }
  return { cx, cy, r, startAngle: normalizeDeg(sAng), endAngle: normalizeDeg(eAng) };
}

/**
 * Generates an AutoCAD R12 (AC1009, ANSI_949 / EUC-KR) strictly 2D (Z = 0.0) ASCII DXF
 * compatible with AutoCAD Map 2000 through AutoCAD 2021+ and DWG FastView.
 * Preserves original DXF STYLEs (fonts/widths), LTYPEs, BLOCKs/INSERTs, TEXT alignments/heights/rotations,
 * ACI colors, polyline widths/bulges, and native CIRCLE/ARC entities on round-trip.
 */
export function exportToDxf(options: DxfExportOptions): string {
  const {
    points = [],
    lines = [],
    polylines = [],
    polygons = [],
    texts = [],
    layers = [],
    dxfMeta,
    defaultPointTextHeight = 1
  } = options;

  const linesOut: string[] = [];
  const push = (code: number, value: string | number) => {
    linesOut.push(String(code), String(value));
  };

  // 1. Build LTYPE Table (always includes CONTINUOUS first)
  const ltypeMap = new Map<string, DxfLineTypeDef>();
  const ltypeUpperToExact = new Map<string, string>();

  const registerLtype = (lt: DxfLineTypeDef) => {
    const clean = sanitizeDxfSymbolName(lt.name, 'CONTINUOUS');
    const upper = clean.toUpperCase();
    if (upper === 'BYLAYER' || upper === 'BYBLOCK') return;
    if (!ltypeUpperToExact.has(upper)) {
      ltypeUpperToExact.set(upper, clean);
      ltypeMap.set(clean, { ...lt, name: clean });
    }
  };

  registerLtype({ name: 'CONTINUOUS', description: 'Solid line', patternLength: 0, pattern: [] });
  (dxfMeta?.lineTypes || []).forEach(registerLtype);

  const ensureEntityLtype = (rawName?: unknown): string | undefined => {
    if (typeof rawName !== 'string') return undefined;
    const trimmed = rawName.trim();
    if (!trimmed) return undefined;
    const upper = trimmed.toUpperCase();
    if (upper === 'BYLAYER' || upper === 'BYBLOCK') return undefined;
    const existing = ltypeUpperToExact.get(upper);
    if (existing) return existing;
    const clean = sanitizeDxfSymbolName(trimmed, 'CONTINUOUS');
    registerLtype({
      name: clean,
      description: clean,
      patternLength: upper === 'CONTINUOUS' ? 0 : 1.0,
      pattern: upper === 'CONTINUOUS' ? [] : [0.6, -0.4]
    });
    return ltypeUpperToExact.get(clean.toUpperCase()) || 'CONTINUOUS';
  };

  const resolveLayerLtype = (rawName?: string): string => {
    return ensureEntityLtype(rawName) || 'CONTINUOUS';
  };

  // 2. Build STYLE Table (always includes STANDARD first)
  const styleMap = new Map<string, DxfStyleDef>();
  const styleUpperToExact = new Map<string, string>();

  const registerStyle = (st: DxfStyleDef) => {
    const clean = sanitizeDxfSymbolName(st.name, 'STANDARD');
    const upper = clean.toUpperCase();
    if (!styleUpperToExact.has(upper)) {
      styleUpperToExact.set(upper, clean);
      styleMap.set(clean, { ...st, name: clean });
    }
  };

  const importedStandard = (dxfMeta?.styles || []).find(s => s?.name?.trim().toUpperCase() === 'STANDARD');
  registerStyle(
    importedStandard || {
      name: 'STANDARD',
      flags: 0,
      fixedHeight: 0,
      widthFactor: 1,
      obliqueAngle: 0,
      textGenFlags: 0,
      lastHeight: 1,
      fontFile: 'txt',
      bigFontFile: ''
    }
  );
  (dxfMeta?.styles || []).forEach(registerStyle);

  const ensureStyleName = (rawStyle?: unknown): string => {
    if (typeof rawStyle !== 'string' || !rawStyle.trim()) return styleUpperToExact.get('STANDARD') || 'STANDARD';
    const clean = sanitizeDxfSymbolName(rawStyle, 'STANDARD');
    const existing = styleUpperToExact.get(clean.toUpperCase());
    if (existing) return existing;
    registerStyle({
      name: clean,
      flags: 0,
      fixedHeight: 0,
      widthFactor: 1,
      obliqueAngle: 0,
      textGenFlags: 0,
      lastHeight: 1,
      fontFile: 'txt',
      bigFontFile: ''
    });
    return styleUpperToExact.get(clean.toUpperCase()) || 'STANDARD';
  };

  // 3. Build Layer Table mapping from internal layerId -> DXF Layer Name
  const layerById = new Map(layers.map(l => [l.id, l]));
  const layerIdToDxfName = new Map<string, string>();
  const dxfLayerMap = new Map<string, {
    name: string;
    aci: number;
    visible: boolean;
    locked: boolean;
    lineType: string;
  }>();
  const usedLowerNames = new Set<string>();

  usedLowerNames.add('0');
  dxfLayerMap.set('0', {
    name: '0',
    aci: 7,
    visible: true,
    locked: false,
    lineType: 'CONTINUOUS'
  });

  layers.forEach(lay => {
    if (!lay) return;
    if (lay.defaultTextStyle) ensureStyleName(lay.defaultTextStyle);
    const layerLt = resolveLayerLtype(lay.dxfLineType);
    const baseClean = sanitizeDxfSymbolName(lay.name || lay.id.replace(/^layer-/, '') || '0', '0');
    if (baseClean === '0') {
      layerIdToDxfName.set(lay.id, '0');
      dxfLayerMap.set('0', {
        name: '0',
        aci: resolveDxfAci(lay.color, lay.dxfAci),
        visible: lay.visible !== false,
        locked: !!lay.locked,
        lineType: layerLt
      });
      return;
    }

    let finalName = baseClean;
    let suffix = 1;
    while (usedLowerNames.has(finalName.toLowerCase())) {
      finalName = `${baseClean}_${suffix}`;
      suffix++;
    }
    usedLowerNames.add(finalName.toLowerCase());
    layerIdToDxfName.set(lay.id, finalName);
    dxfLayerMap.set(finalName, {
      name: finalName,
      aci: resolveDxfAci(lay.color, lay.dxfAci),
      visible: lay.visible !== false,
      locked: !!lay.locked,
      lineType: layerLt
    });
  });

  const resolveLayerName = (layerIdOrName: string): string => {
    const mapped = layerIdToDxfName.get(layerIdOrName);
    if (mapped) return mapped;
    const rawFallback = sanitizeDxfSymbolName(layerIdOrName ? layerIdOrName.replace(/^layer-/, '') : '0', '0');
    if (!dxfLayerMap.has(rawFallback)) {
      const existingLower = Array.from(dxfLayerMap.keys()).find(k => k.toLowerCase() === rawFallback.toLowerCase());
      if (existingLower) {
        layerIdToDxfName.set(layerIdOrName, existingLower);
        return existingLower;
      }
      usedLowerNames.add(rawFallback.toLowerCase());
      dxfLayerMap.set(rawFallback, {
        name: rawFallback,
        aci: 7,
        visible: true,
        locked: false,
        lineType: 'CONTINUOUS'
      });
    }
    layerIdToDxfName.set(layerIdOrName, rawFallback);
    return rawFallback;
  };

  // Pre-scan entities & referenced blocks so all LAYERS, LTYPEs, STYLEs are declared in TABLES
  const blockByName = new Map<string, DxfBlockDef>();
  (dxfMeta?.blocks || []).forEach(b => {
    if (b?.name) blockByName.set(b.name, b);
  });
  const referencedBlocks: DxfBlockDef[] = [];
  const referencedBlockSet = new Set<string>();

  points.forEach(p => {
    if (!p) return;
    resolveLayerName(p.layerId);
    if (p.attributes?.TEXTSTYLE) ensureStyleName(p.attributes.TEXTSTYLE);
    if (p.attributes?.origin === 'INSERT' && p.attributes?.blockName) {
      const bName = String(p.attributes.blockName);
      const blk = blockByName.get(bName);
      if (blk && !referencedBlockSet.has(bName)) {
        referencedBlockSet.add(bName);
        referencedBlocks.push(blk);
      }
    }
  });
  lines.forEach(l => {
    if (!l) return;
    resolveLayerName(l.layerId);
    ensureEntityLtype(l.attributes?.LINE_TYPE);
  });
  polylines.forEach(pl => {
    if (!pl) return;
    resolveLayerName(pl.layerId);
    ensureEntityLtype(pl.attributes?.LINE_TYPE);
  });
  polygons.forEach(pg => {
    if (!pg) return;
    resolveLayerName(pg.layerId);
    ensureEntityLtype(pg.attributes?.LINE_TYPE);
  });
  texts.forEach(t => {
    if (!t) return;
    resolveLayerName(t.layerId);
    if (t.attributes?.TEXTSTYLE) ensureStyleName(t.attributes.TEXTSTYLE);
  });
  referencedBlocks.forEach(blk => {
    blk.entities.forEach(be => {
      if (be.layer) resolveLayerName(be.layer);
      if (be.lineType) ensureEntityLtype(be.lineType);
      if (be.styleName) ensureStyleName(be.styleName);
    });
  });

  // 4. Compute 2D Extents (strictly Z = 0.0)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const expandBounds = (p: Point2D) => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  };

  points.forEach(p => p && expandBounds(p));
  lines.forEach(l => {
    if (!l) return;
    expandBounds(l.start);
    expandBounds(l.end);
  });
  polylines.forEach(pl => pl?.points?.forEach(pt => expandBounds(pt)));
  polygons.forEach(pg => pg?.points?.forEach(pt => expandBounds(pt)));
  texts.forEach(t => t && expandBounds({ x: t.x, y: t.y }));

  if (minX === Infinity) {
    minX = 0; minY = 0; maxX = 100; maxY = 100;
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const viewHeight = Math.max(10, spanY * 1.2, spanX * 1.6);

  const emitColor = (overrideColorStr?: unknown, explicitAci?: unknown) => {
    const aciNum = Number(explicitAci);
    if (aciNum === 0 || aciNum === 256) return;
    const hasCustomHex = typeof overrideColorStr === 'string' && overrideColorStr.trim() !== '';
    const hasCustomAci = Number.isInteger(aciNum) && aciNum > 0 && aciNum < 256;
    if (hasCustomHex || hasCustomAci) {
      push(62, resolveDxfAci(overrideColorStr, explicitAci));
    }
  };

  const emitLineTypeAndScale = (attrs?: Record<string, string | number>) => {
    const lt = ensureEntityLtype(attrs?.LINE_TYPE);
    if (lt) push(6, lt);
    const ltScale = Number(attrs?.LT_SCALE);
    if (Number.isFinite(ltScale) && ltScale > 0 && Math.abs(ltScale - 1) > 1e-6) {
      push(48, fmtNum(ltScale));
    }
  };

  const emitText = (
    x: number,
    y: number,
    content: string,
    height: number,
    rotationDeg: number,
    layerName: string,
    overrideColorStr?: unknown,
    attrs?: Record<string, string | number>,
    layerObj?: CADLayer
  ) => {
    const rawCleanText =
      attrs?.EJ_ENTITY === 'TEXT' || attrs?.HSP_ENTITY === 'TEXT'
        ? String(content ?? '').replace(/Ø/g, '%%c')
        : content;
    const cleanText = sanitizeDxfText(rawCleanText);
    if (!cleanText || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const safeH = Number.isFinite(height) && height > 0 ? height : 1;
    const safeRot = normalizeDeg(rotationDeg);
    const styleName = ensureStyleName(
      attrs?.TEXTSTYLE || layerObj?.defaultTextStyle || dxfMeta?.defaultTextStyle
    );

    const halign = Number(attrs?.TXT_HALIGN ?? 0);
    const valign = Number(attrs?.TXT_VALIGN ?? 0);
    const hasAlign =
      (Number.isInteger(halign) && halign !== 0) ||
      (Number.isInteger(valign) && valign !== 0);

    const dx = Number(attrs?.TXT_DX ?? 0);
    const dy = Number(attrs?.TXT_DY ?? 0);
    const p1x = hasAlign && Number.isFinite(dx) ? x + dx : x;
    const p1y = hasAlign && Number.isFinite(dy) ? y + dy : y;

    const xScale = Number(attrs?.TXT_XSCALE);
    const oblique = Number(attrs?.TXT_OBLIQUE);
    const genFlags = Number(attrs?.TXT_GEN);

    push(0, 'TEXT');
    push(8, layerName);
    emitColor(overrideColorStr, attrs?.DXF_ACI);
    push(10, fmtNum(p1x));
    push(20, fmtNum(p1y));
    push(30, '0.0');
    push(40, fmtNum(safeH));
    push(1, cleanText);
    if (safeRot !== 0) push(50, fmtNum(safeRot));
    if (Number.isFinite(xScale) && xScale > 0 && Math.abs(xScale - 1) > 1e-4) {
      push(41, fmtNum(xScale));
    }
    if (Number.isFinite(oblique) && Math.abs(oblique) > 1e-4) {
      push(51, fmtNum(oblique));
    }
    push(7, styleName);
    if (Number.isInteger(genFlags) && genFlags !== 0) {
      push(71, genFlags);
    }
    if (hasAlign) {
      if (Number.isInteger(halign) && halign !== 0) push(72, halign);
      if (Number.isInteger(valign) && valign !== 0) push(73, valign);
      push(11, fmtNum(x));
      push(21, fmtNum(y));
      push(31, '0.0');
    }
  };

  const emitPolyline = (
    rawPts: Point2D[],
    isClosed: boolean,
    layerId: string,
    overrideColor?: unknown,
    attrs?: Record<string, string | number>
  ) => {
    if (!Array.isArray(rawPts) || rawPts.length < 2) return;
    const validPts = rawPts.filter(pt => pt && Number.isFinite(pt.x) && Number.isFinite(pt.y));
    if (validPts.length < 2) return;

    const layerName = resolveLayerName(layerId);

    // Emit native CIRCLE / ARC if entity geometry was not edited/broken
    const nativeCircle = tryDetectUneditedCircle(validPts, attrs);
    if (nativeCircle) {
      push(0, 'CIRCLE');
      push(8, layerName);
      emitLineTypeAndScale(attrs);
      emitColor(overrideColor, attrs?.DXF_ACI);
      push(10, fmtNum(nativeCircle.cx));
      push(20, fmtNum(nativeCircle.cy));
      push(30, '0.0');
      push(40, fmtNum(nativeCircle.r));

      if (String(attrs?.CAD_HATCH || '').toUpperCase() === 'SOLID') {
        push(0, 'HATCH');
        push(8, layerName);
        emitColor(overrideColor, attrs?.DXF_ACI);
        push(10, '0.0');
        push(20, '0.0');
        push(30, '0.0');
        push(210, '0.0');
        push(220, '0.0');
        push(230, '1.0');
        push(2, 'SOLID');
        push(70, 1);
        push(71, 0);
        push(91, 1);
        push(92, 1);
        push(93, 1);
        push(72, 2);
        push(10, fmtNum(nativeCircle.cx));
        push(20, fmtNum(nativeCircle.cy));
        push(40, fmtNum(nativeCircle.r));
        push(50, '0.0');
        push(51, '360.0');
        push(73, 1);
        push(97, 0);
        push(75, 0);
        push(76, 1);
        push(98, 1);
        push(10, fmtNum(nativeCircle.cx));
        push(20, fmtNum(nativeCircle.cy));
      }
      return;
    }

    const nativeArc = tryDetectUneditedArc(validPts, isClosed, attrs);
    if (nativeArc) {
      push(0, 'ARC');
      push(8, layerName);
      emitLineTypeAndScale(attrs);
      emitColor(overrideColor, attrs?.DXF_ACI);
      push(10, fmtNum(nativeArc.cx));
      push(20, fmtNum(nativeArc.cy));
      push(30, '0.0');
      push(40, fmtNum(nativeArc.r));
      push(50, fmtNum(nativeArc.startAngle));
      push(51, fmtNum(nativeArc.endAngle));
      return;
    }

    const pts = [...validPts];
    if (isClosed && pts.length >= 3) {
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) pts.pop();
    }
    if (pts.length < 2) return;

    const parsedBulges = typeof attrs?.PL_BULGES === 'string' && attrs.PL_BULGES.trim()
      ? attrs.PL_BULGES.split(',').map(v => Number(v))
      : null;
    const useBulges = parsedBulges !== null && parsedBulges.length === pts.length && parsedBulges.every(Number.isFinite);

    const plWidth = Number(attrs?.PL_WIDTH);
    push(0, 'POLYLINE');
    push(8, layerName);
    emitLineTypeAndScale(attrs);
    emitColor(overrideColor, attrs?.DXF_ACI);
    push(66, 1);
    push(10, '0.0');
    push(20, '0.0');
    push(30, '0.0');
    push(70, isClosed ? 1 : 0);
    if (Number.isFinite(plWidth) && plWidth > 0) {
      push(40, fmtNum(plWidth));
      push(41, fmtNum(plWidth));
    }
    pts.forEach((pt, idx) => {
      push(0, 'VERTEX');
      push(8, layerName);
      push(10, fmtNum(pt.x));
      push(20, fmtNum(pt.y));
      push(30, '0.0');
      if (useBulges && parsedBulges && Math.abs(parsedBulges[idx]) > 1e-6) {
        push(42, fmtNum(parsedBulges[idx]));
      }
    });
    push(0, 'SEQEND');
    push(8, layerName);
  };

  // ================= SECTION 1: HEADER =================
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009');
  push(9, '$DWGCODEPAGE');
  push(3, 'ANSI_949');
  push(9, '$INSBASE');
  push(10, '0.0'); push(20, '0.0'); push(30, '0.0');
  push(9, '$EXTMIN');
  push(10, fmtNum(minX)); push(20, fmtNum(minY)); push(30, '0.0');
  push(9, '$EXTMAX');
  push(10, fmtNum(maxX)); push(20, fmtNum(maxY)); push(30, '0.0');
  push(9, '$LIMMIN');
  push(10, fmtNum(minX)); push(20, fmtNum(minY));
  push(9, '$LIMMAX');
  push(10, fmtNum(maxX)); push(20, fmtNum(maxY));
  push(9, '$VIEWCTR');
  push(10, fmtNum(centerX)); push(20, fmtNum(centerY));
  push(9, '$VIEWSIZE');
  push(40, fmtNum(viewHeight));
  push(9, '$PDMODE');
  push(70, 0);
  push(9, '$PDSIZE');
  push(40, '0.0');
  push(0, 'ENDSEC');

  // ================= SECTION 2: TABLES =================
  const ltypeList = Array.from(ltypeMap.values());
  const layerList = Array.from(dxfLayerMap.values());
  const styleList = Array.from(styleMap.values());

  push(0, 'SECTION');
  push(2, 'TABLES');

  // Active Viewport (R12 VPORT without R2000 handles/subclass markers)
  push(0, 'TABLE');
  push(2, 'VPORT');
  push(70, 1);
  push(0, 'VPORT');
  push(2, '*ACTIVE');
  push(70, 0);
  push(10, '0.0'); push(20, '0.0');
  push(11, '1.0'); push(21, '1.0');
  push(12, fmtNum(centerX)); push(22, fmtNum(centerY));
  push(13, '0.0'); push(23, '0.0');
  push(14, '10.0'); push(24, '10.0');
  push(15, '10.0'); push(25, '10.0');
  push(16, '0.0'); push(26, '0.0'); push(36, '1.0');
  push(17, '0.0'); push(27, '0.0'); push(37, '0.0');
  push(40, fmtNum(viewHeight));
  push(41, '1.6');
  push(42, '50.0');
  push(43, '0.0');
  push(44, '0.0');
  push(50, '0.0');
  push(51, '0.0');
  push(71, 0);
  push(72, 1000);
  push(73, 1);
  push(74, 3);
  push(75, 0);
  push(76, 0);
  push(77, 0);
  push(78, 0);
  push(0, 'ENDTAB');

  // LTYPE Table
  push(0, 'TABLE');
  push(2, 'LTYPE');
  push(70, ltypeList.length);
  ltypeList.forEach(lt => {
    const pattern = Array.isArray(lt.pattern) ? lt.pattern.filter(Number.isFinite) : [];
    const totalLen =
      typeof lt.patternLength === 'number' && Number.isFinite(lt.patternLength)
        ? lt.patternLength
        : pattern.reduce((acc, v) => acc + Math.abs(v), 0);
    push(0, 'LTYPE');
    push(2, lt.name);
    push(70, 0);
    push(3, sanitizeDxfText(lt.description || ''));
    push(72, 65);
    push(73, pattern.length);
    push(40, fmtNum(totalLen));
    pattern.forEach(elem => {
      push(49, fmtNum(elem));
    });
  });
  push(0, 'ENDTAB');

  // LAYER Table
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, layerList.length);
  layerList.forEach(lay => {
    push(0, 'LAYER');
    push(2, lay.name);
    push(70, lay.locked ? 4 : 0);
    push(62, lay.visible ? lay.aci : -lay.aci);
    push(6, lay.lineType);
  });
  push(0, 'ENDTAB');

  // STYLE Table
  push(0, 'TABLE');
  push(2, 'STYLE');
  push(70, styleList.length);
  styleList.forEach(st => {
    const safeFlags = typeof st.flags === 'number' && Number.isFinite(st.flags) ? (st.flags & ~1) : 0;
    const fixedH = typeof st.fixedHeight === 'number' && Number.isFinite(st.fixedHeight) ? st.fixedHeight : 0;
    const widthF = typeof st.widthFactor === 'number' && Number.isFinite(st.widthFactor) && st.widthFactor > 0 ? st.widthFactor : 1;
    const oblique = typeof st.obliqueAngle === 'number' && Number.isFinite(st.obliqueAngle) ? st.obliqueAngle : 0;
    const genFlags = typeof st.textGenFlags === 'number' && Number.isFinite(st.textGenFlags) ? st.textGenFlags : 0;
    const lastH = typeof st.lastHeight === 'number' && Number.isFinite(st.lastHeight) && st.lastHeight > 0 ? st.lastHeight : 1;
    push(0, 'STYLE');
    push(2, st.name);
    push(70, safeFlags);
    push(40, fmtNum(fixedH));
    push(41, fmtNum(widthF));
    push(50, fmtNum(oblique));
    push(71, genFlags);
    push(42, fmtNum(lastH));
    push(3, st.fontFile || 'txt');
    push(4, st.bigFontFile || '');
  });
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  // ================= SECTION 3: BLOCKS =================
  push(0, 'SECTION');
  push(2, 'BLOCKS');
  referencedBlocks.forEach(blk => {
    const bx = blk.basePoint?.x ?? 0;
    const by = blk.basePoint?.y ?? 0;
    push(0, 'BLOCK');
    push(8, '0');
    push(2, blk.name);
    push(70, 0);
    push(10, fmtNum(bx));
    push(20, fmtNum(by));
    push(30, '0.0');
    push(3, blk.name);
    blk.entities.forEach(be => {
      const bLayer = be.layer ? resolveLayerName(be.layer) : '0';
      const bLt = ensureEntityLtype(be.lineType);
      if (be.type === 'LINE' && be.start && be.end) {
        push(0, 'LINE');
        push(8, bLayer);
        if (bLt) push(6, bLt);
        emitColor(be.color, be.colorIndex);
        push(10, fmtNum(be.start.x)); push(20, fmtNum(be.start.y)); push(30, '0.0');
        push(11, fmtNum(be.end.x)); push(21, fmtNum(be.end.y)); push(31, '0.0');
      } else if (be.type === 'POLYLINE' && be.points && be.points.length >= 2) {
        push(0, 'POLYLINE');
        push(8, bLayer);
        if (bLt) push(6, bLt);
        emitColor(be.color, be.colorIndex);
        push(66, 1);
        push(10, '0.0'); push(20, '0.0'); push(30, '0.0');
        push(70, be.isClosed ? 1 : 0);
        if (be.width && be.width > 0) {
          push(40, fmtNum(be.width));
          push(41, fmtNum(be.width));
        }
        be.points.forEach(vp => {
          push(0, 'VERTEX');
          push(8, bLayer);
          push(10, fmtNum(vp.x)); push(20, fmtNum(vp.y)); push(30, '0.0');
        });
        push(0, 'SEQEND');
        push(8, bLayer);
      } else if (be.type === 'CIRCLE' && be.center && be.radius && be.radius > 0) {
        push(0, 'CIRCLE');
        push(8, bLayer);
        if (bLt) push(6, bLt);
        emitColor(be.color, be.colorIndex);
        push(10, fmtNum(be.center.x)); push(20, fmtNum(be.center.y)); push(30, '0.0');
        push(40, fmtNum(be.radius));
      } else if (be.type === 'ARC' && be.center && be.radius && be.radius > 0) {
        push(0, 'ARC');
        push(8, bLayer);
        if (bLt) push(6, bLt);
        emitColor(be.color, be.colorIndex);
        push(10, fmtNum(be.center.x)); push(20, fmtNum(be.center.y)); push(30, '0.0');
        push(40, fmtNum(be.radius));
        push(50, fmtNum(be.startAngle ?? 0));
        push(51, fmtNum(be.endAngle ?? 360));
      } else if (be.type === 'TEXT' && be.center && be.text) {
        emitText(
          be.center.x,
          be.center.y,
          be.text,
          be.height ?? 1,
          be.rotation ?? 0,
          bLayer,
          be.color,
          {
            ...(be.colorIndex !== undefined ? { DXF_ACI: be.colorIndex } : {}),
            ...(be.styleName ? { TEXTSTYLE: be.styleName } : {})
          }
        );
      }
    });
    push(0, 'ENDBLK');
    push(8, '0');
  });
  push(0, 'ENDSEC');

  // ================= SECTION 4: ENTITIES =================
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  lines.forEach(l => {
    if (!l || !l.start || !l.end) return;
    if (!Number.isFinite(l.start.x) || !Number.isFinite(l.start.y) || !Number.isFinite(l.end.x) || !Number.isFinite(l.end.y)) return;
    push(0, 'LINE');
    push(8, resolveLayerName(l.layerId));
    emitLineTypeAndScale(l.attributes);
    emitColor(l.color, l.attributes?.DXF_ACI);
    push(10, fmtNum(l.start.x)); push(20, fmtNum(l.start.y)); push(30, '0.0');
    push(11, fmtNum(l.end.x)); push(21, fmtNum(l.end.y)); push(31, '0.0');
  });

  polylines.forEach(pl => pl && emitPolyline(pl.points, !!pl.isClosed, pl.layerId, pl.color, pl.attributes));
  polygons.forEach(pg => pg && emitPolyline(pg.points, true, pg.layerId, pg.color, pg.attributes));

  points.forEach(pt => {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
    const layerObj = layerById.get(pt.layerId);
    const layerName = resolveLayerName(pt.layerId);
    const attrs = pt.attributes || {};

    // Preserve imported INSERT block entities cleanly when block definition exists
    if (attrs.origin === 'INSERT' && attrs.blockName && blockByName.has(String(attrs.blockName))) {
      const bName = String(attrs.blockName);
      const sx = Number(attrs.BLK_SX);
      const sy = Number(attrs.BLK_SY);
      const rot = normalizeDeg(attrs.ROTATION ?? 0);
      push(0, 'INSERT');
      push(8, layerName);
      emitColor(pt.color, attrs.DXF_ACI);
      push(2, bName);
      push(10, fmtNum(pt.x));
      push(20, fmtNum(pt.y));
      push(30, '0.0');
      if (Number.isFinite(sx) && Math.abs(sx - 1) > 1e-4) push(41, fmtNum(sx));
      if (Number.isFinite(sy) && Math.abs(sy - 1) > 1e-4) push(42, fmtNum(sy));
      if (rot !== 0) push(50, fmtNum(rot));
      return;
    }

    const labelStr = String(attrs.TEXTSTRING ?? attrs.textstring ?? pt.name ?? '').trim();
    if (!labelStr) return;
    const rawH = Number(attrs.TEXTHEIGHT ?? attrs.textheight ?? attrs.HEIGHT ?? attrs.height);
    const textHeight =
      Number.isFinite(rawH) && rawH > 0
        ? rawH
        : (layerObj?.defaultTextHeight && layerObj.defaultTextHeight > 0
            ? layerObj.defaultTextHeight
            : (dxfMeta?.defaultTextHeight && dxfMeta.defaultTextHeight > 0
                ? dxfMeta.defaultTextHeight
                : defaultPointTextHeight));
    const rotationDeg = normalizeDeg(attrs.ROTATION ?? attrs.rotation ?? 0);

    emitText(pt.x, pt.y, labelStr, textHeight, rotationDeg, layerName, pt.color, attrs, layerObj);
  });

  texts.forEach(t => {
    if (!t) return;
    const layerObj = layerById.get(t.layerId);
    emitText(
      t.x,
      t.y,
      t.text,
      t.height,
      t.rotation ?? 0,
      resolveLayerName(t.layerId),
      t.color,
      t.attributes,
      layerObj
    );
  });

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return linesOut.join('\r\n') + '\r\n';
}
