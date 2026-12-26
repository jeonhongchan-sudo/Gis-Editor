/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, CADLine, CADPolyline, CADText, Point2D } from '../types/cad';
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
  ELP: { 30: 0.04, 50: 0.07, 75: 0.1, 100: 0.13, 125: 0.16, 150: 0.2, 175: 0.23, 200: 0.26 },
  PE: { 30: 0.04, 50: 0.07, 75: 0.1, 100: 0.13, 125: 0.16, 150: 0.2, 175: 0.23, 200: 0.26 },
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

let ejMeasureCtx: CanvasRenderingContext2D | null = null;
export function measureEjTextWidth(text: string, height: number): number {
  const safeH = Math.max(0.05, height);
  if (!text) return 0;
  if (!ejMeasureCtx && typeof document !== 'undefined') {
    ejMeasureCtx = document.createElement('canvas').getContext('2d');
  }
  if (ejMeasureCtx) {
    ejMeasureCtx.font = '400 100px system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
    return ejMeasureCtx.measureText(text).width * (safeH / 100);
  }
  let approx = 0;
  for (const ch of text) {
    approx += ch.charCodeAt(0) > 127 ? 0.96 : 0.62;
  }
  return approx * safeH;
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
  dirPt: Point2D | null
): EjLeaderTextPlan {
  const angRad = snapEjCardinalAngleRad(pt2, dirPt);
  const angDeg = Math.round((angRad * 180) / Math.PI) % 360;
  const dx = pt2.x - pt1.x;
  const dy = pt2.y - pt1.y;
  const isHorz = angDeg === 0 || angDeg === 180;

  const mainDisplay = `${settings.sulchi}/${settings.mat}/${layout.mainPipe}/${layout.corrStr}/L${Math.round(targetLength)}/D${settings.simdo}`;
  const rawHt = parseFloat(settings.txtHt);
  const tht = Number.isFinite(rawHt) && rawHt > 0 ? rawHt : 1.0;

  const textWidth = measureEjTextWidth(mainDisplay, tht);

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
    const prefixWidth = measureEjTextWidth(prefix, tht);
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

  const pipeAttr = layout.subPipe ? `${layout.mainPipe} ${layout.subPipe}` : layout.mainPipe;
  const targetAttrs: Record<string, string | number> = {
    ...(targetEntity.attributes || {}),
    YEAR: settings.sulchi,
    MAT: settings.mat,
    PIPE: pipeAttr,
    CORR: layout.corrStr,
    DEPTH: settings.simdo,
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
