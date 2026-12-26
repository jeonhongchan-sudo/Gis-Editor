/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VWorldMapLayer } from './vworldTiles';

export type LabelFontFamilyId =
  | 'default'
  | 'nanum-gothic'
  | 'malgun'
  | 'nanum-myeongjo'
  | 'mono';

export type LabelFontStyleMode = 'simple' | 'layer' | 'bold-halo';

export interface LabelFontConfig {
  family: LabelFontFamilyId;
  sizePx: number;
  scaleWithZoom: boolean;
  styleMode: LabelFontStyleMode;
}

export const LABEL_FONT_PRESETS: {
  id: LabelFontFamilyId;
  label: string;
  sample: string;
  css: string;
}[] = [
  {
    id: 'default',
    label: '기본 고딕',
    sample: '261112-05',
    css: '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, -apple-system, sans-serif'
  },
  {
    id: 'nanum-gothic',
    label: '나눔고딕',
    sample: '261112-05',
    css: '"Nanum Gothic", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'
  },
  {
    id: 'malgun',
    label: '시스템 기본',
    sample: '261112-05',
    css: 'system-ui, -apple-system, BlinkMacSystemFont, "Malgun Gothic", "Apple SD Gothic Neo", "Segoe UI", Roboto, sans-serif'
  },
  {
    id: 'nanum-myeongjo',
    label: '나눔명조',
    sample: '261112-05',
    css: '"Nanum Myeongjo", "Batang", Georgia, serif'
  },
  {
    id: 'mono',
    label: '고정폭',
    sample: '261112-05',
    css: '"JetBrains Mono", "D2Coding", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  }
];

export const DEFAULT_LABEL_FONT: LabelFontConfig = {
  family: 'default',
  sizePx: 11,
  scaleWithZoom: false,
  styleMode: 'simple'
};

const STORAGE_KEY = 'cad_label_font_config';

export function getFontFamilyCss(family: LabelFontFamilyId): string {
  return LABEL_FONT_PRESETS.find(p => p.id === family)?.css || LABEL_FONT_PRESETS[0].css;
}

export function isLightMapBackdrop(mapLayer: VWorldMapLayer, theme: 'light' | 'dark'): boolean {
  if (mapLayer === 'Base') return true;
  if (mapLayer === 'Satellite') return false;
  return theme === 'light';
}

const nearWhiteCache = new Map<string, boolean>();

function isNearWhiteColor(raw: string): boolean {
  const key = raw.trim().toLowerCase();
  const cached = nearWhiteCache.get(key);
  if (cached !== undefined) return cached;

  let result = false;
  if (key === 'white' || key === 'snow' || key === 'ivory' || key === 'whitesmoke' || key === 'ghostwhite') {
    result = true;
  } else if (key.startsWith('#')) {
    const hex = key.slice(1);
    let r = -1;
    let g = -1;
    let b = -1;
    if (hex.length === 3 || hex.length === 4) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else if (hex.length === 6 || hex.length === 8) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
    }
    if (r >= 0 && g >= 0 && b >= 0) {
      // Check all channels high (avoids inverting pure yellow #ffff00, cyan #00ffff, lime #00ff00)
      result = Math.min(r, g, b) >= 200;
    }
  } else if (key.startsWith('rgb')) {
    const m = key.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) {
      const r = Number(m[1]);
      const g = Number(m[2]);
      const b = Number(m[3]);
      result = Math.min(r, g, b) >= 200;
    }
  }

  if (nearWhiteCache.size > 512) {
    nearWhiteCache.clear();
  }
  nearWhiteCache.set(key, result);
  return result;
}

export function resolveBackdropColor(
  rawColor: string | undefined,
  isLightBackdrop: boolean,
  fallbackDark = '#f8fafc',
  fallbackLight = '#0f172a'
): string {
  if (!rawColor) {
    return isLightBackdrop ? fallbackLight : fallbackDark;
  }
  if (isLightBackdrop && isNearWhiteColor(rawColor)) {
    return fallbackLight;
  }
  return rawColor;
}

export function loadLabelFontConfig(): LabelFontConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LABEL_FONT;
    const parsed = JSON.parse(raw);
    const validFamily = LABEL_FONT_PRESETS.some(p => p.id === parsed?.family)
      ? (parsed.family as LabelFontFamilyId)
      : DEFAULT_LABEL_FONT.family;
    const sizeNum = Number(parsed?.sizePx);
    const sizePx = Number.isFinite(sizeNum) ? Math.min(20, Math.max(9, Math.round(sizeNum))) : DEFAULT_LABEL_FONT.sizePx;
    const scaleWithZoom = typeof parsed?.scaleWithZoom === 'boolean' ? parsed.scaleWithZoom : DEFAULT_LABEL_FONT.scaleWithZoom;
    const styleMode: LabelFontStyleMode =
      parsed?.styleMode === 'layer' || parsed?.styleMode === 'bold-halo' || parsed?.styleMode === 'simple'
        ? parsed.styleMode
        : DEFAULT_LABEL_FONT.styleMode;
    return { family: validFamily, sizePx, scaleWithZoom, styleMode };
  } catch {
    return DEFAULT_LABEL_FONT;
  }
}

export function saveLabelFontConfig(config: LabelFontConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}
