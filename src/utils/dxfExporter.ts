/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, CADLine, CADPoint, CADPolygon, CADPolyline, CADText, Point2D } from '../types/cad';

export interface DxfExportOptions {
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  layers: CADLayer[];
  includePointLabels?: boolean; // Export survey point names as TEXT alongside POINT (default: true)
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

  const rgb = parseHexToRgb(colorStr);
  if (!rgb) {
    return hasValidAci ? aciCandidate : 7;
  }

  return hasValidAci ? aciCandidate : findClosestAci(rgb);
}

function sanitizeDxfLayerName(rawName: string): string {
  const cleaned = rawName
    .replace(/[<>/\\":;?*|=`,]/g, '_')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  return cleaned || '0';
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

function isPureDxfTextPoint(pt: CADPoint): boolean {
  const attrs = pt.attributes || {};
  const origin = String(attrs.origin || '').toUpperCase();
  const dxfType = String(attrs.DXF_TYPE || '').toUpperCase();
  return origin === 'TEXT' || origin === 'MTEXT' || dxfType === 'TEXT' || dxfType === 'MTEXT';
}

/**
 * Generates an AutoCAD R12 (AC1009, ANSI_949 / EUC-KR) strictly 2D (Z = 0.0) ASCII DXF
 * compatible with AutoCAD Map 2000 through AutoCAD 2021+, preserving layers, ACI colors,
 * rotation angles, text heights, closed polylines, points, and survey labels.
 */
export function exportToDxf(options: DxfExportOptions): string {
  const {
    points = [],
    lines = [],
    polylines = [],
    polygons = [],
    texts = [],
    layers = [],
    includePointLabels = true,
    defaultPointTextHeight = 1
  } = options;

  const linesOut: string[] = [];
  const push = (code: number, value: string | number) => {
    linesOut.push(String(code), String(value));
  };

  // 1. Build sanitized, deduplicated Layer Table mapping from internal layerId -> DXF Layer Name
  const layerIdToDxfName = new Map<string, string>();
  const dxfLayerMap = new Map<string, {
    name: string;
    aci: number;
    visible: boolean;
    locked: boolean;
  }>();
  const usedLowerNames = new Set<string>();

  // Guarantee layer '0' exists first
  usedLowerNames.add('0');
  dxfLayerMap.set('0', {
    name: '0',
    aci: 7,
    visible: true,
    locked: false
  });

  layers.forEach(lay => {
    if (!lay) return;
    const baseClean = sanitizeDxfLayerName(lay.name || lay.id.replace(/^layer-/, '') || '0');
    if (baseClean === '0') {
      layerIdToDxfName.set(lay.id, '0');
      dxfLayerMap.set('0', {
        name: '0',
        aci: resolveDxfAci(lay.color),
        visible: lay.visible !== false,
        locked: !!lay.locked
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
      aci: resolveDxfAci(lay.color),
      visible: lay.visible !== false,
      locked: !!lay.locked
    });
  });

  const resolveLayerName = (layerId: string): string => {
    const mapped = layerIdToDxfName.get(layerId);
    if (mapped) return mapped;
    const rawFallback = sanitizeDxfLayerName(layerId ? layerId.replace(/^layer-/, '') : '0');
    if (!dxfLayerMap.has(rawFallback)) {
      if (!usedLowerNames.has(rawFallback.toLowerCase())) {
        usedLowerNames.add(rawFallback.toLowerCase());
        dxfLayerMap.set(rawFallback, {
          name: rawFallback,
          aci: 7,
          visible: true,
          locked: false
        });
      }
    }
    layerIdToDxfName.set(layerId, rawFallback);
    return rawFallback;
  };

  // Pre-scan all entity layerIds so every entity references a declared LAYER record
  points.forEach(p => p && resolveLayerName(p.layerId));
  lines.forEach(l => l && resolveLayerName(l.layerId));
  polylines.forEach(pl => pl && resolveLayerName(pl.layerId));
  polygons.forEach(pg => pg && resolveLayerName(pg.layerId));
  texts.forEach(t => t && resolveLayerName(t.layerId));

  // 2. Compute 2D Extents (strictly Z = 0.0)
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
  // Ensure drawing fits both wide PC monitors and narrow portrait mobile screens (e.g. DWG FastView)
  const viewHeight = Math.max(10, spanY * 1.2, spanX * 1.6);

  const emitColor = (overrideColorStr?: unknown, explicitAci?: unknown) => {
    const hasCustomHex = typeof overrideColorStr === 'string' && overrideColorStr.trim() !== '';
    const aciNum = Number(explicitAci);
    const hasCustomAci = Number.isInteger(aciNum) && aciNum > 0 && aciNum < 256;
    if (hasCustomHex || hasCustomAci) {
      push(62, resolveDxfAci(overrideColorStr, explicitAci));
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
    explicitAci?: unknown
  ) => {
    const cleanText = sanitizeDxfText(content);
    if (!cleanText || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const safeH = Number.isFinite(height) && height > 0 ? height : 1;
    const safeRot = normalizeDeg(rotationDeg);
    push(0, 'TEXT');
    push(8, layerName);
    emitColor(overrideColorStr, explicitAci);
    push(10, fmtNum(x));
    push(20, fmtNum(y));
    push(30, '0.0');
    push(40, fmtNum(safeH));
    push(1, cleanText);
    if (safeRot !== 0) push(50, fmtNum(safeRot));
    push(7, 'STANDARD');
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
    const pts = [...validPts];
    if (isClosed && pts.length >= 3) {
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) pts.pop();
    }
    if (pts.length < 2) return;
    const layerName = resolveLayerName(layerId);
    const plWidth = Number(attrs?.PL_WIDTH);
    push(0, 'POLYLINE');
    push(8, layerName);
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
    pts.forEach(pt => {
      push(0, 'VERTEX');
      push(8, layerName);
      push(10, fmtNum(pt.x));
      push(20, fmtNum(pt.y));
      push(30, '0.0');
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
  push(70, 34);
  push(9, '$PDSIZE');
  push(40, '0.0');
  push(0, 'ENDSEC');

  // ================= SECTION 2: TABLES =================
  const layerList = Array.from(dxfLayerMap.values());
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

  push(0, 'TABLE');
  push(2, 'LTYPE');
  push(70, 1);
  push(0, 'LTYPE');
  push(2, 'CONTINUOUS');
  push(70, 0);
  push(3, 'Solid line');
  push(72, 65);
  push(73, 0);
  push(40, '0.0');
  push(0, 'ENDTAB');

  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, layerList.length);
  layerList.forEach(lay => {
    push(0, 'LAYER');
    push(2, lay.name);
    push(70, lay.locked ? 4 : 0);
    push(62, lay.visible ? lay.aci : -lay.aci);
    push(6, 'CONTINUOUS');
  });
  push(0, 'ENDTAB');

  push(0, 'TABLE');
  push(2, 'STYLE');
  push(70, 1);
  push(0, 'STYLE');
  push(2, 'STANDARD');
  push(70, 0);
  push(40, '0.0');
  push(41, '1.0');
  push(50, '0.0');
  push(71, 0);
  push(42, '1.0');
  push(3, 'txt');
  push(4, '');
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  // ================= SECTION 3: BLOCKS =================
  push(0, 'SECTION');
  push(2, 'BLOCKS');
  push(0, 'ENDSEC');

  // ================= SECTION 4: ENTITIES =================
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  lines.forEach(l => {
    if (!l || !l.start || !l.end) return;
    if (!Number.isFinite(l.start.x) || !Number.isFinite(l.start.y) || !Number.isFinite(l.end.x) || !Number.isFinite(l.end.y)) return;
    push(0, 'LINE');
    push(8, resolveLayerName(l.layerId));
    emitColor(l.color, l.attributes?.DXF_ACI);
    push(10, fmtNum(l.start.x)); push(20, fmtNum(l.start.y)); push(30, '0.0');
    push(11, fmtNum(l.end.x)); push(21, fmtNum(l.end.y)); push(31, '0.0');
  });

  polylines.forEach(pl => pl && emitPolyline(pl.points, !!pl.isClosed, pl.layerId, pl.color, pl.attributes));
  polygons.forEach(pg => pg && emitPolyline(pg.points, true, pg.layerId, pg.color, pg.attributes));

  points.forEach(pt => {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
    const layerName = resolveLayerName(pt.layerId);
    const attrs = pt.attributes || {};
    const labelStr = String(attrs.TEXTSTRING ?? attrs.textstring ?? pt.name ?? '').trim();
    const rawH = Number(attrs.TEXTHEIGHT ?? attrs.textheight ?? attrs.HEIGHT ?? attrs.height);
    const textHeight = Number.isFinite(rawH) && rawH > 0 ? rawH : defaultPointTextHeight;
    const rotationDeg = normalizeDeg(attrs.ROTATION ?? attrs.rotation ?? 0);

    if (isPureDxfTextPoint(pt)) {
      emitText(pt.x, pt.y, labelStr, textHeight, rotationDeg, layerName, pt.color, attrs.DXF_ACI);
      return;
    }

    push(0, 'POINT');
    push(8, layerName);
    emitColor(pt.color, attrs.DXF_ACI);
    push(10, fmtNum(pt.x)); push(20, fmtNum(pt.y)); push(30, '0.0');

    if (includePointLabels && labelStr) {
      emitText(pt.x + textHeight * 0.4, pt.y, labelStr, textHeight, rotationDeg, layerName, pt.color, attrs.DXF_ACI);
    }
  });

  texts.forEach(t => {
    if (!t) return;
    emitText(t.x, t.y, t.text, t.height, t.rotation ?? 0, resolveLayerName(t.layerId), t.color, t.attributes?.DXF_ACI);
  });

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return linesOut.join('\r\n') + '\r\n';
}
