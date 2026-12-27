/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DxfStyleDef } from '../types/cad';

export interface CadStylePreset {
  name: string;
  label: string;
  description: string;
  fontFile: string;
  bigFontFile: string;
  widthFactor: number;
  obliqueAngle: number;
  isShxFont: boolean;
}

export const CAD_STYLE_PRESETS: Record<string, CadStylePreset> = {
  GHS: {
    name: 'ghs',
    label: 'ghs (romans + ghs.shx)',
    description: 'AutoCAD 토목·전기관로 기본 스타일 (romans.shx + ghs.shx)',
    fontFile: 'romans.shx',
    bigFontFile: 'ghs.shx',
    widthFactor: 1.0,
    obliqueAngle: 0,
    isShxFont: true
  },
  STANDARD: {
    name: 'STANDARD',
    label: 'STANDARD (txt)',
    description: 'AutoCAD 기본 표준 문자 스타일',
    fontFile: 'txt',
    bigFontFile: '',
    widthFactor: 1.0,
    obliqueAngle: 0,
    isShxFont: true
  }
};

export const CAD_STYLE_QUICK_PRESETS: CadStylePreset[] = [
  CAD_STYLE_PRESETS.GHS,
  CAD_STYLE_PRESETS.STANDARD
];

export function getCadStylePreset(styleName?: unknown): CadStylePreset | undefined {
  if (typeof styleName !== 'string') return undefined;
  const upper = styleName.trim().toUpperCase();
  if (!upper) return undefined;
  return CAD_STYLE_PRESETS[upper];
}

/**
 * Enriches a DXF STYLE definition with built-in CAD preset defaults (e.g. `ghs` -> `romans.shx` + `ghs.shx`)
 * when font metadata was omitted or created cleanly from the web app.
 */
export function buildPresetDxfStyleDef(styleName: string, existing?: DxfStyleDef): DxfStyleDef {
  const preset = getCadStylePreset(styleName);
  if (!existing) {
    if (preset) {
      return {
        name: preset.name,
        flags: 0,
        fixedHeight: 0,
        widthFactor: preset.widthFactor,
        obliqueAngle: preset.obliqueAngle,
        textGenFlags: 0,
        lastHeight: 1,
        fontFile: preset.fontFile,
        bigFontFile: preset.bigFontFile
      };
    }
    return {
      name: styleName,
      flags: 0,
      fixedHeight: 0,
      widthFactor: 1,
      obliqueAngle: 0,
      textGenFlags: 0,
      lastHeight: 1,
      fontFile: 'txt',
      bigFontFile: ''
    };
  }

  if (!preset) return existing;
  return {
    ...existing,
    fontFile: existing.fontFile?.trim() ? existing.fontFile : preset.fontFile,
    bigFontFile: existing.bigFontFile?.trim() ? existing.bigFontFile : preset.bigFontFile,
    widthFactor:
      typeof existing.widthFactor === 'number' && Number.isFinite(existing.widthFactor)
        ? existing.widthFactor
        : preset.widthFactor
  };
}
