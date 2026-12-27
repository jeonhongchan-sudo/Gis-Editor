/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, CADLine, CADPolyline, CADText, DxfDrawingMeta, Point2D } from '../types/cad';
import { resolveCadStyleMetrics } from './cadTextLayout';
import {
  computeEjTargetLength,
  measureEjTextWidth,
  snapEjCardinalAngleRad
} from './ejOperations';

export const HSP_LAYER_NAME = 'SB013';
const HSP_SETTINGS_KEY = 'hsp_settings_v1';

export type HspPurposeIndex = '0' | '1' | '2';

export interface HspPurposeOption {
  index: HspPurposeIndex;
  label: string;
}

export const HSP_PURPOSES: HspPurposeOption[] = [
  { index: '0', label: '오수' },
  { index: '1', label: '우수' },
  { index: '2', label: '상수' }
];

export interface HspMaterialOption {
  index: string;
  label: string;
  code: string;
}

export const HSP_MATERIALS: HspMaterialOption[] = [
  { index: '0', label: '없음', code: '' },
  { index: '1', label: 'PE2P', code: 'PE2P' },
  { index: '2', label: 'PE3P', code: 'PE3P' },
  { index: '3', label: 'HP', code: 'HP' },
  { index: '4', label: 'PE', code: 'PE' },
  { index: '5', label: 'PVCDC', code: 'PVCDC' },
  { index: '6', label: 'CP', code: 'CP' },
  { index: '7', label: 'GRP', code: 'GRP' },
  { index: '8', label: 'U형(개)', code: 'U-Type(O)' },
  { index: '9', label: 'U형(폐)', code: 'U-Type(C)' },
  { index: '10', label: '개거', code: 'O-Ditch' },
  { index: '11', label: '석축', code: 'StoneW' },
  { index: '12', label: '흄관', code: 'LO/HP' },
  { index: '13', label: '파형강관', code: 'LO-CSP' },
  { index: '14', label: 'DCIP', code: 'DCIP' },
  { index: '15', label: 'PFP', code: 'PFP' },
  { index: '16', label: 'HIVP', code: 'HIVP' },
  { index: '17', label: 'HIVG2', code: 'HIVG2' }
];

export interface HspColorOption {
  index: string;
  label: string;
  aci: number;
  hex: string | null;
}

export const HSP_COLORS: HspColorOption[] = [
  { index: '0', label: 'Layer별', aci: 256, hex: null },
  { index: '1', label: '빨강', aci: 1, hex: '#ef4444' },
  { index: '2', label: '노랑', aci: 2, hex: '#eab308' },
  { index: '3', label: '초록', aci: 3, hex: '#22c55e' },
  { index: '4', label: '하늘', aci: 4, hex: '#06b6d4' },
  { index: '5', label: '파랑', aci: 5, hex: '#3b82f6' },
  { index: '6', label: '분홍', aci: 6, hex: '#d946ef' },
  { index: '7', label: '흰색', aci: 7, hex: '#ffffff' }
];

export interface HspSettings {
  sulchi: string;
  yongdo: HspPurposeIndex;
  jilsel: string;
  gandan1: string;
  gandan2: string;
  minsim: string;
  maxsim: string;
  lcolor: string;
  tcolor: string;
  txtHt: string;
  txtSt: string;
}

export interface HspLeaderTextPlan {
  pt1: Point2D;
  pt2: Point2D;
  pt3: Point2D;
  angRad: number;
  angDeg: number;
  textRotRad: number;
  textRotDeg: number;
  txtPt: Point2D;
  jewonDisplay: string;
  tht: number;
  isHorz: boolean;
}

export function getDefaultHspSettings(): HspSettings {
  return {
    sulchi: String(new Date().getFullYear()),
    yongdo: '0',
    jilsel: '0',
    gandan1: '200',
    gandan2: '0',
    minsim: '0.0',
    maxsim: '0.0',
    lcolor: '0',
    tcolor: '0',
    txtHt: '1.0',
    txtSt: 'ghs'
  };
}

export function loadHspSettings(): HspSettings {
  const fallback = getDefaultHspSettings();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(HSP_SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const yongdoRaw = String(parsed?.yongdo ?? fallback.yongdo);
    const yongdo: HspPurposeIndex =
      yongdoRaw === '1' || yongdoRaw === '2' ? yongdoRaw : '0';
    const jilselRaw = String(parsed?.jilsel ?? fallback.jilsel);
    const jilsel = HSP_MATERIALS.some(m => m.index === jilselRaw) ? jilselRaw : '0';
    const lcolorRaw = String(parsed?.lcolor ?? fallback.lcolor);
    const lcolor = HSP_COLORS.some(c => c.index === lcolorRaw) ? lcolorRaw : '0';
    const tcolorRaw = String(parsed?.tcolor ?? fallback.tcolor);
    const tcolor = HSP_COLORS.some(c => c.index === tcolorRaw) ? tcolorRaw : '0';

    return {
      sulchi:
        typeof parsed?.sulchi === 'string' && parsed.sulchi.trim()
          ? parsed.sulchi.trim()
          : fallback.sulchi,
      yongdo,
      jilsel,
      gandan1:
        typeof parsed?.gandan1 === 'string' && parsed.gandan1.trim()
          ? parsed.gandan1.trim()
          : fallback.gandan1,
      gandan2:
        typeof parsed?.gandan2 === 'string' && parsed.gandan2.trim()
          ? parsed.gandan2.trim()
          : fallback.gandan2,
      minsim:
        typeof parsed?.minsim === 'string' && parsed.minsim.trim()
          ? parsed.minsim.trim()
          : fallback.minsim,
      maxsim:
        typeof parsed?.maxsim === 'string' && parsed.maxsim.trim()
          ? parsed.maxsim.trim()
          : fallback.maxsim,
      lcolor,
      tcolor,
      txtHt:
        typeof parsed?.txtHt === 'string' && parsed.txtHt.trim()
          ? parsed.txtHt.trim()
          : fallback.txtHt,
      txtSt: typeof parsed?.txtSt === 'string' ? parsed.txtSt.trim() : fallback.txtSt
    };
  } catch {
    return fallback;
  }
}

export function saveHspSettings(settings: HspSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HSP_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function getHspPurposeText(yongdo: string): string {
  const found = HSP_PURPOSES.find(p => p.index === yongdo);
  return found ? found.label : '오수';
}

export function getHspMaterialCode(jilsel: string): string {
  const found = HSP_MATERIALS.find(m => m.index === jilsel);
  return found ? found.code : '';
}

export function getHspColorOption(idxStr: string): HspColorOption {
  return HSP_COLORS.find(c => c.index === idxStr) || HSP_COLORS[0];
}

export function parseHspDepth(raw: string): number {
  const n = parseFloat(raw);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Circular (`Ø200`) when `gandan2` is empty or `'0'`, rectangular (`200*300`) otherwise.
 */
export function formatHspDiaDisplay(gandan1: string, gandan2: string): string {
  const d1 = (gandan1 || '').trim();
  const d2 = (gandan2 || '').trim();
  if (d2 !== '' && d2 !== '0') {
    return `${d1}*${d2}`;
  }
  return `Ø${d1}`;
}

export function buildHspJewonString(
  settings: HspSettings,
  targetLength: number
): string {
  const jiltext = getHspMaterialCode(settings.jilsel);
  const diaDisplay = formatHspDiaDisplay(settings.gandan1, settings.gandan2);
  const dmin = parseHspDepth(settings.minsim);
  const dmax = parseHspDepth(settings.maxsim);
  const davgStr = ((dmin + dmax) / 2.0).toFixed(1);
  return `${settings.sulchi}/${jiltext}/${diaDisplay}/L${targetLength.toFixed(1)}/D${davgStr}#${dmin.toFixed(2)}_${dmax.toFixed(2)}`;
}

export const computeHspTargetLength = computeEjTargetLength;

/**
 * Computes HSP leader polyline & label placement with direction strictly snapped
 * to cardinal angles (0°, 90°, 180°, 270°) matching EJ and HSP_KR.
 */
export function computeHspLeaderAndText(
  settings: HspSettings,
  targetLength: number,
  pt1: Point2D,
  pt2: Point2D,
  dirPt: Point2D | null,
  dxfMeta?: DxfDrawingMeta
): HspLeaderTextPlan {
  const angRad = snapEjCardinalAngleRad(pt2, dirPt);
  const angDeg = Math.round((angRad * 180) / Math.PI) % 360;
  const dx = pt2.x - pt1.x;
  const dy = pt2.y - pt1.y;
  const isHorz = angDeg === 0 || angDeg === 180;

  const jewonDisplay = buildHspJewonString(settings, targetLength);
  const rawHt = parseFloat(settings.txtHt);
  const tht = Number.isFinite(rawHt) && rawHt > 0 ? rawHt : 1.0;

  const styleInfo = resolveCadStyleMetrics(settings.txtSt || dxfMeta?.defaultTextStyle, dxfMeta);
  const textWidth = measureEjTextWidth(
    jewonDisplay,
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

  return {
    pt1,
    pt2,
    pt3,
    angRad,
    angDeg,
    textRotRad,
    textRotDeg: Math.round((textRotRad * 180) / Math.PI) % 360,
    txtPt,
    jewonDisplay,
    tht,
    isHorz
  };
}

export interface HspBuiltEntities {
  newLayer: CADLayer | null;
  leaderPolyline: CADPolyline;
  mainText: CADText;
  targetAttrs: Record<string, string | number>;
}

export function buildHspEntities(params: {
  layers: CADLayer[];
  settings: HspSettings;
  leaderPlan: HspLeaderTextPlan;
  targetEntity: CADLine | CADPolyline;
  targetLength: number;
}): HspBuiltEntities {
  const { layers, settings, leaderPlan, targetEntity, targetLength } = params;
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let sbLayer = layers.find(l => l.name.toUpperCase() === HSP_LAYER_NAME);
  let newLayer: CADLayer | null = null;
  if (!sbLayer) {
    newLayer = {
      id: `layer-${HSP_LAYER_NAME.toLowerCase()}`,
      name: HSP_LAYER_NAME,
      color: '#38bdf8',
      visible: true,
      locked: false,
      lineWidth: 1.5
    };
    sbLayer = newLayer;
  }

  const layerId = sbLayer.id;
  const lColorOpt = getHspColorOption(settings.lcolor);
  const tColorOpt = getHspColorOption(settings.tcolor);

  const leaderAttrs: Record<string, string | number> = {
    HSP_ENTITY: 'LEADER',
    ...(lColorOpt.aci !== 256 ? { DXF_ACI: lColorOpt.aci } : {})
  };

  const leaderPolyline: CADPolyline = {
    id: `hsp-ldr-${stamp}`,
    name: 'HSP 인출선',
    points: [leaderPlan.pt1, leaderPlan.pt2, leaderPlan.pt3],
    isClosed: false,
    layerId,
    ...(lColorOpt.hex ? { color: lColorOpt.hex } : {}),
    attributes: leaderAttrs
  };

  const mainTextId = `hsp-txt-${stamp}`;
  const textAttrs: Record<string, string | number> = {
    HSP_ENTITY: 'TEXT',
    TXT_HALIGN: 0,
    TXT_VALIGN: 0,
    HSP_LINK_ID: targetEntity.id,
    ...(settings.txtSt.trim() ? { TEXTSTYLE: settings.txtSt.trim() } : {}),
    ...(tColorOpt.aci !== 256 ? { DXF_ACI: tColorOpt.aci } : {})
  };

  const mainText: CADText = {
    id: mainTextId,
    x: leaderPlan.txtPt.x,
    y: leaderPlan.txtPt.y,
    text: leaderPlan.jewonDisplay,
    height: leaderPlan.tht,
    rotation: leaderPlan.textRotDeg,
    layerId,
    ...(tColorOpt.hex ? { color: tColorOpt.hex } : {}),
    attributes: textAttrs
  };

  const dmin = Number(parseHspDepth(settings.minsim).toFixed(2));
  const dmax = Number(parseHspDepth(settings.maxsim).toFixed(2));
  const davg = Number(((dmin + dmax) / 2.0).toFixed(1));
  const lenRounded = Number(targetLength.toFixed(3));

  const targetAttrs: Record<string, string | number> = {
    ...(targetEntity.attributes || {}),
    PURP: getHspPurposeText(settings.yongdo),
    YEAR: settings.sulchi,
    MAT: getHspMaterialCode(settings.jilsel),
    DIA1: settings.gandan1.trim(),
    DIA2: settings.gandan2.trim(),
    DMIN: dmin,
    DMAX: dmax,
    DAVG: davg,
    LEN: lenRounded,
    SPEC: leaderPlan.jewonDisplay,
    HSP_LINK_ID: mainTextId
  };

  return {
    newLayer,
    leaderPolyline,
    mainText,
    targetAttrs
  };
}
