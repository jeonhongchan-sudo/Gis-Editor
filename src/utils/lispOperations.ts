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
  CADText
} from '../types/cad';
import { distance2D } from './geometry';

export interface CadSceneEntities {
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
}

export interface SelectedEntityBundle extends CadSceneEntities {
  layerIds: Set<string>;
  totalCount: number;
}

export interface LinearLengthSummary {
  totalLength: number;
  lineCount: number;
  polylineCount: number;
  polygonCount: number;
  totalLinearCount: number;
  ignoredCount: number;
}

/**
 * Collects all selected CAD entities and their referenced layer IDs.
 */
export function collectSelectedEntities(
  selectedIds: string[],
  data: CadSceneEntities
): SelectedEntityBundle {
  const idSet = new Set(selectedIds);
  const points = data.points.filter(p => idSet.has(p.id));
  const lines = data.lines.filter(l => idSet.has(l.id));
  const polylines = data.polylines.filter(pl => idSet.has(pl.id));
  const polygons = data.polygons.filter(pg => idSet.has(pg.id));
  const texts = data.texts.filter(t => idSet.has(t.id));

  const layerIds = new Set<string>();
  points.forEach(p => layerIds.add(p.layerId));
  lines.forEach(l => layerIds.add(l.layerId));
  polylines.forEach(pl => layerIds.add(pl.layerId));
  polygons.forEach(pg => layerIds.add(pg.layerId));
  texts.forEach(t => layerIds.add(t.layerId));

  const totalCount =
    points.length + lines.length + polylines.length + polygons.length + texts.length;

  return {
    points,
    lines,
    polylines,
    polygons,
    texts,
    layerIds,
    totalCount
  };
}

/**
 * Calculates total 2D length (meters) across selected linear entities:
 * lines, polylines (including closing segment when isClosed), and polygon perimeters.
 */
export function computeLinearTotalLength(
  selectedIds: string[],
  data: CadSceneEntities
): LinearLengthSummary {
  const bundle = collectSelectedEntities(selectedIds, data);
  let totalLength = 0;

  for (const ln of bundle.lines) {
    totalLength += distance2D(ln.start, ln.end);
  }

  for (const pl of bundle.polylines) {
    const pts = pl.points;
    for (let i = 0; i < pts.length - 1; i++) {
      totalLength += distance2D(pts[i], pts[i + 1]);
    }
    if (pl.isClosed && pts.length >= 3) {
      totalLength += distance2D(pts[pts.length - 1], pts[0]);
    }
  }

  for (const pg of bundle.polygons) {
    const pts = pg.points;
    if (pts.length >= 2) {
      for (let i = 0; i < pts.length; i++) {
        totalLength += distance2D(pts[i], pts[(i + 1) % pts.length]);
      }
    }
  }

  const totalLinearCount =
    bundle.lines.length + bundle.polylines.length + bundle.polygons.length;

  return {
    totalLength,
    lineCount: bundle.lines.length,
    polylineCount: bundle.polylines.length,
    polygonCount: bundle.polygons.length,
    totalLinearCount,
    ignoredCount: bundle.points.length + bundle.texts.length
  };
}

/**
 * EN: Keep only target layer IDs visible; hide all other layers.
 */
export function computeIsolatedLayers(
  layers: CADLayer[],
  targetLayerIds: Set<string>
): CADLayer[] {
  return layers.map(l => ({
    ...l,
    visible: targetLayerIds.has(l.id)
  }));
}

/**
 * EF: Hide target layer IDs while keeping other layers unchanged.
 */
export function computeHiddenLayers(
  layers: CADLayer[],
  targetLayerIds: Set<string>
): CADLayer[] {
  return layers.map(l => (targetLayerIds.has(l.id) ? { ...l, visible: false } : l));
}

/**
 * AN: Make all layers visible.
 */
export function computeAllLayersVisible(layers: CADLayer[]): CADLayer[] {
  return layers.map(l => (l.visible ? l : { ...l, visible: true }));
}
