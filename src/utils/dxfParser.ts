/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import DxfParser from 'dxf-parser';
import iconv from 'iconv-lite';
import {
  CADLayer,
  CADLine,
  CADPoint,
  CADPolygon,
  CADPolyline,
  DxfBlockDef,
  DxfBlockEntity,
  DxfDrawingMeta,
  DxfLineTypeDef,
  DxfStyleDef,
  Point2D,
  UnifiedCADData
} from '../types/cad';
import { detectKoreanEncoding } from './encoding';

const LAYER_COLORS = [
  '#38bdf8', '#34d399', '#f43f5e', '#fbbf24', '#a855f7',
  '#60a5fa', '#f97316', '#2dd4bf', '#a3e635', '#f472b6',
  '#818cf8', '#c084fc', '#fb7185', '#22d3ee', '#fb923c'
];

interface RawTextMeta {
  styleName?: string;
  obliqueAngle?: number;
  textGenFlags?: number;
  colorIndex?: number;
}

interface RawPolylineMeta {
  startWidth?: number;
  endWidth?: number;
  elevation?: number;
  lineType?: string;
  colorIndex?: number;
}

interface RawLayerMeta {
  lineType?: string;
  colorIndex?: number;
  flags?: number;
}

interface RawDxfSupplement {
  styles: DxfStyleDef[];
  layerMetaByName: Map<string, RawLayerMeta>;
  textMetas: RawTextMeta[];
  mtextMetas: RawTextMeta[];
  polylineMetas: RawPolylineMeta[];
}

function normalizeDegrees(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return Number(mod.toFixed(4));
}

function rgbIntToHex(val: number): string {
  const clamped = Math.max(0, Math.min(0xffffff, Math.round(val)));
  return '#' + clamped.toString(16).padStart(6, '0');
}

function resolveEntityColorHex(colorIndex: unknown, colorValue: unknown): string | undefined {
  const idx = typeof colorIndex === 'number' ? Math.abs(colorIndex) : undefined;
  // 0 = ByBlock, 256 = ByLayer -> leave entity color undefined unless explicit override
  if (idx === 0 || idx === 256) {
    return undefined;
  }
  if (typeof colorValue === 'number' && Number.isFinite(colorValue)) {
    if (colorValue >= 0 && colorValue <= 0xffffff) {
      return rgbIntToHex(colorValue);
    }
  }
  if (idx !== undefined && idx > 0 && idx < 256) {
    return dxfColorToHex(idx);
  }
  return undefined;
}

/**
 * Decodes AutoCAD DXF Unicode escapes (\U+XXXX) and control codes (%%c, %%d, %%p, %%u, %%o).
 */
function decodeDxfSpecialText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\\U\+([0-9A-Fa-f]{4})/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      if (code === 0x2205 || code === 0x2300 || code === 0x00d8) return 'Ø';
      if (code === 0x00f8) return 'ø';
      return Number.isFinite(code) && code >= 32 ? String.fromCharCode(code) : '';
    })
    .replace(/%%c/gi, 'Ø')
    .replace(/%%d/gi, '°')
    .replace(/%%p/gi, '±')
    .replace(/%%[uo]/gi, '')
    .replace(/%%%/g, '%')
    .trim();
}

/**
 * Strips AutoCAD MTEXT inline formatting blocks like {\fGulim|b0|i0;TEXT} and converts \P to spaces
 * while keeping clean readable label text.
 */
function cleanMtextContent(raw: string): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/\\P/gi, ' ')
    .replace(/\\[fFhHwWcCaAqQtTlLoOpP][^;]*;/g, '')
    .replace(/\\[\\{}~]/g, m => (m === '\\~' ? ' ' : m.slice(1)))
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return decodeDxfSpecialText(cleaned);
}

/**
 * Lightweight supplemental DXF scanner to extract fields dropped by dxf-parser:
 * - STYLE table (font files, width factor, oblique angle, flags)
 * - LAYER table linetype (group code 6) & ACI (62)
 * - TEXT/MTEXT style name (group code 7), oblique angle (51), textGenFlags (71)
 * - POLYLINE header width (40/41) & elevation (30)
 */
function scanRawDxfSupplement(dxfText: string): RawDxfSupplement {
  const styles: DxfStyleDef[] = [];
  const layerMetaByName = new Map<string, RawLayerMeta>();
  const textMetas: RawTextMeta[] = [];
  const mtextMetas: RawTextMeta[] = [];
  const polylineMetas: RawPolylineMeta[] = [];

  const rawLines = dxfText.split(/\r\n|\r|\n/);
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = parseInt(rawLines[i].trim(), 10);
    if (!Number.isFinite(code)) continue;
    pairs.push({ code, value: rawLines[i + 1].replace(/\r$/, '') });
  }

  let currentSection = '';
  let currentTable = '';
  let currentRecordType = '';
  let activeStyle: DxfStyleDef | null = null;
  let activeLayerName = '';
  let activeLayerMeta: RawLayerMeta | null = null;
  let activeEntityType = '';
  let activeTextMeta: RawTextMeta | null = null;
  let activePolylineMeta: RawPolylineMeta | null = null;
  let inPolylineVertices = false;

  const flushTableRecord = () => {
    if (currentTable === 'STYLE' && activeStyle && activeStyle.name) {
      styles.push(activeStyle);
    } else if (currentTable === 'LAYER' && activeLayerName && activeLayerMeta) {
      layerMetaByName.set(activeLayerName, activeLayerMeta);
    }
    activeStyle = null;
    activeLayerName = '';
    activeLayerMeta = null;
    currentRecordType = '';
  };

  const flushEntityRecord = () => {
    if (activeEntityType === 'TEXT' && activeTextMeta) {
      textMetas.push(activeTextMeta);
    } else if (activeEntityType === 'MTEXT' && activeTextMeta) {
      mtextMetas.push(activeTextMeta);
    } else if (activeEntityType === 'POLYLINE' && activePolylineMeta) {
      polylineMetas.push(activePolylineMeta);
    }
    activeEntityType = '';
    activeTextMeta = null;
    activePolylineMeta = null;
    inPolylineVertices = false;
  };

  for (let i = 0; i < pairs.length; i++) {
    const { code, value } = pairs[i];
    const trimmed = value.trim();

    if (code === 0 && trimmed === 'SECTION') {
      flushTableRecord();
      flushEntityRecord();
      const next = pairs[i + 1];
      if (next && next.code === 2) {
        currentSection = next.value.trim().toUpperCase();
        i++;
      } else {
        currentSection = '';
      }
      currentTable = '';
      continue;
    }

    if (code === 0 && trimmed === 'ENDSEC') {
      flushTableRecord();
      flushEntityRecord();
      currentSection = '';
      currentTable = '';
      continue;
    }

    if (currentSection === 'TABLES') {
      if (code === 0 && trimmed === 'TABLE') {
        flushTableRecord();
        const next = pairs[i + 1];
        if (next && next.code === 2) {
          currentTable = next.value.trim().toUpperCase();
          i++;
        } else {
          currentTable = '';
        }
        continue;
      }
      if (code === 0 && trimmed === 'ENDTAB') {
        flushTableRecord();
        currentTable = '';
        continue;
      }
      if (code === 0) {
        flushTableRecord();
        currentRecordType = trimmed.toUpperCase();
        if (currentTable === 'STYLE' && currentRecordType === 'STYLE') {
          activeStyle = { name: '' };
        } else if (currentTable === 'LAYER' && currentRecordType === 'LAYER') {
          activeLayerMeta = {};
        }
        continue;
      }

      if (currentTable === 'STYLE' && activeStyle) {
        const num = Number(trimmed);
        switch (code) {
          case 2: activeStyle.name = trimmed; break;
          case 70: if (Number.isFinite(num)) activeStyle.flags = num; break;
          case 40: if (Number.isFinite(num)) activeStyle.fixedHeight = num; break;
          case 41: if (Number.isFinite(num)) activeStyle.widthFactor = num; break;
          case 50: if (Number.isFinite(num)) activeStyle.obliqueAngle = num; break;
          case 71: if (Number.isFinite(num)) activeStyle.textGenFlags = num; break;
          case 42: if (Number.isFinite(num)) activeStyle.lastHeight = num; break;
          case 3: activeStyle.fontFile = trimmed; break;
          case 4: activeStyle.bigFontFile = trimmed; break;
        }
      } else if (currentTable === 'LAYER' && activeLayerMeta) {
        const num = Number(trimmed);
        switch (code) {
          case 2: activeLayerName = trimmed; break;
          case 6: if (trimmed) activeLayerMeta.lineType = trimmed; break;
          case 62: if (Number.isFinite(num)) activeLayerMeta.colorIndex = Math.abs(num); break;
          case 70: if (Number.isFinite(num)) activeLayerMeta.flags = num; break;
        }
      }
      continue;
    }

    if (currentSection === 'ENTITIES') {
      if (code === 0) {
        const entType = trimmed.toUpperCase();
        if (entType === 'VERTEX' || entType === 'SEQEND') {
          // Part of active POLYLINE, flush only if active entity isn't POLYLINE
          if (activeEntityType !== 'POLYLINE') {
            flushEntityRecord();
          } else if (entType === 'VERTEX') {
            inPolylineVertices = true;
          }
          if (entType === 'SEQEND') {
            flushEntityRecord();
          }
          continue;
        }
        flushEntityRecord();
        activeEntityType = entType;
        if (entType === 'TEXT' || entType === 'MTEXT') {
          activeTextMeta = {};
        } else if (entType === 'POLYLINE') {
          activePolylineMeta = {};
          inPolylineVertices = false;
        }
        continue;
      }

      if ((activeEntityType === 'TEXT' || activeEntityType === 'MTEXT') && activeTextMeta) {
        const num = Number(trimmed);
        switch (code) {
          case 7: if (trimmed) activeTextMeta.styleName = trimmed; break;
          case 51: if (Number.isFinite(num)) activeTextMeta.obliqueAngle = num; break;
          case 71: if (activeEntityType === 'TEXT' && Number.isFinite(num)) activeTextMeta.textGenFlags = num; break;
          case 62: if (Number.isFinite(num)) activeTextMeta.colorIndex = num; break;
        }
      } else if (activeEntityType === 'POLYLINE' && activePolylineMeta && !inPolylineVertices) {
        const num = Number(trimmed);
        switch (code) {
          case 6: if (trimmed) activePolylineMeta.lineType = trimmed; break;
          case 30: if (Number.isFinite(num)) activePolylineMeta.elevation = num; break;
          case 40: if (Number.isFinite(num) && num > 0) activePolylineMeta.startWidth = num; break;
          case 41: if (Number.isFinite(num) && num > 0) activePolylineMeta.endWidth = num; break;
          case 62: if (Number.isFinite(num)) activePolylineMeta.colorIndex = num; break;
        }
      }
    }
  }

  flushTableRecord();
  flushEntityRecord();

  return {
    styles,
    layerMetaByName,
    textMetas,
    mtextMetas,
    polylineMetas
  };
}

function pickMode<T extends string | number>(values: T[]): T | undefined {
  if (values.length === 0) return undefined;
  const counts = new Map<T, number>();
  let bestVal = values[0];
  let bestCount = 0;
  for (const v of values) {
    const c = (counts.get(v) || 0) + 1;
    counts.set(v, c);
    if (c > bestCount) {
      bestCount = c;
      bestVal = v;
    }
  }
  return bestVal;
}

export function parseDxfBuffer(
  buffer: ArrayBuffer,
  filename: string = 'drawing.dxf',
  forcedEncoding?: 'utf-8' | 'euc-kr'
): UnifiedCADData {
  const enc = forcedEncoding || detectKoreanEncoding(buffer);
  const text = iconv.decode(Buffer.from(buffer), enc === 'utf-8' ? 'utf-8' : 'cp949');

  const parser = new DxfParser();
  let dxf: any;
  try {
    dxf = parser.parseSync(text);
  } catch (err) {
    console.error('DXF Parse Error:', err);
    throw new Error('DXF 파일 파싱에 실패했습니다. 유효한 DXF 파일인지 확인해 주세요.');
  }

  const supplement = scanRawDxfSupplement(text);

  // Build lookup map of STYLE table entries (preserving exact casing)
  const styleByUpperName = new Map<string, DxfStyleDef>();
  supplement.styles.forEach(s => {
    if (s.name) styleByUpperName.set(s.name.toUpperCase(), s);
  });

  // Normalize LTYPE table entries
  const lineTypes: DxfLineTypeDef[] = [];
  const rawLineTypes = dxf.tables?.lineType?.lineTypes;
  if (rawLineTypes && typeof rawLineTypes === 'object') {
    Object.values(rawLineTypes).forEach((lt: any) => {
      if (!lt || !lt.name) return;
      const upper = String(lt.name).trim().toUpperCase();
      if (!upper || upper === 'BYLAYER' || upper === 'BYBLOCK') return;
      const patternNums = Array.isArray(lt.pattern)
        ? lt.pattern.map((v: any) => Number(v)).filter((n: number) => Number.isFinite(n))
        : [];
      lineTypes.push({
        name: String(lt.name).trim(),
        ...(lt.description !== undefined ? { description: String(lt.description) } : {}),
        ...(typeof lt.patternLength === 'number' && Number.isFinite(lt.patternLength)
          ? { patternLength: lt.patternLength }
          : {}),
        ...(patternNums.length > 0 ? { pattern: patternNums } : {})
      });
    });
  }

  const points: CADPoint[] = [];
  const lines: CADLine[] = [];
  const polylines: CADPolyline[] = [];
  const polygons: CADPolygon[] = [];
  const layersMap = new Map<string, CADLayer>();
  const referencedBlockNames = new Set<string>();

  const now = Date.now();

  // 1. Process Layers
  if (dxf.tables && dxf.tables.layer && dxf.tables.layer.layers) {
    const layerEntries = Object.values(dxf.tables.layer.layers);
    layerEntries.forEach((l: any, idx: number) => {
      const rawMeta = supplement.layerMetaByName.get(l.name);
      const aciRaw = typeof l.colorIndex === 'number' ? Math.abs(l.colorIndex) : rawMeta?.colorIndex;
      const validAci = typeof aciRaw === 'number' && Number.isInteger(aciRaw) && aciRaw >= 1 && aciRaw <= 255
        ? aciRaw
        : undefined;
      const resolvedLayerColor =
        resolveEntityColorHex(l.colorIndex, l.color) ||
        LAYER_COLORS[idx % LAYER_COLORS.length];
      layersMap.set(l.name, {
        id: `layer-${l.name.replace(/[\s\.]/g, '_')}`,
        name: l.name,
        color: resolvedLayerColor,
        visible: l.visible !== undefined ? !!l.visible : true,
        locked: !!(l.frozen || ((rawMeta?.flags ?? 0) & 4)),
        lineWidth: 1.5,
        ...(validAci !== undefined ? { dxfAci: validAci } : {}),
        ...(rawMeta?.lineType ? { dxfLineType: rawMeta.lineType } : {})
      });
    });
  }

  // Helper to get or create layer
  const getLayerId = (name: string): string => {
    if (!name) return 'layer-0';
    if (!layersMap.has(name)) {
      const id = `layer-${name.replace(/[\s\.]/g, '_')}`;
      const rawMeta = supplement.layerMetaByName.get(name);
      layersMap.set(name, {
        id,
        name,
        color: LAYER_COLORS[layersMap.size % LAYER_COLORS.length],
        visible: true,
        locked: false,
        lineWidth: 1.5,
        ...(rawMeta?.colorIndex !== undefined ? { dxfAci: rawMeta.colorIndex } : {}),
        ...(rawMeta?.lineType ? { dxfLineType: rawMeta.lineType } : {})
      });
    }
    return layersMap.get(name)!.id;
  };

  // 2. Process Entities
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const updateBounds = (p: Point2D) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  };

  /**
   * Deduplication logic:
   * - Merge generic POINT with nearby TEXT/MTEXT/INSERT within 50cm without letting POINT overwrite TEXT.
   * - Never merge two distinct TEXT/MTEXT entities with different labels, and never merge INSERT blocks with TEXT labels!
   */
  const addOrUpdatePoint = (newPt: CADPoint) => {
    const newAttrs = newPt.attributes || {};
    const newDxfType = String(newAttrs.DXF_TYPE || '').toUpperCase();
    const newIsPoint = !newDxfType || newDxfType === 'POINT';
    const newIsInsert = newDxfType === 'INSERT';
    const newIsText = newDxfType === 'TEXT' || newDxfType === 'MTEXT';

    const existing = points.find(p => {
      const existingDxfType = String(p.attributes?.DXF_TYPE || '').toUpperCase();
      const existingIsInsert = existingDxfType === 'INSERT';
      const existingIsText = existingDxfType === 'TEXT' || existingDxfType === 'MTEXT';

      // Never merge an INSERT block with a TEXT entity
      if ((newIsInsert && existingIsText) || (newIsText && existingIsInsert)) {
        return false;
      }

      // If both are TEXT/MTEXT: only deduplicate identical strings at practically exact same spot
      if (newIsText && existingIsText) {
        return (
          Math.abs(p.x - newPt.x) < 0.01 &&
          Math.abs(p.y - newPt.y) < 0.01 &&
          p.name === newPt.name &&
          p.layerId === newPt.layerId
        );
      }

      // If both are INSERT: only deduplicate identical block insertions at exact spot
      if (newIsInsert && existingIsInsert) {
        return (
          Math.abs(p.x - newPt.x) < 0.01 &&
          Math.abs(p.y - newPt.y) < 0.01 &&
          p.name === newPt.name
        );
      }

      // POINT <-> TEXT/POINT/INSERT within 50cm
      return Math.abs(p.x - newPt.x) < 0.5 && Math.abs(p.y - newPt.y) < 0.5;
    });

    if (existing) {
      const currentIsGeneric = existing.name.startsWith('PT_') || existing.name.startsWith('BLOCK_') || !existing.name;
      const newIsBetter = !newPt.name.startsWith('PT_') && !newPt.name.startsWith('BLOCK_') && newPt.name;

      if (currentIsGeneric && newIsBetter) {
        existing.name = newPt.name;
      }

      const existingAttrs = existing.attributes || {};
      const existingDxfType = String(existingAttrs.DXF_TYPE || '').toUpperCase();
      const existingIsRich = existingDxfType === 'TEXT' || existingDxfType === 'MTEXT' || existingDxfType === 'INSERT';

      const merged = existingIsRich && newIsPoint
        ? { ...newAttrs, ...existingAttrs }
        : { ...existingAttrs, ...newAttrs };

      merged.TEXTSTRING = existing.name;
      existing.attributes = merged;
      if (!existing.color && newPt.color && !newIsPoint) {
        existing.color = newPt.color;
      }

      if (newPt.z !== undefined && (existing.z === undefined || existing.z === 0)) {
        existing.z = newPt.z;
      }
    } else {
      points.push({
        ...newPt,
        attributes: { ...(newPt.attributes || {}), TEXTSTRING: newPt.attributes?.TEXTSTRING || newPt.name }
      });
    }
  };

  let textIdx = 0;
  let mtextIdx = 0;
  let polyIdx = 0;

  if (dxf.entities) {
    dxf.entities.forEach((ent: any, idx: number) => {
      const layerId = getLayerId(ent.layer);
      const color = resolveEntityColorHex(ent.colorIndex, ent.color);
      const attributes: Record<string, string | number> = {
        DXF_TYPE: String(ent.type || 'UNKNOWN')
      };
      if (ent.handle) attributes.handle = String(ent.handle);
      if (ent.lineType) attributes.LINE_TYPE = String(ent.lineType);
      if (typeof ent.lineTypeScale === 'number' && Number.isFinite(ent.lineTypeScale)) {
        attributes.LT_SCALE = Number(ent.lineTypeScale.toFixed(4));
      }
      if (typeof ent.lineweight === 'number' && Number.isFinite(ent.lineweight)) {
        attributes.LINEWEIGHT = ent.lineweight;
      }
      if (typeof ent.colorIndex === 'number' && Number.isFinite(ent.colorIndex)) {
        attributes.DXF_ACI = ent.colorIndex;
      }

      const getEntityPos = (e: any): Point2D => {
        const hasAlignment =
          (typeof e.halign === 'number' && e.halign !== 0) ||
          (typeof e.valign === 'number' && e.valign !== 0);
        const endPt = e.endPoint;
        const endPtUsable =
          endPt &&
          (Math.abs(Number(endPt.x ?? 0)) > 1e-9 ||
            Math.abs(Number(endPt.y ?? 0)) > 1e-9 ||
            (e.startPoint && Number(e.startPoint.x ?? 0) === 0 && Number(e.startPoint.y ?? 0) === 0));

        const p =
          (hasAlignment && endPtUsable ? endPt : undefined) ||
          e.position ||
          e.startPoint ||
          e.endPoint ||
          e.center ||
          (e.vertices && e.vertices[0]) ||
          e;

        let x = typeof p.x === 'number' ? p.x : Number(p.x ?? 0);
        let y = typeof p.y === 'number' ? p.y : Number(p.y ?? 0);
        const rawZ = p.z ?? e.elevation;
        let z = rawZ !== undefined ? Number(rawZ) : undefined;
        if (z !== undefined && !Number.isFinite(z)) z = undefined;

        if (x === 0 && y === 0 && (e.x !== undefined || e.y !== undefined)) {
          x = Number(e.x ?? 0);
          y = Number(e.y ?? 0);
          if (e.z !== undefined && Number.isFinite(Number(e.z))) {
            z = Number(e.z);
          }
        }

        return z !== undefined ? { x, y, z } : { x, y };
      };

      switch (ent.type) {
        case 'POINT': {
          const ptPos = getEntityPos(ent);
          updateBounds(ptPos);
          addOrUpdatePoint({
            id: `dxf-pt-${now}-${idx}`,
            name: `PT_${points.length + 1}`,
            x: ptPos.x,
            y: ptPos.y,
            ...(ptPos.z !== undefined ? { z: ptPos.z } : {}),
            layerId,
            ...(color ? { color } : {}),
            isSurveyNode: true,
            attributes
          });
          break;
        }

        case 'LINE': {
          const lStart = getEntityPos(ent.startPoint || ent.vertices?.[0] || { x: ent.x, y: ent.y, z: ent.z });
          const lEnd = getEntityPos(ent.endPoint || ent.vertices?.[1] || { x: ent.x2 || ent.endX, y: ent.y2 || ent.endY, z: ent.z2 || ent.endZ });
          updateBounds(lStart);
          updateBounds(lEnd);
          lines.push({
            id: `dxf-ln-${now}-${idx}`,
            name: `LINE_${idx + 1}`,
            start: {
              x: lStart.x,
              y: lStart.y,
              ...(lStart.z !== undefined ? { z: lStart.z } : {})
            },
            end: {
              x: lEnd.x,
              y: lEnd.y,
              ...(lEnd.z !== undefined ? { z: lEnd.z } : {})
            },
            layerId,
            color,
            attributes
          });
          break;
        }

        case 'LWPOLYLINE':
        case 'POLYLINE': {
          const rawPolyMeta = ent.type === 'POLYLINE' ? supplement.polylineMetas[polyIdx++] : undefined;
          if (!ent.vertices || !Array.isArray(ent.vertices)) break;
          const elev = typeof ent.elevation === 'number' && Number.isFinite(ent.elevation)
            ? ent.elevation
            : rawPolyMeta?.elevation;
          const pts: Point2D[] = ent.vertices.map((v: any) => {
            const rawVz = v.z !== undefined && Number.isFinite(Number(v.z)) ? Number(v.z) : elev;
            const p: Point2D = {
              x: Number(v.x ?? 0),
              y: Number(v.y ?? 0),
              ...(rawVz !== undefined ? { z: rawVz } : {})
            };
            updateBounds(p);
            return p;
          });
          if (pts.length >= 2) {
            const isClosed = !!(
              ent.shape ||
              ent.closed ||
              (pts.length >= 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.05)
            );
            const finalPts = [...pts];
            if (isClosed && Math.hypot(finalPts[0].x - finalPts[finalPts.length - 1].x, finalPts[0].y - finalPts[finalPts.length - 1].y) >= 1e-6) {
              finalPts.push({ ...finalPts[0] });
            }
            const plAttrs: Record<string, string | number> = {
              ...attributes,
              IS_CLOSED: isClosed ? 1 : 0
            };
            const firstVertWidth = Number(ent.vertices[0]?.startWidth ?? ent.vertices[0]?.endWidth);
            const headerWidth = typeof ent.width === 'number' && Number.isFinite(ent.width) && ent.width > 0
              ? ent.width
              : (rawPolyMeta?.startWidth ?? rawPolyMeta?.endWidth ?? (Number.isFinite(firstVertWidth) && firstVertWidth > 0 ? firstVertWidth : undefined));
            if (headerWidth !== undefined && headerWidth > 0) {
              plAttrs.PL_WIDTH = Number(headerWidth.toFixed(4));
            }
            if (elev !== undefined) {
              plAttrs.ELEVATION = Number(elev.toFixed(4));
            }
            // Preserve per-vertex bulges (group 42) when any curved arc segment exists
            const bulges = ent.vertices.map((v: any) => {
              const b = Number(v.bulge);
              return Number.isFinite(b) ? Number(b.toFixed(6)) : 0;
            });
            if (bulges.some((b: number) => Math.abs(b) > 1e-6)) {
              plAttrs.PL_BULGES = bulges.join(',');
            }
            polylines.push({
              id: `dxf-pl-${now}-${idx}`,
              name: `PLINE_${idx + 1}`,
              points: finalPts,
              isClosed,
              layerId,
              color,
              attributes: plAttrs
            });
          }
          break;
        }

        case 'TEXT':
        case 'MTEXT': {
          const rawMeta = ent.type === 'TEXT' ? supplement.textMetas[textIdx++] : supplement.mtextMetas[mtextIdx++];
          const tPos = getEntityPos(ent);
          updateBounds(tPos);
          const rawTextStr = String(ent.text || ent.textString || '');
          const textContent = ent.type === 'MTEXT' ? cleanMtextContent(rawTextStr) : decodeDxfSpecialText(rawTextStr);
          if (!textContent) break;

          const matchedStyle = rawMeta?.styleName
            ? styleByUpperName.get(rawMeta.styleName.toUpperCase())
            : undefined;
          const resolvedStyleName = matchedStyle?.name || rawMeta?.styleName;

          const rawEntityH = Number(ent.textHeight ?? ent.height);
          const styleFixedH = matchedStyle?.fixedHeight && matchedStyle.fixedHeight > 0
            ? matchedStyle.fixedHeight
            : undefined;
          const dxfTextH = Number.isFinite(rawEntityH) && rawEntityH > 0
            ? rawEntityH
            : (styleFixedH ?? 1);

          let rotationDeg = 0;
          if (ent.type === 'MTEXT') {
            const dv = ent.directionVector;
            if (dv && (Math.abs(Number(dv.x ?? 0)) > 1e-9 || Math.abs(Number(dv.y ?? 0)) > 1e-9)) {
              rotationDeg = normalizeDegrees(Math.atan2(Number(dv.y ?? 0), Number(dv.x ?? 0)) * (180 / Math.PI));
            } else if (typeof ent.rotation === 'number' && Number.isFinite(ent.rotation)) {
              const r = ent.rotation;
              const isRadians = r !== 0 && !Number.isInteger(r) && Math.abs(r) <= Math.PI * 2 + 1e-4;
              rotationDeg = normalizeDegrees(isRadians ? r * (180 / Math.PI) : r);
            }
          } else if (typeof ent.rotation === 'number' && Number.isFinite(ent.rotation)) {
            rotationDeg = normalizeDegrees(ent.rotation);
          }

          const txtAttrs: Record<string, string | number> = {
            ...attributes,
            origin: ent.type,
            TEXTSTRING: textContent,
            TEXTHEIGHT: dxfTextH,
            ROTATION: rotationDeg,
            'marker-symbol': 'circle',
            'marker-size': 'medium'
          };

          if (resolvedStyleName) {
            txtAttrs.TEXTSTYLE = resolvedStyleName;
          }

          if (ent.type === 'TEXT') {
            if (typeof ent.halign === 'number' && Number.isFinite(ent.halign)) {
              txtAttrs.TXT_HALIGN = ent.halign;
            }
            if (typeof ent.valign === 'number' && Number.isFinite(ent.valign)) {
              txtAttrs.TXT_VALIGN = ent.valign;
            }
            if ((ent.halign || ent.valign) && ent.startPoint) {
              const dx = Number(ent.startPoint.x ?? tPos.x) - tPos.x;
              const dy = Number(ent.startPoint.y ?? tPos.y) - tPos.y;
              if (Number.isFinite(dx) && Number.isFinite(dy) && (Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6)) {
                txtAttrs.TXT_DX = Number(dx.toFixed(6));
                txtAttrs.TXT_DY = Number(dy.toFixed(6));
              }
            }
            if (typeof ent.xScale === 'number' && Number.isFinite(ent.xScale) && ent.xScale > 0) {
              txtAttrs.TXT_XSCALE = Number(ent.xScale.toFixed(4));
            }
            if (typeof rawMeta?.obliqueAngle === 'number' && Number.isFinite(rawMeta.obliqueAngle) && rawMeta.obliqueAngle !== 0) {
              txtAttrs.TXT_OBLIQUE = Number(rawMeta.obliqueAngle.toFixed(4));
            }
            if (typeof rawMeta?.textGenFlags === 'number' && Number.isFinite(rawMeta.textGenFlags) && rawMeta.textGenFlags !== 0) {
              txtAttrs.TXT_GEN = rawMeta.textGenFlags;
            }
          } else {
            if (typeof ent.width === 'number' && Number.isFinite(ent.width) && ent.width > 0) {
              txtAttrs.MTEXT_W = Number(ent.width.toFixed(4));
            }
            if (typeof ent.attachmentPoint === 'number' && Number.isFinite(ent.attachmentPoint)) {
              txtAttrs.MTEXT_ATT = ent.attachmentPoint;
            }
            if (typeof ent.drawingDirection === 'number' && Number.isFinite(ent.drawingDirection)) {
              txtAttrs.MTEXT_DIR = ent.drawingDirection;
            }
          }

          // Convert text to point to avoid double rendering in CADCanvas (which labels points)
          addOrUpdatePoint({
            id: `dxf-pt-txt-${now}-${idx}`,
            name: textContent,
            x: tPos.x,
            y: tPos.y,
            ...(tPos.z !== undefined ? { z: tPos.z } : {}),
            layerId,
            ...(color ? { color } : {}),
            isSurveyNode: true,
            attributes: txtAttrs
          });
          break;
        }

        case 'INSERT': {
          const iPos = getEntityPos(ent);
          updateBounds(iPos);
          const insName = ent.name || `BLOCK_${idx + 1}`;
          if (ent.name) referencedBlockNames.add(String(ent.name));
          const insAttrs: Record<string, string | number> = {
            ...attributes,
            origin: 'INSERT',
            blockName: insName,
            TEXTSTRING: insName,
            TEXTHEIGHT: 1,
            ROTATION: typeof ent.rotation === 'number' && Number.isFinite(ent.rotation)
              ? normalizeDegrees(ent.rotation)
              : 0,
            'marker-symbol': 'circle',
            'marker-size': 'medium'
          };
          if (typeof ent.xScale === 'number' && Number.isFinite(ent.xScale)) {
            insAttrs.BLK_SX = Number(ent.xScale.toFixed(4));
          }
          if (typeof ent.yScale === 'number' && Number.isFinite(ent.yScale)) {
            insAttrs.BLK_SY = Number(ent.yScale.toFixed(4));
          }
          addOrUpdatePoint({
            id: `dxf-ins-${now}-${idx}`,
            name: insName,
            x: iPos.x,
            y: iPos.y,
            ...(iPos.z !== undefined ? { z: iPos.z } : {}),
            layerId,
            ...(color ? { color } : {}),
            isSurveyNode: true,
            attributes: insAttrs
          });
          break;
        }

        case 'CIRCLE':
        case 'ARC': {
          const center = getEntityPos(ent);
          const radius = Number(ent.radius || 0);
          if (radius <= 0) break;
          const circlePts: Point2D[] = [];
          const segments = 32;
          const isCircle = ent.type === 'CIRCLE';
          const startRad = isCircle ? 0 : Number(ent.startAngle ?? 0);
          const endRadRaw = isCircle ? Math.PI * 2 : Number(ent.endAngle ?? Math.PI * 2);
          let sweepRad = isCircle
            ? Math.PI * 2
            : (endRadRaw >= startRad ? endRadRaw - startRad : endRadRaw + Math.PI * 2 - startRad);
          if (!isCircle && sweepRad <= 1e-6) {
            sweepRad = Math.PI * 2;
          }
          const deltaRad = sweepRad / segments;
          for (let i = 0; i <= segments; i++) {
            const ang = startRad + i * deltaRad;
            const p: Point2D = {
              x: center.x + Math.cos(ang) * radius,
              y: center.y + Math.sin(ang) * radius,
              ...(center.z !== undefined ? { z: center.z } : {})
            };
            updateBounds(p);
            circlePts.push(p);
          }

          const geomAttrs: Record<string, string | number> = {
            ...attributes,
            CIR_CX: Number(center.x.toFixed(4)),
            CIR_CY: Number(center.y.toFixed(4)),
            CIR_R: Number(radius.toFixed(4))
          };
          if (center.z !== undefined && center.z !== 0) {
            geomAttrs.ELEVATION = Number(center.z.toFixed(4));
          }

          if (isCircle || sweepRad >= Math.PI * 2 - 1e-3) {
            if (circlePts.length >= 2) {
              circlePts[circlePts.length - 1] = { ...circlePts[0] };
            }
            geomAttrs.IS_CLOSED = 1;
            polylines.push({
              id: `dxf-cir-${now}-${idx}`,
              name: `CIRCLE_${idx + 1}`,
              points: circlePts,
              isClosed: true,
              layerId,
              color,
              attributes: geomAttrs
            });
          } else {
            geomAttrs.IS_CLOSED = 0;
            geomAttrs.ARC_SANG = normalizeDegrees(startRad * (180 / Math.PI));
            geomAttrs.ARC_EANG = normalizeDegrees(endRadRaw * (180 / Math.PI));
            polylines.push({
              id: `dxf-arc-${now}-${idx}`,
              name: `ARC_${idx + 1}`,
              points: circlePts,
              isClosed: false,
              layerId,
              color,
              attributes: geomAttrs
            });
          }
          break;
        }
      }
    });
  }

  // 3. Extract referenced BLOCK definitions so INSERT entities preserve symbols in CAD
  const blocks: DxfBlockDef[] = [];
  if (dxf.blocks && typeof dxf.blocks === 'object' && referencedBlockNames.size > 0) {
    Object.values(dxf.blocks).forEach((blk: any) => {
      if (!blk || !blk.name || !referencedBlockNames.has(String(blk.name))) return;
      const convertedEnts: DxfBlockEntity[] = [];
      (blk.entities || []).forEach((be: any) => {
        if (!be || !be.type) return;
        const baseColor = resolveEntityColorHex(be.colorIndex, be.color);
        const common = {
          ...(be.layer ? { layer: String(be.layer) } : {}),
          ...(typeof be.colorIndex === 'number' ? { colorIndex: be.colorIndex } : {}),
          ...(baseColor ? { color: baseColor } : {}),
          ...(be.lineType ? { lineType: String(be.lineType) } : {})
        };
        if (be.type === 'LINE' && be.vertices?.length >= 2) {
          convertedEnts.push({
            type: 'LINE',
            ...common,
            start: { x: Number(be.vertices[0].x ?? 0), y: Number(be.vertices[0].y ?? 0) },
            end: { x: Number(be.vertices[1].x ?? 0), y: Number(be.vertices[1].y ?? 0) }
          });
        } else if ((be.type === 'LWPOLYLINE' || be.type === 'POLYLINE') && Array.isArray(be.vertices) && be.vertices.length >= 2) {
          convertedEnts.push({
            type: 'POLYLINE',
            ...common,
            points: be.vertices.map((v: any) => ({ x: Number(v.x ?? 0), y: Number(v.y ?? 0) })),
            isClosed: !!(be.shape || be.closed),
            ...(typeof be.width === 'number' && be.width > 0 ? { width: be.width } : {})
          });
        } else if (be.type === 'CIRCLE' && be.center && Number(be.radius) > 0) {
          convertedEnts.push({
            type: 'CIRCLE',
            ...common,
            center: { x: Number(be.center.x ?? 0), y: Number(be.center.y ?? 0) },
            radius: Number(be.radius)
          });
        } else if (be.type === 'ARC' && be.center && Number(be.radius) > 0) {
          convertedEnts.push({
            type: 'ARC',
            ...common,
            center: { x: Number(be.center.x ?? 0), y: Number(be.center.y ?? 0) },
            radius: Number(be.radius),
            startAngle: normalizeDegrees(Number(be.startAngle ?? 0) * (180 / Math.PI)),
            endAngle: normalizeDegrees(Number(be.endAngle ?? Math.PI * 2) * (180 / Math.PI))
          });
        } else if (be.type === 'TEXT' && (be.text || be.textString)) {
          const pos = be.startPoint || be.position || { x: 0, y: 0 };
          convertedEnts.push({
            type: 'TEXT',
            ...common,
            center: { x: Number(pos.x ?? 0), y: Number(pos.y ?? 0) },
            text: decodeDxfSpecialText(String(be.text || be.textString || '')),
            height: Number(be.textHeight ?? be.height ?? 1) || 1,
            rotation: typeof be.rotation === 'number' ? normalizeDegrees(be.rotation) : 0
          });
        }
      });
      blocks.push({
        name: String(blk.name),
        ...(blk.position ? { basePoint: { x: Number(blk.position.x ?? 0), y: Number(blk.position.y ?? 0) } } : {}),
        entities: convertedEnts
      });
    });
  }

  // 4. Derive per-layer & drawing-wide CAD defaults so newly added points/lines inherit layer typography & style
  const allTextHeights: number[] = [];
  const allTextStyles: string[] = [];

  Array.from(layersMap.values()).forEach(lay => {
    const layerTextPts = points.filter(
      p => p.layerId === lay.id && (p.attributes?.origin === 'TEXT' || p.attributes?.origin === 'MTEXT')
    );

    if (layerTextPts.length > 0) {
      const heights: number[] = [];
      const styles: string[] = [];
      const explicitAcis: number[] = [];

      layerTextPts.forEach(p => {
        const h = Number(p.attributes?.TEXTHEIGHT);
        if (Number.isFinite(h) && h > 0) {
          const normH = Number(h.toFixed(4));
          heights.push(normH);
          allTextHeights.push(normH);
        }
        const st = p.attributes?.TEXTSTYLE ? String(p.attributes.TEXTSTYLE) : '';
        if (st) {
          styles.push(st);
          allTextStyles.push(st);
        }
        const aci = Number(p.attributes?.DXF_ACI);
        if (Number.isInteger(aci) && aci > 0 && aci < 256) {
          explicitAcis.push(aci);
        }
      });

      const modeH = pickMode(heights);
      if (modeH !== undefined) lay.defaultTextHeight = modeH;

      const modeStyle = pickMode(styles);
      if (modeStyle) lay.defaultTextStyle = modeStyle;

      if (explicitAcis.length > layerTextPts.length / 2) {
        const modeAci = pickMode(explicitAcis);
        if (modeAci !== undefined) {
          lay.defaultTextAci = modeAci;
          const samplePt = layerTextPts.find(p => Number(p.attributes?.DXF_ACI) === modeAci && p.color);
          lay.defaultTextColor = samplePt?.color || dxfColorToHex(modeAci);
        }
      }
    }

    const layerLineEnts = [
      ...lines.filter(l => l.layerId === lay.id),
      ...polylines.filter(pl => pl.layerId === lay.id)
    ];
    if (layerLineEnts.length > 0) {
      const explicitLtypes = layerLineEnts
        .map(e => String(e.attributes?.LINE_TYPE || '').trim())
        .filter(lt => lt && lt.toUpperCase() !== 'BYLAYER' && lt.toUpperCase() !== 'BYBLOCK' && lt.toUpperCase() !== 'CONTINUOUS');
      if (explicitLtypes.length > layerLineEnts.length / 2) {
        const modeLt = pickMode(explicitLtypes);
        if (modeLt) lay.defaultEntityLineType = modeLt;
      }
    }
  });

  const drawingDefaultHeight = pickMode(allTextHeights);
  const drawingDefaultStyle = pickMode(allTextStyles);

  const dxfMeta: DxfDrawingMeta = {
    ...(supplement.styles.length > 0 ? { styles: supplement.styles } : {}),
    ...(lineTypes.length > 0 ? { lineTypes } : {}),
    ...(blocks.length > 0 ? { blocks } : {}),
    ...(drawingDefaultStyle ? { defaultTextStyle: drawingDefaultStyle } : {}),
    ...(drawingDefaultHeight !== undefined ? { defaultTextHeight: drawingDefaultHeight } : {})
  };

  return {
    points,
    lines,
    polylines,
    polygons,
    texts: [], // Explicitly return empty texts to prevent double labeling
    layers: Array.from(layersMap.values()),
    layerName: filename.replace(/\.[^/.]+$/, ''),
    detectedEncoding: enc as 'utf-8' | 'euc-kr',
    dxfMeta,
    bounds: minX !== Infinity ? { minX, minY, maxX, maxY } : undefined
  };
}

function dxfColorToHex(index: number): string {
  // Standard AutoCAD Color Index (ACI) Mapping
  const aci: Record<number, string> = {
    1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#0000ff',
    6: '#ff00ff', 7: '#ffffff', 8: '#808080', 9: '#c0c0c0', 10: '#ff0000'
  };

  if (aci[index]) return aci[index];

  const hue = (index * 137.5) % 360;
  return `hsl(${hue}, 70%, 60%)`;
}
