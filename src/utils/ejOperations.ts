/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, CADLine, CADPoint, CADPolyline, CADText, DxfDrawingMeta, Point2D } from '../types/cad';
import { estimateCadTextWidthPx, resolveCadStyleMetrics } from './cadTextLayout';
import { distance2D } from './geometry';

export type EjMaterial = 'ELP' | 'PE' | 'SP' | 'HP' | 'PVC';

export const EJ_MATERIALS: EjMaterial[] = ['ELP', 'PE', 'SP', 'HP', 'PVC'];

export const EJ_QUICK_DIAS: number[] = [30, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350];

export const EJ_LAYER_NAME = 'SC992';
export const EJ_ROWS = 3;
export const EJ_COLS = 10;
const EJ_SETTINGS_KEY = 'ej_settings_v1';

export interface EjCell {
  /** > 0: pipe diameter (mm), < 0: spacer gap (|dia| meters), 0: empty slot */
  dia: number;
  hatch: boolean;
}

export type EjGrid = EjCell[][];

export interface EjSettings {
  sulchi: string;
  mat: EjMaterial;
  simdo: string;
  txtHt: string;
  txtSt?: string;
  grid: EjGrid;
}

export interface EjLayoutResult {
  totW: number;
  totH: number;
  corrStr: string;
  mainPipe: string;
  subPipe: string;
  diaCounts: Array<{ dia: number; count: number; hatchCount: number }>;
  nonEmptyRows: EjCell[][];
}

export interface EjLeaderTextPlan {
  pt1: Point2D;
  pt2: Point2D;
  pt3: Point2D;
  angRad: number;
  angDeg: number;
  textRotRad: number;
  textRotDeg: number;
  txtPt: Point2D;
  subTxtPt: Point2D | null;
  mainDisplay: string;
  subPipe: string;
  tht: number;
  isHorz: boolean;
}

export interface EjSectionCircle {
  center: Point2D;
  radius: number;
  dia: number;
  hatch: boolean;
}

export interface EjSectionPlan {
  corners: [Point2D, Point2D, Point2D, Point2D];
  circles: EjSectionCircle[];
  drawW: number;
  drawH: number;
}

export function makeEmptyEjGrid(): EjGrid {
  return Array.from({ length: EJ_ROWS }, () =>
    Array.from({ length: EJ_COLS }, () => ({ dia: 0, hatch: false }))
  );
}

export function getDefaultEjSettings(): EjSettings {
  return {
    sulchi: String(new Date().getFullYear()),
    mat: 'ELP',
    simdo: '',
    txtHt: '1.0',
    txtSt: 'ghs',
    grid: makeEmptyEjGrid()
  };
}

function normalizeGrid(raw: unknown): EjGrid {
  if (!Array.isArray(raw) || raw.length !== EJ_ROWS) return makeEmptyEjGrid();
  const grid: EjGrid = [];
  for (let r = 0; r < EJ_ROWS; r++) {
    const rawRow = raw[r];
    if (!Array.isArray(rawRow) || rawRow.length !== EJ_COLS) return makeEmptyEjGrid();
    const row: EjCell[] = [];
    for (let c = 0; c < EJ_COLS; c++) {
      const cell = rawRow[c];
      const dia = Number(cell?.dia);
      if (Number.isFinite(dia) && dia > 0) {
        const safeDia = Math.round(dia);
        row.push({ dia: safeDia, hatch: Boolean(cell?.hatch) });
      } else if (Number.isFinite(dia) && dia < 0) {
        const safeGap = -Number(Math.abs(dia).toFixed(4));
        row.push({ dia: safeGap < 0 ? safeGap : 0, hatch: false });
      } else {
        row.push({ dia: 0, hatch: false });
      }
    }
    grid.push(row);
  }
  return grid;
}

export function loadEjSettings(): EjSettings {
  const fallback = getDefaultEjSettings();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(EJ_SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const mat: EjMaterial = EJ_MATERIALS.includes(parsed?.mat) ? parsed.mat : 'ELP';
    return {
      sulchi: typeof parsed?.sulchi === 'string' && parsed.sulchi.trim() ? parsed.sulchi.trim() : fallback.sulchi,
      mat,
      simdo: typeof parsed?.simdo === 'string' ? parsed.simdo : '',
      txtHt: typeof parsed?.txtHt === 'string' && parsed.txtHt.trim() ? parsed.txtHt : '1.0',
      txtSt: typeof parsed?.txtSt === 'string' ? parsed.txtSt.trim() : 'ghs',
      grid: normalizeGrid(parsed?.grid)
    };
  } catch {
    return fallback;
  }
}

export function saveEjSettings(settings: EjSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EJ_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

const CORR_TABLES: Record<EjMaterial, Record<number, number>> = {
  ELP: { 30: 0.04, 50: 0.07, 75: 0.1, 100: 0.13, 125: 0.16, 150: 0.195, 175: 0.23, 200: 0.26 },
  PE: { 30: 0.04, 50: 0.07, 75: 0.1, 100: 0.13, 125: 0.16, 150: 0.195, 175: 0.23, 200: 0.26 },
  SP: {
    30: 0.04,
    50: 0.06,
    75: 0.09,
    100: 0.107,
    125: 0.132,
    150: 0.157,
    175: 0.183,
    200: 0.207,
    250: 0.26,
    300: 0.31
  },
  HP: { 150: 0.202, 200: 0.254, 250: 0.306, 300: 0.36, 350: 0.414 },
  PVC: { 100: 0.11, 175: 0.2, 200: 0.23 }
};

/**
 * Returns outer-diameter correction value (meters) matching EJ_KR `ej:get_corr_val`.
 */
export function getEjCorrVal(mat: EjMaterial, dia: number): number {
  const tbl = CORR_TABLES[mat];
  if (tbl && Object.prototype.hasOwnProperty.call(tbl, dia)) {
    return tbl[dia];
  }
  return dia / 1000.0;
}

export function formatEjLength(lengthValue: number, precision: 0 | 1 = 1): string {
  const safe = Number.isFinite(lengthValue) ? lengthValue : 0;
  return precision === 1 ? safe.toFixed(1) : String(Math.round(safe));
}

export function formatEjDepth(rawDepth: string | number): string {
  if (typeof rawDepth === 'number') {
    return Number.isFinite(rawDepth) ? rawDepth.toFixed(1) : '';
  }
  const trimmed = String(rawDepth ?? '').trim();
  if (!trimmed) return '';
  const stripped = trimmed.toUpperCase().startsWith('D') ? trimmed.slice(1).trim() : trimmed;
  if (!stripped) return '';
  const num = parseFloat(stripped);
  return Number.isFinite(num) ? num.toFixed(1) : '';
}

export function extractEjDepthFromText(rawStr: string): number | null {
  const trimmed = String(rawStr ?? '').trim();
  if (!trimmed) return null;
  const stripped = trimmed.toUpperCase().startsWith('D') ? trimmed.slice(1).trim() : trimmed;
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(stripped)) return null;
  const val = parseFloat(stripped);
  return Number.isFinite(val) ? val : null;
}

export interface EjDepthCalcResult {
  count: number;
  values: number[];
  averageStr: string;
}

export function computeSelectedDepthAverage(
  selectedIds: string[],
  texts: CADText[],
  points: CADPoint[] = []
): EjDepthCalcResult {
  if (selectedIds.length === 0) return { count: 0, values: [], averageStr: '' };
  const idSet = new Set(selectedIds);
  const seenIds = new Set<string>();
  const values: number[] = [];
  for (const txt of texts) {
    if (!idSet.has(txt.id) || seenIds.has(txt.id)) continue;
    seenIds.add(txt.id);
    const val = extractEjDepthFromText(txt.text);
    if (val !== null) {
      values.push(val);
    }
  }
  for (const pt of points) {
    if (!idSet.has(pt.id) || seenIds.has(pt.id)) continue;
    seenIds.add(pt.id);
    const rawLabel = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
    const val = extractEjDepthFromText(rawLabel);
    if (val !== null) {
      values.push(val);
    }
  }
  if (values.length === 0) return { count: 0, values: [], averageStr: '' };
  const sum = values.reduce((acc, v) => acc + v, 0);
  return {
    count: values.length,
    values,
    averageStr: formatEjDepth(sum / values.length)
  };
}

/**
 * Computes correction dimensions (W x H) and diameter summary matching EJ_KR `ej:calc_layout`.
 */
export function calcEjLayout(grid: EjGrid, mat: EjMaterial): EjLayoutResult {
  const gap = 0.1;
  const nonEmptyRows: EjCell[][] = [];
  const wList: number[] = [];
  const hList: number[] = [];
  const countsMap = new Map<number, { count: number; hatchCount: number }>();

  for (let r = 0; r < grid.length; r++) {
    const cleanRow = grid[r].filter(cell => cell.dia > 0);
    if (cleanRow.length === 0) continue;

    nonEmptyRows.push(cleanRow);
    let rowSum = 0;
    let rowMax = 0;
    for (const cell of cleanRow) {
      const cv = getEjCorrVal(mat, cell.dia);
      rowSum += cv;
      if (cv > rowMax) rowMax = cv;

      const cur = countsMap.get(cell.dia) || { count: 0, hatchCount: 0 };
      cur.count += 1;
      if (cell.hatch) cur.hatchCount += 1;
      countsMap.set(cell.dia, cur);
    }
    wList.push(rowSum + gap * (cleanRow.length - 1));
    hList.push(rowMax);
  }

  if (nonEmptyRows.length === 0) {
    return {
      totW: 0,
      totH: 0,
      corrStr: '',
      mainPipe: '',
      subPipe: '',
      diaCounts: [],
      nonEmptyRows: []
    };
  }

  const totW = Math.max(...wList);
  const totH = hList.reduce((acc, v) => acc + v, 0) + gap * (nonEmptyRows.length - 1);
  const diaCounts = Array.from(countsMap.entries())
    .map(([dia, val]) => ({ dia, count: val.count, hatchCount: val.hatchCount }))
    .sort((a, b) => b.dia - a.dia);

  const first = diaCounts[0];
  const mainPipe = `Ø${first.dia}X${first.count}(${first.hatchCount})`;
  const subPipe = diaCounts
    .slice(1)
    .map(item => `Ø${item.dia}X${item.count}(${item.hatchCount})`)
    .join(' ');

  return {
    totW,
    totH,
    corrStr: `${totW.toFixed(2)}X${totH.toFixed(2)}`,
    mainPipe,
    subPipe,
    diaCounts,
    nonEmptyRows
  };
}

export function measureEjTextWidth(
  text: string,
  height: number,
  widthFactor = 1,
  isShx = true
): number {
  const safeH = Math.max(0.05, height);
  if (!text) return 0;
  return estimateCadTextWidthPx(text, safeH, widthFactor, isShx);
}

export function computeEjTargetLength(entity: CADLine | CADPolyline): number {
  if ('start' in entity && 'end' in entity) {
    return distance2D(entity.start, entity.end);
  }
  const pts = entity.points;
  if (!pts || pts.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += distance2D(pts[i - 1], pts[i]);
  }
  if (entity.isClosed && pts.length >= 3) {
    total += distance2D(pts[pts.length - 1], pts[0]);
  }
  return total;
}

/**
 * Snaps an angle from `pt2` toward `dirPt` to the nearest 90° cardinal direction (0, 90, 180, 270°).
 */
export function snapEjCardinalAngleRad(pt2: Point2D, dirPt: Point2D | null): number {
  if (!dirPt) return 0;
  const dx = dirPt.x - pt2.x;
  const dy = dirPt.y - pt2.y;
  if (Math.hypot(dx, dy) < 1e-6) return 0;
  let ang = Math.atan2(dy, dx);
  if (ang < 0) ang += Math.PI * 2;
  const quarter = Math.PI / 2;
  const snapped = (Math.floor(ang / quarter + 0.5) * quarter) % (Math.PI * 2);
  return snapped;
}

export function computeEjLeaderAndText(
  settings: EjSettings,
  layout: EjLayoutResult,
  targetLength: number,
  pt1: Point2D,
  pt2: Point2D,
  dirPt: Point2D | null,
  dxfMeta?: DxfDrawingMeta
): EjLeaderTextPlan {
  const angRad = snapEjCardinalAngleRad(pt2, dirPt);
  const angDeg = Math.round((angRad * 180) / Math.PI) % 360;
  const dx = pt2.x - pt1.x;
  const dy = pt2.y - pt1.y;
  const isHorz = angDeg === 0 || angDeg === 180;

  const simdoFormatted = formatEjDepth(settings.simdo);
  const mainDisplay = `${settings.sulchi}/${settings.mat}/${layout.mainPipe}/${layout.corrStr}/L${formatEjLength(targetLength, 1)}/D${simdoFormatted}`;
  const rawHt = parseFloat(settings.txtHt);
  const tht = Number.isFinite(rawHt) && rawHt > 0 ? rawHt : 1.0;

  const styleInfo = resolveCadStyleMetrics(settings.txtSt || dxfMeta?.defaultTextStyle, dxfMeta);
  const textWidth = measureEjTextWidth(
    mainDisplay,
    tht,
    styleInfo.widthFactor,
    styleInfo.isShxFont
  );

  let xGap = tht * 0.65;
  if (
    isHorz &&
    ((dx >= 0 && dy < 0 && angDeg === 180) || (dx < 0 && dy < 0 && angDeg === 0))
  ) {
    xGap = tht * 1.0 + (tht * 2.0 * Math.abs(dx)) / Math.max(0.1, Math.abs(dy));
    const maxGap = Math.max(textWidth * 1.5, tht * 10.0);
    if (xGap > maxGap) xGap = maxGap;
  }

  const jullen = isHorz ? xGap + textWidth + tht * 0.5 : textWidth + tht * 0.5;
  const pt3: Point2D = {
    x: pt2.x + Math.cos(angRad) * jullen,
    y: pt2.y + Math.sin(angRad) * jullen
  };

  let textRotRad = 0;
  let txtPt: Point2D;
  if (isHorz) {
    textRotRad = 0;
    if (angDeg === 0) {
      txtPt = { x: pt2.x + xGap, y: pt2.y + tht * 0.65 };
    } else {
      txtPt = { x: pt2.x - xGap - textWidth, y: pt2.y + tht * 0.65 };
    }
  } else if (dx >= 0) {
    textRotRad = Math.PI * 1.5;
    txtPt = { x: pt2.x + tht * 0.65, y: Math.max(pt2.y, pt3.y) };
  } else {
    textRotRad = Math.PI * 0.5;
    txtPt = { x: pt2.x - tht * 0.65, y: Math.min(pt2.y, pt3.y) };
  }

  let subTxtPt: Point2D | null = null;
  if (layout.subPipe) {
    const prefix = `${settings.sulchi}/${settings.mat}/`;
    const prefixWidth = measureEjTextWidth(
      prefix,
      tht,
      styleInfo.widthFactor,
      styleInfo.isShxFont
    );
    const along = prefixWidth + tht * 0.25;
    const perp = tht * 1.5;
    subTxtPt = {
      x: txtPt.x + Math.cos(textRotRad) * along + Math.cos(textRotRad + Math.PI / 2) * perp,
      y: txtPt.y + Math.sin(textRotRad) * along + Math.sin(textRotRad + Math.PI / 2) * perp
    };
  }

  return {
    pt1,
    pt2,
    pt3,
    angRad,
    angDeg,
    textRotRad,
    textRotDeg: Math.round((textRotRad * 180) / Math.PI) % 360,
    txtPt,
    subTxtPt,
    mainDisplay,
    subPipe: layout.subPipe,
    tht,
    isHorz
  };
}

function rotAround(pt: Point2D, base: Point2D, rad: number): Point2D {
  if (Math.abs(rad) < 1e-6) return pt;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = pt.x - base.x;
  const dy = pt.y - base.y;
  return {
    x: base.x + dx * c - dy * s,
    y: base.y + dx * s + dy * c
  };
}

/**
 * Computes section bounding rectangle & circle positions matching updated EJ_KR `ej:draw_section`:
 * - Pipes (`dia > 0`) pack tightly (`dia / 100` width)
 * - Gaps (`dia < 0`) advance horizontally by `|dia|` meters
 * - Empty slots (`dia === 0`) before a row's last occupied column advance by `slotSize = maxDia / 100`
 */
export function computeEjSectionPlan(
  basePt: Point2D,
  grid: EjGrid,
  secAngRad: number
): EjSectionPlan | null {
  let maxDia = 0;
  let maxR = -1;

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const dia = grid[r][c].dia;
      if (dia !== 0) {
        if (r > maxR) maxR = r;
        if (dia > maxDia) maxDia = dia;
      }
    }
  }
  if (maxDia <= 0 || maxR < 0) return null;

  const slotSize = maxDia / 100.0;

  const rowHeights: number[] = [];
  const rowLastCols: number[] = [];
  let drawW = 0;
  let drawH = 0;

  for (let r = 0; r <= maxR; r++) {
    let rowMax = 0;
    let rowLastC = -1;
    for (let c = 0; c < grid[r].length; c++) {
      const dia = grid[r][c].dia;
      if (dia !== 0) {
        rowLastC = c;
        if (dia > rowMax) rowMax = dia;
      }
    }
    rowLastCols.push(rowLastC);

    let rowW = 0;
    for (let c = 0; c <= rowLastC; c++) {
      const dia = grid[r][c].dia;
      if (dia > 0) {
        rowW += dia / 100.0;
      } else if (dia < 0) {
        rowW += Math.abs(dia);
      } else {
        rowW += slotSize;
      }
    }
    if (rowW > drawW) drawW = rowW;

    const rowH = rowMax > 0 ? rowMax / 100.0 : slotSize;
    rowHeights.push(rowH);
    drawH += rowH;
  }

  if (drawW <= 0 || drawH <= 0) return null;

  const bx = basePt.x;
  const by = basePt.y;
  const p1 = rotAround({ x: bx, y: by }, basePt, secAngRad);
  const p2 = rotAround({ x: bx + drawW, y: by }, basePt, secAngRad);
  const p3 = rotAround({ x: bx + drawW, y: by + drawH }, basePt, secAngRad);
  const p4 = rotAround({ x: bx, y: by + drawH }, basePt, secAngRad);

  const circles: EjSectionCircle[] = [];
  let curY = by;
  for (let r = 0; r <= maxR; r++) {
    const rowH = rowHeights[r];
    const rowLastC = rowLastCols[r];
    let cx = bx;
    for (let c = 0; c <= rowLastC; c++) {
      const cell = grid[r][c];
      const dia = cell.dia;
      if (dia > 0) {
        const rad = dia / 100.0 / 2.0;
        const center = rotAround({ x: cx + rad, y: curY + rowH / 2.0 }, basePt, secAngRad);
        circles.push({
          center,
          radius: rad,
          dia,
          hatch: cell.hatch
        });
        cx += rad * 2.0;
      } else if (dia < 0) {
        cx += Math.abs(dia);
      } else {
        cx += slotSize;
      }
    }
    curY += rowH;
  }

  return { corners: [p1, p2, p3, p4], circles, drawW, drawH };
}

export function findNearestCorner(pt: Point2D, corners: Point2D[]): Point2D {
  let best = corners[0];
  let bestDist = distance2D(pt, best);
  for (let i = 1; i < corners.length; i++) {
    const d = distance2D(pt, corners[i]);
    if (d < bestDist) {
      bestDist = d;
      best = corners[i];
    }
  }
  return best;
}

function buildCirclePoints(center: Point2D, radius: number, segments = 48): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (Math.PI * 2 * i) / segments;
    pts.push({
      x: center.x + Math.cos(a) * radius,
      y: center.y + Math.sin(a) * radius
    });
  }
  return pts;
}

export interface EjBuiltEntities {
  newLayer: CADLayer | null;
  leaderPolyline: CADPolyline;
  mainText: CADText;
  subText: CADText | null;
  sectionRect: CADPolyline | null;
  sectionCircles: CADPolyline[];
  connectLine: CADLine | null;
  targetAttrs: Record<string, string | number>;
}

export function buildEjEntities(params: {
  layers: CADLayer[];
  settings: EjSettings;
  layout: EjLayoutResult;
  leaderPlan: EjLeaderTextPlan;
  sectionPlan: EjSectionPlan | null;
  targetEntity: CADLine | CADPolyline;
  targetLength: number;
}): EjBuiltEntities {
  const { layers, settings, layout, leaderPlan, sectionPlan, targetEntity, targetLength } = params;
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let scLayer = layers.find(l => l.name.toUpperCase() === EJ_LAYER_NAME);
  let newLayer: CADLayer | null = null;
  if (!scLayer) {
    newLayer = {
      id: `layer-${EJ_LAYER_NAME.toLowerCase()}`,
      name: EJ_LAYER_NAME,
      color: '#38bdf8',
      visible: true,
      locked: false,
      lineWidth: 1.5
    };
    scLayer = newLayer;
  }

  const layerId = scLayer.id;

  const leaderPolyline: CADPolyline = {
    id: `ej-ldr-${stamp}`,
    name: 'EJ 인출선',
    points: [leaderPlan.pt1, leaderPlan.pt2, leaderPlan.pt3],
    isClosed: false,
    layerId,
    attributes: { EJ_ENTITY: 'LEADER' }
  };

  const txtStyleAttr: Record<string, string | number> = settings.txtSt?.trim()
    ? { TEXTSTYLE: settings.txtSt.trim() }
    : {};

  const mainTextId = `ej-txt-${stamp}`;
  const mainText: CADText = {
    id: mainTextId,
    x: leaderPlan.txtPt.x,
    y: leaderPlan.txtPt.y,
    text: leaderPlan.mainDisplay,
    height: leaderPlan.tht,
    rotation: leaderPlan.textRotDeg,
    layerId,
    attributes: { EJ_ENTITY: 'TEXT', TXT_HALIGN: 0, TXT_VALIGN: 0, ...txtStyleAttr }
  };

  const subText: CADText | null =
    leaderPlan.subPipe && leaderPlan.subTxtPt
      ? {
          id: `ej-sub-${stamp}`,
          x: leaderPlan.subTxtPt.x,
          y: leaderPlan.subTxtPt.y,
          text: leaderPlan.subPipe,
          height: leaderPlan.tht,
          rotation: leaderPlan.textRotDeg,
          layerId,
          attributes: { EJ_ENTITY: 'TEXT', TXT_HALIGN: 0, TXT_VALIGN: 0, ...txtStyleAttr }
        }
      : null;

  let sectionRect: CADPolyline | null = null;
  const sectionCircles: CADPolyline[] = [];
  let connectLine: CADLine | null = null;

  if (sectionPlan) {
    sectionRect = {
      id: `ej-box-${stamp}`,
      name: 'EJ 단면 외곽',
      points: sectionPlan.corners,
      isClosed: true,
      layerId,
      attributes: { EJ_ENTITY: 'SECTION_BOX' }
    };

    sectionPlan.circles.forEach((cir, idx) => {
      sectionCircles.push({
        id: `ej-cir-${stamp}-${idx}`,
        name: cir.hatch ? `EJ 공수 Ø${cir.dia}` : `EJ 관로 Ø${cir.dia}`,
        points: buildCirclePoints(cir.center, cir.radius, 48),
        isClosed: true,
        layerId,
        attributes: {
          DXF_TYPE: 'CIRCLE',
          CIR_CX: Number(cir.center.x.toFixed(6)),
          CIR_CY: Number(cir.center.y.toFixed(6)),
          CIR_R: Number(cir.radius.toFixed(6)),
          EJ_ENTITY: 'SECTION_CIRCLE',
          EJ_DIA: cir.dia,
          ...(cir.hatch ? { CAD_HATCH: 'SOLID' } : {})
        }
      });
    });

    const nearPt = findNearestCorner(leaderPlan.pt1, sectionPlan.corners);
    connectLine = {
      id: `ej-con-${stamp}`,
      name: 'EJ 연결선',
      start: leaderPlan.pt1,
      end: nearPt,
      layerId,
      attributes: { EJ_ENTITY: 'SECTION_LINK' }
    };
  }

  const simdoFormatted = formatEjDepth(settings.simdo);
  const pipeAttr = layout.subPipe ? `${layout.mainPipe} ${layout.subPipe}` : layout.mainPipe;
  const targetAttrs: Record<string, string | number> = {
    ...(targetEntity.attributes || {}),
    YEAR: settings.sulchi,
    MAT: settings.mat,
    PIPE: pipeAttr,
    CORR: layout.corrStr,
    DEPTH: simdoFormatted,
    LEN: Number(targetLength.toFixed(3)),
    SPEC: leaderPlan.mainDisplay,
    EJ_LINK_ID: mainTextId
  };

  return {
    newLayer,
    leaderPolyline,
    mainText,
    subText,
    sectionRect,
    sectionCircles,
    connectLine,
    targetAttrs
  };
}

/**
 * Replaces `/L<len>` segment precision (0: integer, 1: 1 decimal place) matching EJ_KR `ej:replace_len_precision`.
 */
export function replaceEjLenPrecision(
  str: string,
  precision: 0 | 1,
  lenValue?: number | null
): string {
  const lIdx = str.indexOf('/L');
  if (lIdx === -1) return str;
  const dIdx = str.indexOf('/D', lIdx + 2);
  const oldNumStr = dIdx !== -1 ? str.slice(lIdx + 2, dIdx) : str.slice(lIdx + 2);
  const parsedOld = parseFloat(oldNumStr);
  const resolvedLen =
    typeof lenValue === 'number' && Number.isFinite(lenValue)
      ? lenValue
      : Number.isFinite(parsedOld)
        ? parsedOld
        : 0;
  const prefix = str.slice(0, lIdx + 2);
  const suffix = dIdx !== -1 ? str.slice(dIdx) : '';
  return `${prefix}${formatEjLength(resolvedLen, precision)}${suffix}`;
}

export interface EjjBatchResult {
  updatedTexts: CADText[];
  updatedPoints: CADPoint[];
  updatedLines: CADLine[];
  updatedPolylines: CADPolyline[];
  changedTextCount: number;
  adjustedLeaderCount: number;
  layerName: string;
}

function findMatchingLeaderForText(
  textId: string,
  x: number,
  y: number,
  rotation: number,
  polylines: CADPolyline[],
  workingPolylineMap: Map<string, CADPolyline>,
  targetLayerId: string,
  layers: CADLayer[],
  tht: number
): CADPolyline | null {
  // 1. Direct EJ/HSP stamp ID pairing
  if (textId.startsWith('ej-txt-')) {
    const ldrId = `ej-ldr-${textId.slice(7)}`;
    const matched = workingPolylineMap.get(ldrId) || polylines.find(p => p.id === ldrId);
    if (matched && matched.points.length >= 2) return matched;
  }
  if (textId.startsWith('hsp-txt-')) {
    const ldrId = `hsp-ldr-${textId.slice(8)}`;
    const matched = workingPolylineMap.get(ldrId) || polylines.find(p => p.id === ldrId);
    if (matched && matched.points.length >= 2) return matched;
  }

  // 2. Geometric fallback on same layer or SC982/SC992/SB013 leader layers
  const candidateLayerIds = new Set<string>([targetLayerId]);
  for (const l of layers) {
    const upper = l.name.toUpperCase();
    if (upper === 'SC982' || upper === 'SC992' || upper === 'SB013') {
      candidateLayerIds.add(l.id);
    }
  }

  const rotRad = (rotation * Math.PI) / 180;
  const txDir = { x: Math.cos(rotRad), y: Math.sin(rotRad) };
  const tolDist = Math.max(0.5, tht * 2.5);

  let best: CADPolyline | null = null;
  let bestScore = Infinity;

  for (const pl of polylines) {
    const curPl = workingPolylineMap.get(pl.id) || pl;
    if (curPl.isClosed || curPl.points.length < 2) continue;
    if (!candidateLayerIds.has(curPl.layerId)) continue;
    const n = curPl.points.length;
    const p2 = curPl.points[n - 2];
    const p3 = curPl.points[n - 1];
    const dx = p3.x - p2.x;
    const dy = p3.y - p2.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < tht * 0.5) continue;
    const ux = dx / segLen;
    const uy = dy / segLen;

    // Must be roughly collinear/parallel to text rotation
    const parallelDot = Math.abs(ux * txDir.x + uy * txDir.y);
    if (parallelDot < 0.96) continue;

    // Check projection & perpendicular offset of txt anchor relative to p2->p3
    const vx = x - p2.x;
    const vy = y - p2.y;
    const along = vx * ux + vy * uy;
    const perp = Math.abs(vx * -uy + vy * ux);
    if (perp > tolDist) continue;
    if (along < -tht * 1.5 || along > segLen + tht * 1.5) continue;

    if (perp < bestScore) {
      bestScore = perp;
      best = curPl;
    }
  }

  return best;
}

/**
 * EJJ: Batch-updates `/L` length formatting across all texts on the selected text's layer
 * (supporting both CADText and DXF-imported text CADPoints) and adjusts linked leader endpoints
 * & aligned anchors to match the new string width.
 */
export function applyEjjPrecisionBatch(params: {
  selectedTextId: string;
  precision: 0 | 1;
  texts: CADText[];
  points?: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  layers: CADLayer[];
  dxfMeta?: DxfDrawingMeta;
}): EjjBatchResult {
  const { selectedTextId, precision, texts, points = [], lines, polylines, layers, dxfMeta } = params;
  const seedText = texts.find(t => t.id === selectedTextId);
  const seedPoint = seedText ? undefined : points.find(p => p.id === selectedTextId);
  if (!seedText && !seedPoint) {
    return {
      updatedTexts: [],
      updatedPoints: [],
      updatedLines: [],
      updatedPolylines: [],
      changedTextCount: 0,
      adjustedLeaderCount: 0,
      layerName: ''
    };
  }

  const targetLayerId = seedText ? seedText.layerId : seedPoint!.layerId;
  const layerName = layers.find(l => l.id === targetLayerId)?.name || '';

  // Map textId -> linked linear entity (EJ_LINK_ID / HSP_LINK_ID)
  const linkedLineByTextId = new Map<string, CADLine>();
  const linkedPolyByTextId = new Map<string, CADPolyline>();
  const lineById = new Map(lines.map(l => [l.id, l]));
  const polyById = new Map(polylines.map(p => [p.id, p]));

  for (const ln of lines) {
    const linkId = ln.attributes?.EJ_LINK_ID ?? ln.attributes?.HSP_LINK_ID;
    if (typeof linkId === 'string' && linkId) {
      linkedLineByTextId.set(linkId, ln);
    }
  }
  for (const pl of polylines) {
    const linkId = pl.attributes?.EJ_LINK_ID ?? pl.attributes?.HSP_LINK_ID;
    if (typeof linkId === 'string' && linkId) {
      linkedPolyByTextId.set(linkId, pl);
    }
  }

  const updatedTextMap = new Map<string, CADText>();
  const updatedPointMap = new Map<string, CADPoint>();
  const updatedLineMap = new Map<string, CADLine>();
  const updatedPolyMap = new Map<string, CADPolyline>();
  const adjustedLeaderIds = new Set<string>();

  const processItem = (item: {
    kind: 'text' | 'point';
    id: string;
    layerId: string;
    x: number;
    y: number;
    str: string;
    height: number;
    rotation: number;
    attributes?: Record<string, string | number>;
    rawText?: CADText;
    rawPoint?: CADPoint;
  }) => {
    if (item.layerId !== targetLayerId) return;
    if (!item.str.includes('/L')) return;

    const textLinkTargetId =
      typeof item.attributes?.HSP_LINK_ID === 'string' ? item.attributes.HSP_LINK_ID : '';
    const linkedLine =
      linkedLineByTextId.get(item.id) || (textLinkTargetId ? lineById.get(textLinkTargetId) : undefined);
    const linkedPoly =
      linkedPolyByTextId.get(item.id) || (textLinkTargetId ? polyById.get(textLinkTargetId) : undefined);
    const linkedEnt = linkedLine || linkedPoly;

    let odLen: number | null = null;
    if (linkedEnt) {
      const rawAttrLen = Number(linkedEnt.attributes?.LEN);
      if (Number.isFinite(rawAttrLen) && rawAttrLen > 0) {
        odLen = rawAttrLen;
      } else {
        const geomLen = computeEjTargetLength(linkedEnt);
        if (geomLen > 0) odLen = geomLen;
      }
    }

    const newTextStr = replaceEjLenPrecision(item.str, precision, odLen);
    if (newTextStr === item.str) return;

    const tht = Number.isFinite(item.height) && item.height > 0 ? item.height : 1.0;
    const styleName = String(item.attributes?.TEXTSTYLE || dxfMeta?.defaultTextStyle || '');
    const styleInfo = resolveCadStyleMetrics(styleName, dxfMeta);
    const oldWidth = measureEjTextWidth(item.str, tht, styleInfo.widthFactor, styleInfo.isShxFont);
    const newWidth = measureEjTextWidth(newTextStr, tht, styleInfo.widthFactor, styleInfo.isShxFont);
    const delta = newWidth - oldWidth;

    let nextX = item.x;
    let nextY = item.y;

    if (Math.abs(delta) > 1e-5) {
      const ldr = findMatchingLeaderForText(
        item.id,
        item.x,
        item.y,
        item.rotation,
        polylines,
        updatedPolyMap,
        targetLayerId,
        layers,
        tht
      );
      if (ldr && ldr.points.length >= 2) {
        const n = ldr.points.length;
        const pPrev = ldr.points[n - 2];
        const pLast = ldr.points[n - 1];
        const dx = pLast.x - pPrev.x;
        const dy = pLast.y - pPrev.y;
        const segLen = Math.hypot(dx, dy);
        if (segLen > 1e-6) {
          const ux = dx / segLen;
          const uy = dy / segLen;
          const nextPoints = ldr.points.map((pt, idx) =>
            idx === n - 1
              ? { x: pt.x + delta * ux, y: pt.y + delta * uy }
              : pt
          );
          updatedPolyMap.set(ldr.id, { ...ldr, points: nextPoints });
          adjustedLeaderIds.add(ldr.id);

          const rotRad = (item.rotation * Math.PI) / 180;
          const dot = Math.cos(rotRad) * ux + Math.sin(rotRad) * uy;
          if (dot < -0.5) {
            nextX += delta * ux;
            nextY += delta * uy;
          }
        }
      }
    }

    if (item.kind === 'text' && item.rawText) {
      updatedTextMap.set(item.id, {
        ...item.rawText,
        x: nextX,
        y: nextY,
        text: newTextStr
      });
    } else if (item.kind === 'point' && item.rawPoint) {
      updatedPointMap.set(item.id, {
        ...item.rawPoint,
        name: newTextStr,
        x: nextX,
        y: nextY,
        attributes: {
          ...(item.rawPoint.attributes || {}),
          TEXTSTRING: newTextStr
        }
      });
    }

    if (linkedLine) {
      const curLn = updatedLineMap.get(linkedLine.id) || linkedLine;
      updatedLineMap.set(linkedLine.id, {
        ...curLn,
        attributes: { ...(curLn.attributes || {}), SPEC: newTextStr }
      });
    } else if (linkedPoly) {
      const curPl = updatedPolyMap.get(linkedPoly.id) || linkedPoly;
      updatedPolyMap.set(linkedPoly.id, {
        ...curPl,
        attributes: { ...(curPl.attributes || {}), SPEC: newTextStr }
      });
    }
  };

  for (const txt of texts) {
    processItem({
      kind: 'text',
      id: txt.id,
      layerId: txt.layerId,
      x: txt.x,
      y: txt.y,
      str: txt.text,
      height: txt.height,
      rotation: txt.rotation || 0,
      attributes: txt.attributes,
      rawText: txt
    });
  }

  for (const pt of points) {
    const str = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
    if (!str.includes('/L')) continue;
    const rawH = Number(pt.attributes?.TEXTHEIGHT ?? pt.attributes?.HEIGHT ?? 1);
    const rawRot = Number(pt.attributes?.ROTATION ?? pt.attributes?.rotation ?? 0);
    processItem({
      kind: 'point',
      id: pt.id,
      layerId: pt.layerId,
      x: pt.x,
      y: pt.y,
      str,
      height: Number.isFinite(rawH) && rawH > 0 ? rawH : 1.0,
      rotation: Number.isFinite(rawRot) ? rawRot : 0,
      attributes: pt.attributes,
      rawPoint: pt
    });
  }

  return {
    updatedTexts: Array.from(updatedTextMap.values()),
    updatedPoints: Array.from(updatedPointMap.values()),
    updatedLines: Array.from(updatedLineMap.values()),
    updatedPolylines: Array.from(updatedPolyMap.values()),
    changedTextCount: updatedTextMap.size + updatedPointMap.size,
    adjustedLeaderCount: adjustedLeaderIds.size,
    layerName
  };
}
