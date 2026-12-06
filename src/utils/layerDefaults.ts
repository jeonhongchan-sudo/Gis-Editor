/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CADLayer, CADLine, CADPolyline, DxfDrawingMeta } from '../types/cad';

export function resolveLayerTextDefaults(
  layer?: CADLayer,
  dxfMeta?: DxfDrawingMeta
): {
  textHeight: number;
  textStyle?: string;
  color?: string;
  dxfAci?: number;
} {
  const heightCandidate =
    layer?.defaultTextHeight && Number.isFinite(layer.defaultTextHeight) && layer.defaultTextHeight > 0
      ? layer.defaultTextHeight
      : (dxfMeta?.defaultTextHeight && Number.isFinite(dxfMeta.defaultTextHeight) && dxfMeta.defaultTextHeight > 0
          ? dxfMeta.defaultTextHeight
          : 1);

  const styleCandidate = layer?.defaultTextStyle || dxfMeta?.defaultTextStyle;

  const hasExplicitColorOverride =
    layer?.defaultTextAci !== undefined &&
    Number.isInteger(layer.defaultTextAci) &&
    layer.defaultTextAci > 0 &&
    layer.defaultTextAci < 256;

  return {
    textHeight: heightCandidate,
    ...(styleCandidate ? { textStyle: styleCandidate } : {}),
    ...(hasExplicitColorOverride ? { dxfAci: layer!.defaultTextAci } : {}),
    ...(hasExplicitColorOverride && layer?.defaultTextColor ? { color: layer.defaultTextColor } : {})
  };
}

export function buildPointAttributesWithLayerDefaults(
  pointName: string,
  layer?: CADLayer,
  dxfMeta?: DxfDrawingMeta,
  extraAttrs?: Record<string, string | number>
): {
  color?: string;
  attributes: Record<string, string | number>;
} {
  const defaults = resolveLayerTextDefaults(layer, dxfMeta);
  const attrs: Record<string, string | number> = {
    ...(extraAttrs || {}),
    TEXTSTRING: pointName,
    TEXTHEIGHT: defaults.textHeight,
    'marker-symbol': String(extraAttrs?.['marker-symbol'] || 'circle'),
    'marker-size': String(extraAttrs?.['marker-size'] || 'medium')
  };

  if (defaults.textStyle && !attrs.TEXTSTYLE) {
    attrs.TEXTSTYLE = defaults.textStyle;
  }
  if (defaults.dxfAci !== undefined && attrs.DXF_ACI === undefined) {
    attrs.DXF_ACI = defaults.dxfAci;
  }

  return {
    ...(defaults.color ? { color: defaults.color } : {}),
    attributes: attrs
  };
}

export function applyLayerLineDefaults<T extends CADLine | CADPolyline>(
  entity: T,
  layer?: CADLayer
): T {
  if (!layer?.defaultEntityLineType) return entity;
  if (entity.attributes?.LINE_TYPE) return entity;
  return {
    ...entity,
    attributes: {
      ...(entity.attributes || {}),
      LINE_TYPE: layer.defaultEntityLineType
    }
  };
}

export function mergeDxfDrawingMeta(
  existing?: DxfDrawingMeta,
  incoming?: DxfDrawingMeta
): DxfDrawingMeta | undefined {
  if (!existing && !incoming) return undefined;
  if (!existing) return incoming;
  if (!incoming) return existing;

  const styleMap = new Map<string, NonNullable<DxfDrawingMeta['styles']>[number]>();
  (existing.styles || []).forEach(s => {
    if (s?.name) styleMap.set(s.name.toUpperCase(), s);
  });
  (incoming.styles || []).forEach(s => {
    if (s?.name && !styleMap.has(s.name.toUpperCase())) {
      styleMap.set(s.name.toUpperCase(), s);
    }
  });

  const ltypeMap = new Map<string, NonNullable<DxfDrawingMeta['lineTypes']>[number]>();
  (existing.lineTypes || []).forEach(lt => {
    if (lt?.name) ltypeMap.set(lt.name.toUpperCase(), lt);
  });
  (incoming.lineTypes || []).forEach(lt => {
    if (lt?.name && !ltypeMap.has(lt.name.toUpperCase())) {
      ltypeMap.set(lt.name.toUpperCase(), lt);
    }
  });

  const blockMap = new Map<string, NonNullable<DxfDrawingMeta['blocks']>[number]>();
  (existing.blocks || []).forEach(b => {
    if (b?.name) blockMap.set(b.name.toUpperCase(), b);
  });
  (incoming.blocks || []).forEach(b => {
    if (b?.name && !blockMap.has(b.name.toUpperCase())) {
      blockMap.set(b.name.toUpperCase(), b);
    }
  });

  return {
    styles: Array.from(styleMap.values()),
    lineTypes: Array.from(ltypeMap.values()),
    blocks: Array.from(blockMap.values()),
    defaultTextStyle: existing.defaultTextStyle || incoming.defaultTextStyle,
    defaultTextHeight: existing.defaultTextHeight || incoming.defaultTextHeight
  };
}

export function mergeLayerCadDefaults(
  existing: CADLayer,
  incoming: CADLayer,
  preferIncomingVisuals: boolean
): CADLayer {
  return {
    ...existing,
    ...(preferIncomingVisuals && incoming.color ? { color: incoming.color } : {}),
    ...(preferIncomingVisuals && incoming.dxfAci !== undefined ? { dxfAci: incoming.dxfAci } : existing.dxfAci === undefined && incoming.dxfAci !== undefined ? { dxfAci: incoming.dxfAci } : {}),
    lineWidth: preferIncomingVisuals ? (incoming.lineWidth || existing.lineWidth) : existing.lineWidth,
    dxfLineType: existing.dxfLineType || incoming.dxfLineType,
    defaultTextHeight: existing.defaultTextHeight ?? incoming.defaultTextHeight,
    defaultTextStyle: existing.defaultTextStyle || incoming.defaultTextStyle,
    defaultTextAci: existing.defaultTextAci ?? incoming.defaultTextAci,
    defaultTextColor: existing.defaultTextColor || incoming.defaultTextColor,
    defaultEntityLineType: existing.defaultEntityLineType || incoming.defaultEntityLineType
  };
}
