/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ToolMode = 
  | 'select' 
  | 'pan' 
  | 'polyline' 
  | 'line' 
  | 'rectangle'
  | 'circle'
  | 'ellipse'
  | 'polygon' 
  | 'leader'
  | 'point' 
  | 'measure' 
  | 'text' 
  | 'move'
  | 'rotate'
  | 'offset'
  | 'break'
  | 'trim'
  | 'extend'
  | 'join'
  | 'erase';

export type ViewMode = 'gis' | 'cad';

export interface Point2D {
  x: number; // World CAD X (usually Easting in CAD coordinates, meters)
  y: number; // World CAD Y (usually Northing in CAD coordinates, meters)
  z?: number;
}

export interface CADPoint extends Point2D {
  id: string;
  name: string; // 항목 / TextString / Point Name
  layerId: string;
  color?: string;
  isSurveyNode?: boolean;
  attributes?: Record<string, string | number>;
}

export interface CADLine {
  id: string;
  start: Point2D;
  end: Point2D;
  layerId: string;
  color?: string;
  name?: string;
  attributes?: Record<string, string | number>;
}

export interface CADPolyline {
  id: string;
  points: Point2D[];
  isClosed?: boolean;
  layerId: string;
  color?: string;
  name?: string;
  attributes?: Record<string, string | number>;
}

export interface CADPolygon {
  id: string;
  points: Point2D[];
  layerId: string;
  color?: string;
  name?: string;
  fillOpacity?: number;
  attributes?: Record<string, string | number>;
}

export interface CADText {
  id: string;
  x: number;
  y: number;
  text: string;
  height: number;
  rotation?: number;
  layerId: string;
  color?: string;
  attributes?: Record<string, string | number>;
}

export interface DxfStyleDef {
  name: string;
  flags?: number;
  fixedHeight?: number;
  widthFactor?: number;
  obliqueAngle?: number;
  textGenFlags?: number;
  lastHeight?: number;
  fontFile?: string;
  bigFontFile?: string;
}

export interface DxfLineTypeDef {
  name: string;
  description?: string;
  patternLength?: number;
  pattern?: number[];
}

export interface DxfBlockEntity {
  type: 'LINE' | 'POLYLINE' | 'CIRCLE' | 'ARC' | 'TEXT';
  layer?: string;
  colorIndex?: number;
  color?: string;
  lineType?: string;
  // LINE
  start?: Point2D;
  end?: Point2D;
  // POLYLINE
  points?: Point2D[];
  isClosed?: boolean;
  width?: number;
  // CIRCLE / ARC
  center?: Point2D;
  radius?: number;
  startAngle?: number; // degrees
  endAngle?: number;   // degrees
  // TEXT
  text?: string;
  height?: number;
  rotation?: number;
  styleName?: string;
}

export interface DxfBlockDef {
  name: string;
  basePoint?: Point2D;
  entities: DxfBlockEntity[];
}

export interface DxfDrawingMeta {
  styles?: DxfStyleDef[];
  lineTypes?: DxfLineTypeDef[];
  blocks?: DxfBlockDef[];
  defaultTextStyle?: string;
  defaultTextHeight?: number;
}

export interface CADLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  lineWidth: number;
  isSurveyPointsLayer?: boolean;
  // Preserved DXF CAD properties for round-trip fidelity & new-entity inheritance
  dxfAci?: number;
  dxfLineType?: string;
  defaultTextHeight?: number;
  defaultTextStyle?: string;
  defaultTextAci?: number;
  defaultTextColor?: string;
  defaultEntityLineType?: string;
}

export type SnapType = 'node' | 'endpoint' | 'center' | 'midpoint' | 'intersection' | 'nearest';

export interface SnapPoint {
  point: Point2D;
  type: SnapType;
  sourceId?: string;
  label: string;
}

export interface CoordinateSystem {
  code: string;
  name: string;
  description: string;
  proj4Def: string;
  wktPrj: string;
  isTM: boolean;
}

export interface UnifiedCADData {
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  layers: CADLayer[];
  layerName: string;
  detectedEncoding?: 'utf-8' | 'euc-kr';
  dbfFields?: string[];
  dxfMeta?: DxfDrawingMeta;
  bounds?: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
}

export interface ProjectState {
  version: string;
  name: string;
  crs?: string; // e.g. "EPSG:5186" (Optional, as coordinate system selection was removed)
  isSwappedXY?: boolean; // (Optional, as coordinate system selection was removed)
  layers: CADLayer[];
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  dxfMeta?: DxfDrawingMeta;
}

export interface HistoryStep {
  layers: CADLayer[];
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  description: string;
}

export interface AttributeTemplate {
  id?: number;
  name: string;
  keys: string[];
  createdAt: number;
}
