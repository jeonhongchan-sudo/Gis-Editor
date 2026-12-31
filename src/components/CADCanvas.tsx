/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { Focus, MapPin, Map as MapIcon, X, EyeOff, LocateFixed } from 'lucide-react';
import { COORDINATE_SYSTEMS } from '../utils/projections';
import {
  VWorldMapLayer,
  VWorldMapSnapshot,
  VWorldOverlayConfig,
  VWORLD_LAYERS,
  drawVWorldOverlay,
  getDefaultKoreaCenterWorld,
  lonLatToWorld
} from '../utils/vworldTiles';
import { 
  CADLayer, 
  CADLine, 
  CADPoint, 
  CADPolygon, 
  CADPolyline, 
  CADText, 
  DxfDrawingMeta,
  Point2D, 
  SnapPoint, 
  SnapType, 
  ToolMode,
  ViewMode
} from '../types/cad';
import { buildPointAttributesWithLayerDefaults } from '../utils/layerDefaults';
import { 
  distance2D, 
  findSnapPoint, 
  closestPointOnSegment, 
  getPolylineCenter,
  getPolygonCenter,
  isPointInBox, 
  isLineInOrIntersectBox, 
  isPolylineInOrIntersectBox, 
  BoundingBox2D 
} from '../utils/geometry';
import {
  CADGeometryMutation,
  LinearTargetHit,
  OffsetTargetHit,
  breakEntityAtPoint,
  breakEntityBetweenPoints,
  computeBreakGapPreview,
  computeExtendByDistanceOperation,
  computeExtendToBoundaryOperation,
  computeOffsetOperation,
  computeTrimOperation,
  createCirclePolyline,
  createEllipseByBounds,
  createEllipseByDimensions,
  createLeaderPolyline,
  createRectangleByDimensions,
  createRectanglePolyline,
  findClosestLinearTarget,
  findClosestOffsetTarget,
  moveEntitiesByDelta,
  rotateEntitiesAroundBase,
  rotatePointAroundBase
} from '../utils/cadOperations';
import {
  DEFAULT_LABEL_FONT,
  LabelFontConfig,
  getFontFamilyCss,
  isLightMapBackdrop,
  resolveBackdropColor
} from '../utils/labelFont';
import {
  computeCadCanvasXScale,
  getCadCapHeightScale,
  getCadTextBaselineSegment,
  getCadTextLocalBounds,
  hitTestCadTextWorld,
  resolveCadStyleMetrics,
  resolveCadTextLayout
} from '../utils/cadTextLayout';
import {
  EjLayoutResult,
  EjLeaderTextPlan,
  EjSettings,
  computeEjLeaderAndText,
  computeEjSectionPlan,
  findNearestCorner,
  snapEjCardinalAngleRad
} from '../utils/ejOperations';
import {
  HspLeaderTextPlan,
  HspSettings,
  computeHspLeaderAndText,
  getHspColorOption
} from '../utils/hspOperations';

export type EjWorkflowStep =
  | 'selectPipe'
  | 'leaderStart'
  | 'leaderElbow'
  | 'textDir'
  | 'sectionBase'
  | 'sectionDir';

export interface EjCanvasWorkflowState {
  step: EjWorkflowStep;
  settings: EjSettings;
  layout: EjLayoutResult;
  targetId: string | null;
  targetLength: number;
  pt1: Point2D | null;
  pt2: Point2D | null;
  leaderPlan: EjLeaderTextPlan | null;
  secPt: Point2D | null;
}

export type HspWorkflowStep =
  | 'selectPipe'
  | 'leaderStart'
  | 'leaderElbow'
  | 'textDir';

export interface HspCanvasWorkflowState {
  step: HspWorkflowStep;
  settings: HspSettings;
  targetId: string | null;
  targetLength: number;
  pt1: Point2D | null;
  pt2: Point2D | null;
}

const CANVAS_SANS_FONT = getFontFamilyCss('default');
const CANVAS_MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

interface CADCanvasProps {
  theme?: 'light' | 'dark';
  tool: ToolMode;
  breakMode?: 'split' | 'gap';
  extendMode?: 'distance' | 'boundary';
  extendDistance?: number | null;
  offsetDistance?: number | null;
  offsetTarget?: OffsetTargetHit | null;
  onChangeOffsetTarget?: (target: OffsetTargetHit | null) => void;
  rectDimSpec?: { width: number; height: number; anchor: 'corner' | 'center'; locked: boolean } | null;
  circleDimSpec?: { radius: number; locked: boolean } | null;
  ellipseDimSpec?: { width: number; height: number; anchor: 'corner' | 'center'; locked: boolean } | null;
  leaderSpec?: {
    text: string;
    textHeight: number | null;
    autoSize: boolean;
  } | null;
  pendingLeader?: {
    target: Point2D;
    landing: Point2D;
    textHeight: number;
  } | null;
  onRequestLeaderText?: (draft: {
    target: Point2D;
    landing: Point2D;
    textHeight: number;
  }) => void;
  textSpec?: {
    textHeight: number | null;
    autoSize: boolean;
    rotation: number;
  } | null;
  pendingText?: {
    point: Point2D;
    height: number;
    rotation: number;
    text: string;
  } | null;
  onRequestTextPlacement?: (draft: {
    point: Point2D;
    height: number;
    rotation: number;
  }) => void;
  snapEnabled: boolean;
  layers: CADLayer[];
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  activeLayerId: string;
  selectedEntityId?: string | null;
  selectedEntityIds?: string[];
  multiSelectMode?: boolean;
  onSelectEntities?: (ids: string[]) => void;
  onAddPoint: (point: CADPoint) => void;
  onAddLine: (line: CADLine) => void;
  onAddPolyline: (polyline: CADPolyline) => void;
  onApplyGeometryMutation?: (description: string, mutation: CADGeometryMutation) => void;
  onCursorMove: (world: Point2D | null, snap: SnapPoint | null) => void;
  onLiveMeasurementChange?: (data: { currentSegment: number; totalLength: number; area?: number; pointCount: number }) => void;
  activePoints: Point2D[];
  setActivePoints: React.Dispatch<React.SetStateAction<Point2D[]>>;
  zoomExtentsTrigger?: number | { timestamp: number; targetPoints?: Point2D[] } | null;
  mapConfig: VWorldOverlayConfig;
  onChangeMapConfig: React.Dispatch<React.SetStateAction<VWorldOverlayConfig>>;
  labelFont?: LabelFontConfig;
  onOpenFontPanel?: () => void;
  dxfMeta?: DxfDrawingMeta;
  viewMode?: ViewMode;
  ejWorkflow?: EjCanvasWorkflowState | null;
  onEjCanvasClick?: (world: Point2D, hitEntityId: string | null) => void;
  hspWorkflow?: HspCanvasWorkflowState | null;
  onHspCanvasClick?: (world: Point2D, hitEntityId: string | null) => void;
  pickTextOnly?: boolean;
}

export const CADCanvas: React.FC<CADCanvasProps> = ({
  theme = 'dark',
  tool,
  breakMode = 'split',
  extendMode = 'distance',
  extendDistance = null,
  offsetDistance = null,
  offsetTarget = null,
  onChangeOffsetTarget,
  rectDimSpec = null,
  circleDimSpec = null,
  ellipseDimSpec = null,
  leaderSpec = null,
  pendingLeader = null,
  onRequestLeaderText,
  textSpec = null,
  pendingText = null,
  onRequestTextPlacement,
  snapEnabled,
  layers,
  points,
  lines,
  polylines,
  polygons,
  texts,
  activeLayerId,
  selectedEntityId,
  selectedEntityIds = [],
  multiSelectMode = false,
  onSelectEntities,
  onAddPoint,
  onAddLine,
  onAddPolyline,
  onApplyGeometryMutation,
  onCursorMove,
  onLiveMeasurementChange,
  activePoints,
  setActivePoints,
  zoomExtentsTrigger,
  mapConfig,
  onChangeMapConfig,
  labelFont = DEFAULT_LABEL_FONT,
  onOpenFontPanel,
  dxfMeta,
  viewMode = 'gis',
  ejWorkflow = null,
  onEjCanvasClick,
  hspWorkflow = null,
  onHspCanvasClick,
  pickTextOnly = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenMapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapSnapshotRef = useRef<VWorldMapSnapshot | null>(null);
  const [tileRenderTick, setTileRenderTick] = useState(0);
  const tileRafRef = useRef<number | null>(null);
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const [mapTileError, setMapTileError] = useState(false);
  const mapLoadSuccessCountRef = useRef(0);

  // Pure display-only live GPS tracking (never persisted to IndexedDB)
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [gpsFollow, setGpsFollow] = useState(false);
  const [gpsRaw, setGpsRaw] = useState<{
    lon: number;
    lat: number;
    accuracy: number;
    heading: number | null;
  } | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);
  const gpsFollowRef = useRef(false);
  gpsFollowRef.current = gpsFollow;

  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);
  useEffect(() => {
    let active = true;
    const fontSet = typeof document !== 'undefined' ? (document as any).fonts : null;
    if (fontSet?.ready) {
      fontSet.ready.then(() => {
        if (active) setFontsLoadedTick(t => t + 1);
      }).catch(() => {});
    }
    const handleLoaded = () => {
      if (active) setFontsLoadedTick(t => t + 1);
    };
    fontSet?.addEventListener?.('loadingdone', handleLoaded);
    return () => {
      active = false;
      fontSet?.removeEventListener?.('loadingdone', handleLoaded);
    };
  }, [labelFont.family]);

  // Viewport state: CAD world coordinate at canvas center
  const [view, setView] = useState<{ panX: number; panY: number; zoom: number }>({
    panX: 0,
    panY: 0,
    zoom: 2.0 // pixels per meter
  });

  const [cursorWorld, setCursorWorld] = useState<Point2D | null>(null);
  const [activeSnap, setActiveSnap] = useState<SnapPoint | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [isPinching, setIsPinching] = useState(false);
  const [isWheelZooming, setIsWheelZooming] = useState(false);
  const wheelSettleTimerRef = useRef<number | null>(null);
  const isMapInteracting = isPanning || isPinching || isWheelZooming;
  const viewportSnapshotRef = useRef<{
    canvas: HTMLCanvasElement;
    panX: number;
    panY: number;
    zoom: number;
    width: number;
    height: number;
    dpr: number;
    viewMode: ViewMode;
    theme: 'light' | 'dark';
    points: CADPoint[];
    lines: CADLine[];
    polylines: CADPolyline[];
    polygons: CADPolygon[];
    texts: CADText[];
    layerLookup: Map<string, CADLayer>;
    selectedSet: Set<string>;
    mapConfig: VWorldOverlayConfig;
    labelFont: LabelFontConfig;
    dxfMeta?: DxfDrawingMeta;
    tileRenderTick: number;
    fontsLoadedTick: number;
    gpsWorldPos: { x: number; y: number; accuracy: number; heading: number | null } | null;
  } | null>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null);
  const touchStartRef = useRef<{ dist: number; midX: number; midY: number; panX: number; panY: number; zoom: number } | null>(null);

  // Marquee selection box in screen coordinates
  const [selectionBox, setSelectionBox] = useState<{
    startScreen: { x: number; y: number };
    currentScreen: { x: number; y: number };
  } | null>(null);

  // Pointer down position & timestamp to detect drag vs click
  const pointerDownPosRef = useRef<{
    clientX: number;
    clientY: number;
    screenX: number;
    screenY: number;
    time: number;
    button: number;
  } | null>(null);

  // Spacebar pan toggle
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  // Toast / feedback message when polyline click is not on a node
  const [nodeHintToast, setNodeHintToast] = useState<string | null>(null);
  const hintTimeoutRef = useRef<any>(null);

  // First picked point for 2-point CAD Break (gap mode)
  const [breakFirstHit, setBreakFirstHit] = useState<LinearTargetHit | null>(null);

  useEffect(() => {
    setBreakFirstHit(null);
  }, [tool, breakMode]);

  useEffect(() => {
    return () => {
      if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
      if (tileRafRef.current !== null) cancelAnimationFrame(tileRafRef.current);
      if (wheelSettleTimerRef.current !== null) window.clearTimeout(wheelSettleTimerRef.current);
      if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, []);

  const showNodeHint = useCallback((msg: string) => {
    if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
    setNodeHintToast(msg);
    hintTimeoutRef.current = setTimeout(() => {
      setNodeHintToast(null);
    }, 2400);
  }, []);

  const scheduleTileRedraw = useCallback(() => {
    mapLoadSuccessCountRef.current += 1;
    setMapTileError(false);
    if (tileRafRef.current !== null) return;
    tileRafRef.current = requestAnimationFrame(() => {
      tileRafRef.current = null;
      setTileRenderTick(t => t + 1);
    });
  }, []);

  const handleTileError = useCallback(() => {
    if (mapLoadSuccessCountRef.current === 0) {
      setMapTileError(true);
    }
  }, []);

  const selectMapLayer = useCallback((nextLayer: VWorldMapLayer) => {
    if (nextLayer !== 'off') {
      mapLoadSuccessCountRef.current = 0;
      setMapTileError(false);

      const hasEntities =
        points.length > 0 ||
        lines.length > 0 ||
        polylines.length > 0 ||
        polygons.length > 0 ||
        texts.length > 0;

      if (!hasEntities && Math.abs(view.panX) < 5000 && Math.abs(view.panY) < 5000) {
        const center = getDefaultKoreaCenterWorld(mapConfig.sourceCrs);
        setView({ panX: center.x, panY: center.y, zoom: 0.7 });
        showNodeHint('원점(0,0) 상태여서 서울 중심으로 지도를 표시합니다.');
      } else if (hasEntities && Math.abs(view.panX) < 5000 && Math.abs(view.panY) < 5000) {
        showNodeHint('로컬 상대좌표 도면은 실제 한국 TM 좌표와 위치가 다를 수 있습니다.');
      }
    } else {
      setMapTileError(false);
    }

    onChangeMapConfig(prev => ({ ...prev, layer: nextLayer }));
  }, [points.length, lines.length, polylines.length, polygons.length, texts.length, view.panX, view.panY, mapConfig.sourceCrs, onChangeMapConfig, showNodeHint]);

  const gpsWorldPos = useMemo(() => {
    if (!gpsEnabled || !gpsRaw) return null;
    const pt = lonLatToWorld(gpsRaw.lon, gpsRaw.lat, mapConfig.sourceCrs);
    if (!pt) return null;
    return {
      ...pt,
      accuracy: gpsRaw.accuracy,
      heading: gpsRaw.heading
    };
  }, [gpsEnabled, gpsRaw, mapConfig.sourceCrs]);

  const sourceCrsRef = useRef(mapConfig.sourceCrs);
  sourceCrsRef.current = mapConfig.sourceCrs;

  const stopGpsWatch = useCallback(() => {
    if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsEnabled(false);
    setGpsFollow(false);
    setGpsRaw(null);
  }, []);

  const handleGpsButtonClick = useCallback(() => {
    if (!gpsEnabled) {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        showNodeHint('이 기기/브라우저에서는 GPS 위치 기능을 지원하지 않습니다.');
        return;
      }
      setGpsEnabled(true);
      setGpsFollow(true);
      gpsFollowRef.current = true;
      showNodeHint('내 위치를 찾는 중... (이동 시 파란 점이 따라 움직입니다)');

      gpsWatchIdRef.current = navigator.geolocation.watchPosition(
        pos => {
          const { longitude, latitude, accuracy, heading } = pos.coords;
          const validHeading = typeof heading === 'number' && Number.isFinite(heading) ? heading : null;
          setGpsRaw({
            lon: longitude,
            lat: latitude,
            accuracy: Number.isFinite(accuracy) ? accuracy : 20,
            heading: validHeading
          });

          if (gpsFollowRef.current) {
            const wp = lonLatToWorld(longitude, latitude, sourceCrsRef.current);
            if (wp) {
              setView(prev => ({
                panX: wp.x,
                panY: wp.y,
                zoom: prev.zoom < 0.25 ? 1.5 : prev.zoom
              }));
            }
          }
        },
        err => {
          if (err.code === err.PERMISSION_DENIED) {
            showNodeHint('위치 권한이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해 주세요.');
            stopGpsWatch();
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            showNodeHint('GPS 신호를 수신할 수 없습니다.');
          } else {
            showNodeHint('위치 수신이 지연되고 있습니다. 실외에서 다시 시도해 주세요.');
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 2500,
          timeout: 15000
        }
      );
      return;
    }

    if (!gpsFollow) {
      setGpsFollow(true);
      gpsFollowRef.current = true;
      if (gpsWorldPos) {
        setView(prev => ({
          panX: gpsWorldPos.x,
          panY: gpsWorldPos.y,
          zoom: prev.zoom < 0.25 ? 1.5 : prev.zoom
        }));
      }
      showNodeHint('내 위치 따라가기 켜짐 (한 번 더 누르면 종료)');
      return;
    }

    stopGpsWatch();
    showNodeHint('내 위치 표시를 종료했습니다.');
  }, [gpsEnabled, gpsFollow, gpsWorldPos, showNodeHint, stopGpsWatch]);

  // Listen for Spacebar key to enable pan freely while drawing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      if (e.code === 'Space' && !e.repeat) {
        setIsSpacePressed(true);
      } else if (e.key === 'Escape') {
        setBreakFirstHit(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Quick lookup for layer visibility and color (updated synchronously so render never sees stale map)
  const layerLookup = useMemo(() => {
    const map = new Map<string, CADLayer>();
    layers.forEach(l => map.set(l.id, l));
    return map;
  }, [layers]);
  const layerMap = useRef<Map<string, CADLayer>>(layerLookup);
  layerMap.current = layerLookup;

  // Unified selected entity Set for ultra-fast O(1) checks
  const selectedSet = useMemo(() => {
    const set = new Set<string>();
    if (selectedEntityIds && selectedEntityIds.length > 0) {
      selectedEntityIds.forEach(id => set.add(id));
    } else if (selectedEntityId) {
      set.add(selectedEntityId);
    }
    return set;
  }, [selectedEntityIds, selectedEntityId]);

  // Precomputed CAD-mode text layout & affine matrix coefficients (avoids per-frame attribute parsing & trig)
  type CachedCadTextMeta = {
    text: string;
    height: number;
    textAlign: CanvasTextAlign;
    textBaseline: CanvasTextBaseline;
    xScale: number;
    isSimple: boolean;
    mA: number;
    mB: number;
    mC: number;
    mD: number;
  };

  const activeFontCssMemo = useMemo(() => getFontFamilyCss(labelFont.family), [labelFont.family]);

  const buildCachedCadMeta = (
    text: string,
    attrs: Record<string, string | number> | undefined,
    layer: CADLayer | undefined,
    meta: DxfDrawingMeta | undefined,
    fallbackHeight?: number,
    fallbackRotation?: number
  ): CachedCadTextMeta | null => {
    if (!text || !text.trim()) return null;
    const layout = resolveCadTextLayout(attrs, layer, meta, fallbackHeight, fallbackRotation);
    const effXScale = computeCadCanvasXScale(
      text,
      activeFontCssMemo,
      layout.xScale,
      layout.isShxFont
    );
    const isSimple =
      layout.rotationDeg === 0 &&
      Math.abs(effXScale - 1) < 1e-3 &&
      layout.obliqueDeg === 0;
    if (isSimple) {
      return {
        text,
        height: layout.height,
        textAlign: layout.textAlign,
        textBaseline: layout.textBaseline,
        xScale: effXScale,
        isSimple: true,
        mA: 1,
        mB: 0,
        mC: 0,
        mD: 1
      };
    }
    const theta = (-layout.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const skewX = layout.obliqueDeg ? -Math.tan((layout.obliqueDeg * Math.PI) / 180) : 0;
    const mA = cos * effXScale;
    const mB = sin * effXScale;
    const mC = mA * skewX - sin;
    const mD = mB * skewX + cos;
    return {
      text,
      height: layout.height,
      textAlign: layout.textAlign,
      textBaseline: layout.textBaseline,
      xScale: effXScale,
      isSimple: false,
      mA,
      mB,
      mC,
      mD
    };
  };

  const pointCadMetaCache = useMemo<(CachedCadTextMeta | null)[] | null>(() => {
    if (viewMode !== 'cad') return null;
    const out = new Array<CachedCadTextMeta | null>(points.length);
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      const rawText = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
      out[i] = buildCachedCadMeta(rawText, pt.attributes, layerLookup.get(pt.layerId), dxfMeta);
    }
    return out;
  }, [viewMode, points, layerLookup, dxfMeta, activeFontCssMemo]);

  const textCadMetaCache = useMemo<(CachedCadTextMeta | null)[] | null>(() => {
    if (viewMode !== 'cad') return null;
    const out = new Array<CachedCadTextMeta | null>(texts.length);
    for (let i = 0; i < texts.length; i++) {
      const txt = texts[i];
      out[i] = buildCachedCadMeta(txt.text, txt.attributes, layerLookup.get(txt.layerId), dxfMeta, txt.height, txt.rotation);
    }
    return out;
  }, [viewMode, texts, layerLookup, dxfMeta, activeFontCssMemo]);

  // Coordinate transforms
  const worldToScreen = useCallback((world: Point2D, width: number, height: number) => {
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: cx + (world.x - view.panX) * view.zoom,
      y: cy - (world.y - view.panY) * view.zoom
    };
  }, [view]);

  const screenToWorld = useCallback((screenX: number, screenY: number, width: number, height: number): Point2D => {
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: view.panX + (screenX - cx) / view.zoom,
      y: view.panY - (screenY - cy) / view.zoom
    };
  }, [view]);

  // Stable ref to entities so zoomExtents never causes view jumps on layer change
  const entitiesRef = useRef({ points, lines, polylines, polygons, texts });
  useEffect(() => {
    entitiesRef.current = { points, lines, polylines, polygons, texts };
  }, [points, lines, polylines, polygons, texts]);

  // Zoom to fit all entities or specific target points (Invoked on Z-E button, Z-E shortcut, or file import)
  const zoomExtents = useCallback((targetPoints?: Point2D[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let count = 0;

    const consider = (p: Point2D) => {
      if (typeof p.x !== 'number' || typeof p.y !== 'number' || !isFinite(p.x) || !isFinite(p.y)) return;
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
      count++;
    };

    if (targetPoints && targetPoints.length > 0) {
      targetPoints.forEach(consider);
    } else {
      const { points: curPoints, lines: curLines, polylines: curPls, polygons: curPgs, texts: curTexts } = entitiesRef.current;
      curPoints.forEach(consider);
      curLines.forEach(l => { consider(l.start); consider(l.end); });
      curPls.forEach(pl => pl.points.forEach(consider));
      curPgs.forEach(pg => pg.points.forEach(consider));
      curTexts.forEach(t => consider({ x: t.x, y: t.y }));
    }

    if (count === 0) return;

    const padding = 75; // pixels
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || (canvas.width / dpr) || window.innerWidth;
    const height = canvas.clientHeight || (canvas.height / dpr) || window.innerHeight;

    const worldWidth = maxX - minX;
    const worldHeight = maxY - minY;

    if (!isFinite(worldWidth) || !isFinite(worldHeight) || worldWidth <= 0 || worldHeight <= 0) {
      setView({
        panX: isFinite(minX + maxX) ? (minX + maxX) / 2 : 0,
        panY: isFinite(minY + maxY) ? (minY + maxY) / 2 : 0,
        zoom: Math.max(2.0, viewRef.current?.zoom || 2.0)
      });
      return;
    }

    const zoomX = (width - padding * 2) / worldWidth;
    const zoomY = (height - padding * 2) / worldHeight;
    const newZoom = Math.max(0.0001, Math.min(2000, Math.min(zoomX, zoomY)));

    setView({
      panX: (minX + maxX) / 2,
      panY: (minY + maxY) / 2,
      zoom: newZoom
    });
  }, []);

  // Respond to zoom extents trigger
  useEffect(() => {
    if (zoomExtentsTrigger) {
      if (typeof zoomExtentsTrigger === 'object') {
        zoomExtents(zoomExtentsTrigger.targetPoints);
      } else if (typeof zoomExtentsTrigger === 'number' && zoomExtentsTrigger > 0) {
        zoomExtents();
      }
    }
  }, [zoomExtentsTrigger, zoomExtents]);

  // Update live measurements to parent (only emit when values actually change)
  const onLiveMeasurementChangeRef = useRef(onLiveMeasurementChange);
  onLiveMeasurementChangeRef.current = onLiveMeasurementChange;
  const lastLiveMeasurementRef = useRef<{
    currentSegment: number;
    totalLength: number;
    area?: number;
    pointCount: number;
  } | null>(null);

  useEffect(() => {
    const emit = onLiveMeasurementChangeRef.current;
    if (!emit) return;

    const targetPoint = cursorWorld ? (activeSnap ? activeSnap.point : cursorWorld) : null;

    let nextMeasurement: {
      currentSegment: number;
      totalLength: number;
      area?: number;
      pointCount: number;
    };

    if (tool === 'rectangle' && activePoints.length === 1 && targetPoint) {
      const p1 = activePoints[0];
      const w = Math.abs(targetPoint.x - p1.x);
      const h = Math.abs(targetPoint.y - p1.y);
      nextMeasurement = {
        currentSegment: distance2D(p1, targetPoint),
        totalLength: 2 * (w + h),
        area: w * h,
        pointCount: 1
      };
    } else if (tool === 'circle' && activePoints.length === 1 && targetPoint) {
      const r = distance2D(activePoints[0], targetPoint);
      nextMeasurement = {
        currentSegment: r,
        totalLength: 2 * Math.PI * r,
        area: Math.PI * r * r,
        pointCount: 1
      };
    } else if (tool === 'ellipse' && activePoints.length === 1 && targetPoint) {
      const rx = Math.abs(targetPoint.x - activePoints[0].x) / 2;
      const ry = Math.abs(targetPoint.y - activePoints[0].y) / 2;
      const perimeter = Math.PI * (3 * (rx + ry) - Math.sqrt(Math.max(0, (3 * rx + ry) * (rx + 3 * ry))));
      nextMeasurement = {
        currentSegment: distance2D(activePoints[0], targetPoint),
        totalLength: perimeter,
        area: Math.PI * rx * ry,
        pointCount: 1
      };
    } else {
      let totalLength = 0;
      for (let i = 0; i < activePoints.length - 1; i++) {
        totalLength += distance2D(activePoints[i], activePoints[i + 1]);
      }

      let currentSegment = 0;
      if (activePoints.length > 0 && targetPoint) {
        const activeLast = activePoints[activePoints.length - 1];
        currentSegment = distance2D(activeLast, targetPoint);
      }

      let area = 0;
      if (tool === 'polygon' && activePoints.length >= 2 && targetPoint) {
        const pts = [...activePoints, targetPoint];
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 1) % pts.length;
          area += pts[i].x * pts[j].y;
          area -= pts[j].x * pts[i].y;
        }
        area = Math.abs(area) / 2.0;
      }

      nextMeasurement = {
        currentSegment,
        totalLength: totalLength + (tool !== 'polygon' ? currentSegment : 0),
        area: tool === 'polygon' ? area : undefined,
        pointCount: activePoints.length
      };
    }

    const prev = lastLiveMeasurementRef.current;
    if (
      prev &&
      prev.currentSegment === nextMeasurement.currentSegment &&
      prev.totalLength === nextMeasurement.totalLength &&
      prev.area === nextMeasurement.area &&
      prev.pointCount === nextMeasurement.pointCount
    ) {
      return;
    }

    lastLiveMeasurementRef.current = nextMeasurement;
    emit(nextMeasurement);
  }, [activePoints, cursorWorld, activeSnap, tool]);

  // Live hover previews for Break and Trim CAD tools
  const resolveBreakHit = useCallback((worldPt: Point2D, snapPt?: Point2D | null, onlyId?: string): LinearTargetHit | null => {
    const hitRadius = 24 / view.zoom;
    const baseHit = findClosestLinearTarget(worldPt, hitRadius, lines, polylines, layers, onlyId);
    if (snapPt) {
      const snapTolerance = Math.max(0.05, 10 / view.zoom);
      if (baseHit) {
        const snapOnBase = findClosestLinearTarget(snapPt, snapTolerance, lines, polylines, layers, baseHit.id);
        if (snapOnBase) return snapOnBase;
      } else {
        const snapHit = findClosestLinearTarget(snapPt, snapTolerance, lines, polylines, layers, onlyId);
        if (snapHit) return snapHit;
      }
    }
    return baseHit;
  }, [view.zoom, lines, polylines, layers]);

  const resolveBreakPair = useCallback((
    firstHit: LinearTargetHit,
    worldPt: Point2D,
    snapPt?: Point2D | null
  ): { first: LinearTargetHit; second: LinearTargetHit } | null => {
    const sameEntityHit = resolveBreakHit(worldPt, snapPt, firstHit.id);
    if (sameEntityHit) {
      return { first: firstHit, second: sameEntityHit };
    }
    const anyHit = resolveBreakHit(worldPt, snapPt);
    if (anyHit && anyHit.id !== firstHit.id) {
      const junctionTol = Math.max(0.05, 14 / view.zoom);
      const firstOnSame = findClosestLinearTarget(firstHit.point, junctionTol, lines, polylines, layers, anyHit.id);
      if (firstOnSame) {
        return { first: firstOnSame, second: anyHit };
      }
    }
    return null;
  }, [resolveBreakHit, view.zoom, lines, polylines, layers]);

  const hoveredBreakPair = useMemo(() => {
    if (tool !== 'break' || !cursorWorld) return null;
    if (breakMode === 'gap' && breakFirstHit) {
      return resolveBreakPair(breakFirstHit, cursorWorld, activeSnap?.point);
    }
    const hit = resolveBreakHit(cursorWorld, activeSnap?.point);
    return hit ? { first: hit, second: null as LinearTargetHit | null } : null;
  }, [tool, cursorWorld, activeSnap, breakMode, breakFirstHit, resolveBreakHit, resolveBreakPair]);

  const hoveredBreakHit = hoveredBreakPair?.second || hoveredBreakPair?.first || null;

  const hoveredTrimPreview = useMemo(() => {
    if (tool !== 'trim' || !cursorWorld) return null;
    const hitRadius = 18 / view.zoom;
    const hit = findClosestLinearTarget(cursorWorld, hitRadius, lines, polylines, layers);
    if (!hit) return null;
    return computeTrimOperation(hit, lines, polylines, polygons, layers).preview;
  }, [tool, cursorWorld, view.zoom, lines, polylines, polygons, layers]);

  const hoveredExtendPreview = useMemo(() => {
    if (tool !== 'extend' || !cursorWorld) return null;
    const hitRadius = 18 / view.zoom;
    const hit = findClosestLinearTarget(cursorWorld, hitRadius, lines, polylines, layers);
    if (!hit) return null;
    if (extendMode === 'boundary') {
      return computeExtendToBoundaryOperation(hit, lines, polylines, polygons, layers).preview;
    }
    if (!extendDistance || !isFinite(extendDistance) || extendDistance <= 0) return null;
    return computeExtendByDistanceOperation(hit, extendDistance, lines, polylines, layers).preview;
  }, [tool, cursorWorld, view.zoom, lines, polylines, polygons, layers, extendMode, extendDistance]);

  const hoveredOffsetCandidate = useMemo(() => {
    if (tool !== 'offset' || offsetTarget || !cursorWorld) return null;
    return findClosestOffsetTarget(cursorWorld, 18 / view.zoom, lines, polylines, polygons, layers);
  }, [tool, offsetTarget, cursorWorld, view.zoom, lines, polylines, polygons, layers]);

  const hoveredOffsetPreview = useMemo(() => {
    if (tool !== 'offset' || !offsetTarget || !offsetDistance || !isFinite(offsetDistance) || offsetDistance <= 0) return null;
    const sidePt = activeSnap ? activeSnap.point : cursorWorld;
    if (!sidePt) return null;
    return computeOffsetOperation(offsetTarget, sidePt, offsetDistance, lines, polylines, polygons, layers, activeLayerId).preview;
  }, [tool, offsetTarget, offsetDistance, activeSnap, cursorWorld, lines, polylines, polygons, layers, activeLayerId]);

  // High-performance Spatial Hash Index including texts
  const spatialIndex = useMemo(() => {
    const cellSize = 100; // 100m grid cell
    const cellMap = new Map<string, { 
      points: CADPoint[]; 
      lines: CADLine[]; 
      polylines: CADPolyline[]; 
      polygons: CADPolygon[]; 
      texts: CADText[] 
    }>();

    const getCell = (cx: number, cy: number) => {
      const key = `${cx}:${cy}`;
      let c = cellMap.get(key);
      if (!c) {
        c = { points: [], lines: [], polylines: [], polygons: [], texts: [] };
        cellMap.set(key, c);
      }
      return c;
    };

    // Index points
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const cx = Math.floor(p.x / cellSize);
      const cy = Math.floor(p.y / cellSize);
      getCell(cx, cy).points.push(p);
    }

    // Index lines
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const minCx = Math.floor(Math.min(l.start.x, l.end.x) / cellSize);
      const maxCx = Math.floor(Math.max(l.start.x, l.end.x) / cellSize);
      const minCy = Math.floor(Math.min(l.start.y, l.end.y) / cellSize);
      const maxCy = Math.floor(Math.max(l.start.y, l.end.y) / cellSize);
      if ((maxCx - minCx + 1) * (maxCy - minCy + 1) <= 16) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cy = minCy; cy <= maxCy; cy++) {
            getCell(cx, cy).lines.push(l);
          }
        }
      }
    }

    // Index polylines
    for (let i = 0; i < polylines.length; i++) {
      const pl = polylines[i];
      if (pl.points.length === 0) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let j = 0; j < pl.points.length; j++) {
        const pt = pl.points[j];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      const minCx = Math.floor(minX / cellSize);
      const maxCx = Math.floor(maxX / cellSize);
      const minCy = Math.floor(minY / cellSize);
      const maxCy = Math.floor(maxY / cellSize);
      if ((maxCx - minCx + 1) * (maxCy - minCy + 1) <= 16) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cy = minCy; cy <= maxCy; cy++) {
            getCell(cx, cy).polylines.push(pl);
          }
        }
      } else {
        const centerInfo = getPolylineCenter(pl);
        if (centerInfo) {
          getCell(Math.floor(centerInfo.center.x / cellSize), Math.floor(centerInfo.center.y / cellSize)).polylines.push(pl);
        }
      }
    }

    // Index polygons
    for (let i = 0; i < polygons.length; i++) {
      const pg = polygons[i];
      if (pg.points.length === 0) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let j = 0; j < pg.points.length; j++) {
        const pt = pg.points[j];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      const minCx = Math.floor(minX / cellSize);
      const maxCx = Math.floor(maxX / cellSize);
      const minCy = Math.floor(minY / cellSize);
      const maxCy = Math.floor(maxY / cellSize);
      if ((maxCx - minCx + 1) * (maxCy - minCy + 1) <= 16) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cy = minCy; cy <= maxCy; cy++) {
            getCell(cx, cy).polygons.push(pg);
          }
        }
      } else {
        const centerInfo = getPolygonCenter(pg);
        if (centerInfo) {
          getCell(Math.floor(centerInfo.center.x / cellSize), Math.floor(centerInfo.center.y / cellSize)).polygons.push(pg);
        }
      }
    }

    // Index texts (as nodes)
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      const cx = Math.floor(t.x / cellSize);
      const cy = Math.floor(t.y / cellSize);
      getCell(cx, cy).texts.push(t);
    }

    return { cellMap, cellSize };
  }, [points, lines, polylines, polygons, texts]);

  // Evaluate Snap with Node & Text support
  const evaluateSnap = useCallback((rawWorld: Point2D): { effectiveWorld: Point2D; snap: SnapPoint | null } => {
    if (!snapEnabled) {
      return { effectiveWorld: rawWorld, snap: null };
    }

    const snapRadiusMeters = 24 / view.zoom;
    const { cellMap, cellSize } = spatialIndex;

    const minCx = Math.floor((rawWorld.x - snapRadiusMeters) / cellSize);
    const maxCx = Math.floor((rawWorld.x + snapRadiusMeters) / cellSize);
    const minCy = Math.floor((rawWorld.y - snapRadiusMeters) / cellSize);
    const maxCy = Math.floor((rawWorld.y + snapRadiusMeters) / cellSize);

    const candPoints: CADPoint[] = [];
    const candLines: CADLine[] = [];
    const candPolylines: CADPolyline[] = [];
    const candPolygons: CADPolygon[] = [];
    const candTexts: CADText[] = [];
    const seenLineIds = new Set<string>();
    const seenPlIds = new Set<string>();
    const seenPgIds = new Set<string>();

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const c = cellMap.get(`${cx}:${cy}`);
        if (!c) continue;

        for (let i = 0; i < c.points.length; i++) {
          const pt = c.points[i];
          const l = layerMap.current.get(pt.layerId);
          if (l?.visible !== false) candPoints.push(pt);
        }
        for (let i = 0; i < c.texts.length; i++) {
          const t = c.texts[i];
          const l = layerMap.current.get(t.layerId);
          if (l?.visible !== false) candTexts.push(t);
        }
        for (let i = 0; i < c.lines.length; i++) {
          const ln = c.lines[i];
          if (!seenLineIds.has(ln.id)) {
            seenLineIds.add(ln.id);
            const l = layerMap.current.get(ln.layerId);
            if (l?.visible !== false) candLines.push(ln);
          }
        }
        for (let i = 0; i < c.polylines.length; i++) {
          const pl = c.polylines[i];
          if (!seenPlIds.has(pl.id)) {
            seenPlIds.add(pl.id);
            const l = layerMap.current.get(pl.layerId);
            if (l?.visible !== false) candPolylines.push(pl);
          }
        }
        for (let i = 0; i < c.polygons.length; i++) {
          const pg = c.polygons[i];
          if (!seenPgIds.has(pg.id)) {
            seenPgIds.add(pg.id);
            const l = layerMap.current.get(pg.layerId);
            if (l?.visible !== false) candPolygons.push(pg);
          }
        }
      }
    }

    const snap = findSnapPoint({
      worldCursor: rawWorld,
      worldRadius: snapRadiusMeters,
      points: candPoints,
      lines: candLines,
      polylines: candPolylines,
      polygons: candPolygons,
      texts: candTexts,
      activePoints
    });

    if (snap) {
      if (!activeSnap || activeSnap.point.x !== snap.point.x || activeSnap.point.y !== snap.point.y) {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try { navigator.vibrate(12); } catch { /* ignore */ }
        }
      }
      return { effectiveWorld: snap.point, snap };
    }

    return { effectiveWorld: rawWorld, snap: null };
  }, [snapEnabled, view.zoom, spatialIndex, activePoints, activeSnap]);

  // Pointer Move Handler
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isPanning && panStartRef.current) {
      if (gpsFollowRef.current) setGpsFollow(false);
      const panStart = panStartRef.current;
      const dx = e.clientX - panStart.clientX;
      const dy = e.clientY - panStart.clientY;
      setView(v => ({
        ...v,
        panX: panStart.panX - dx / v.zoom,
        panY: panStart.panY + dy / v.zoom
      }));
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    // Update selection box if drag-selecting
    const isDragSelecting = !ejWorkflow && !hspWorkflow && (tool === 'select' || (tool === 'pan' && e.shiftKey) || selectionBox !== null);
    if (isDragSelecting && pointerDownPosRef.current && pointerDownPosRef.current.button === 0) {
      const dist = Math.hypot(e.clientX - pointerDownPosRef.current.clientX, e.clientY - pointerDownPosRef.current.clientY);
      if (dist > 4) {
        setSelectionBox({
          startScreen: { x: pointerDownPosRef.current.screenX, y: pointerDownPosRef.current.screenY },
          currentScreen: { x: screenX, y: screenY }
        });
      }
      return;
    }

    // Auto-Pan Detection: If primary button is down and moved significantly, switch to pan
    if (pointerDownPosRef.current && pointerDownPosRef.current.button === 0 && !isPanning && !selectionBox) {
      const dist = Math.hypot(e.clientX - pointerDownPosRef.current.clientX, e.clientY - pointerDownPosRef.current.clientY);
      if (dist > 10) {
        setIsPanning(true);
        panStartRef.current = {
          clientX: pointerDownPosRef.current.clientX,
          clientY: pointerDownPosRef.current.clientY,
          panX: view.panX,
          panY: view.panY
        };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        return;
      }
    }

    const rawWorld = screenToWorld(screenX, screenY, rect.width, rect.height);
    const snapRes = evaluateSnap(rawWorld);
    const effectiveWorld = snapRes.effectiveWorld;
    const snap = snapRes.snap;

    setCursorWorld(effectiveWorld);
    setActiveSnap(snap);
    onCursorMove(effectiveWorld, snap);
  };

  // Pointer Down Handler
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Pan with Middle Mouse Button, Pan Tool (without Shift), Spacebar, or secondary touch
    const isShiftBoxSelect = !ejWorkflow && !hspWorkflow && ((tool === 'select') || (tool === 'pan' && e.shiftKey));
    const shouldPan = (e.button === 1 || (!ejWorkflow && !hspWorkflow && tool === 'pan' && !e.shiftKey) || isSpacePressed || (e.pointerType === 'touch' && e.isPrimary === false));

    if (shouldPan) {
      setIsPanning(true);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: view.panX,
        panY: view.panY
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (e.button !== 0) return; // Only primary button for drawing and selecting

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    pointerDownPosRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      screenX,
      screenY,
      time: Date.now(),
      button: e.button
    };

    if (isShiftBoxSelect) {
      setSelectionBox({
        startScreen: { x: screenX, y: screenY },
        currentScreen: { x: screenX, y: screenY }
      });
    }
  };

  const findSingleHitEntityId = useCallback((targetWorld: Point2D, hitRadius: number): string | null => {
    const matchPointHit = (pt: CADPoint): boolean => {
      const l = layerMap.current.get(pt.layerId);
      if (l?.visible === false) return false;
      const labelText = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
      if (pickTextOnly && !labelText.trim()) return false;
      if (distance2D(targetWorld, pt) < hitRadius) return true;
      if (!labelText.trim()) return false;
      if (viewMode === 'cad') {
        const layout = resolveCadTextLayout(pt.attributes, l, dxfMeta);
        if (hitTestCadTextWorld(targetWorld, pt, labelText, layout, view.zoom, 5)) {
          return true;
        }
      } else if (pickTextOnly) {
        const rawPtH = Number(
          pt.attributes?.TEXTHEIGHT ?? pt.attributes?.textheight ?? pt.attributes?.HEIGHT ?? pt.attributes?.height
        );
        const renderPxHeight = Math.max(
          9.5,
          Number.isFinite(rawPtH) && rawPtH > 0 ? rawPtH * view.zoom : labelFont.sizePx
        );
        let estWidthPx = 0;
        for (const ch of labelText) {
          estWidthPx += /[\u3131-\uD79D\u4E00-\u9FFF\u3040-\u30FF]/.test(ch)
            ? renderPxHeight * 0.95
            : renderPxHeight * 0.62;
        }
        estWidthPx = Math.max(14, estWidthPx);
        const rawPtRot = Number(pt.attributes?.ROTATION ?? pt.attributes?.rotation ?? 0);
        const rotDeg = Number.isFinite(rawPtRot) ? rawPtRot : 0;
        const rad = (-rotDeg * Math.PI) / 180;
        const dxPx = (targetWorld.x - pt.x) * view.zoom;
        const dyPx = -(targetWorld.y - pt.y) * view.zoom;
        const lx = dxPx * Math.cos(rad) + dyPx * Math.sin(rad);
        const ly = -dxPx * Math.sin(rad) + dyPx * Math.cos(rad);
        if (lx >= -10 && lx <= estWidthPx + 14 && ly >= -renderPxHeight - 10 && ly <= 10) {
          return true;
        }
      }
      return false;
    };

    if (!pickTextOnly) {
      for (const pt of points) {
        if (matchPointHit(pt)) return pt.id;
      }
    }
    for (const txt of texts) {
      const l = layerMap.current.get(txt.layerId);
      if (l?.visible === false) continue;
      if (distance2D(targetWorld, { x: txt.x, y: txt.y }) < hitRadius) return txt.id;

      if (viewMode === 'cad') {
        const layout = resolveCadTextLayout(txt.attributes, l, dxfMeta, txt.height, txt.rotation);
        if (hitTestCadTextWorld(targetWorld, { x: txt.x, y: txt.y }, txt.text, layout, view.zoom, 5)) {
          return txt.id;
        }
        continue;
      }

      const renderPxHeight = Math.max(9.5, (txt.height || 1) * view.zoom);
      let estWidthPx = 0;
      for (const ch of txt.text || '') {
        estWidthPx += /[\u3131-\uD79D\u4E00-\u9FFF\u3040-\u30FF]/.test(ch)
          ? renderPxHeight * 0.95
          : renderPxHeight * 0.62;
      }
      estWidthPx = Math.max(12, estWidthPx);
      const rad = (-(txt.rotation || 0) * Math.PI) / 180;
      const dxPx = (targetWorld.x - txt.x) * view.zoom;
      const dyPx = -(targetWorld.y - txt.y) * view.zoom;
      const lx = dxPx * Math.cos(rad) + dyPx * Math.sin(rad);
      const ly = -dxPx * Math.sin(rad) + dyPx * Math.cos(rad);
      if (lx >= -6 && lx <= estWidthPx + 10 && ly >= -renderPxHeight - 6 && ly <= 6) {
        return txt.id;
      }
    }
    if (pickTextOnly) {
      for (const pt of points) {
        if (matchPointHit(pt)) return pt.id;
      }
      return null;
    }

    // Check shape center nodes (circles, rectangles, ellipses, arcs, closed polygons)
    let bestCenterId: string | null = null;
    let bestCenterDist = hitRadius;
    let bestCenterSpan = Infinity;
    for (const pl of polylines) {
      const l = layerMap.current.get(pl.layerId);
      if (l?.visible === false) continue;
      const info = getPolylineCenter(pl);
      if (!info) continue;
      const d = distance2D(targetWorld, info.center);
      if (d < hitRadius) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < pl.points.length; i++) {
          const p = pl.points[i];
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        const span = (maxX - minX) * (maxY - minY);
        if (d < bestCenterDist - 1e-4 || (Math.abs(d - bestCenterDist) <= 1e-4 && span < bestCenterSpan)) {
          bestCenterDist = d;
          bestCenterSpan = span;
          bestCenterId = pl.id;
        }
      }
    }
    for (const pg of polygons) {
      const l = layerMap.current.get(pg.layerId);
      if (l?.visible === false) continue;
      const info = getPolygonCenter(pg);
      if (!info) continue;
      const d = distance2D(targetWorld, info.center);
      if (d < hitRadius) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < pg.points.length; i++) {
          const p = pg.points[i];
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        const span = (maxX - minX) * (maxY - minY);
        if (d < bestCenterDist - 1e-4 || (Math.abs(d - bestCenterDist) <= 1e-4 && span < bestCenterSpan)) {
          bestCenterDist = d;
          bestCenterSpan = span;
          bestCenterId = pg.id;
        }
      }
    }
    if (bestCenterId) return bestCenterId;
    for (const pl of polylines) {
      const l = layerMap.current.get(pl.layerId);
      if (l?.visible === false) continue;
      for (let i = 0; i < pl.points.length - 1; i++) {
        const { distance } = closestPointOnSegment(targetWorld, pl.points[i], pl.points[i + 1]);
        if (distance < hitRadius) return pl.id;
      }
      if (pl.isClosed && pl.points.length >= 2) {
        const { distance } = closestPointOnSegment(targetWorld, pl.points[pl.points.length - 1], pl.points[0]);
        if (distance < hitRadius) return pl.id;
      }
      const leaderLabel =
        (typeof pl.attributes?.LEADER_TEXT === 'string' && pl.attributes.LEADER_TEXT) ||
        (typeof pl.attributes?.CALLOUT_TEXT === 'string' && pl.attributes.CALLOUT_TEXT) ||
        '';
      if (leaderLabel && pl.points.length >= 2) {
        if (pl.attributes?.LEADER_TEXT || String(pl.attributes?.CALLOUT_STYLE) === 'leader') {
          const pA = pl.points[pl.points.length - 2];
          const pB = pl.points[pl.points.length - 1];
          const sMinX = Math.min(pA.x, pB.x);
          const sMaxX = Math.max(pA.x, pB.x);
          const shelfY = (pA.y + pB.y) / 2;
          const fh = Number(pl.attributes?.LEADER_FONT_H ?? pl.attributes?.CALLOUT_FONT_H) || 1;
          if (targetWorld.x >= sMinX && targetWorld.x <= sMaxX && targetWorld.y >= shelfY - hitRadius && targetWorld.y <= shelfY + fh * 1.6) {
            return pl.id;
          }
        } else if (pl.isClosed) {
          let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
          for (let i = 0; i < pl.points.length; i++) {
            pMinX = Math.min(pMinX, pl.points[i].x);
            pMinY = Math.min(pMinY, pl.points[i].y);
            pMaxX = Math.max(pMaxX, pl.points[i].x);
            pMaxY = Math.max(pMaxY, pl.points[i].y);
          }
          if (targetWorld.x >= pMinX && targetWorld.x <= pMaxX && targetWorld.y >= pMinY && targetWorld.y <= pMaxY) {
            return pl.id;
          }
        }
      }
    }
    for (const ln of lines) {
      const l = layerMap.current.get(ln.layerId);
      if (l?.visible === false) continue;
      const { distance } = closestPointOnSegment(targetWorld, ln.start, ln.end);
      if (distance < hitRadius) return ln.id;
    }
    for (const pg of polygons) {
      const l = layerMap.current.get(pg.layerId);
      if (l?.visible === false) continue;
      for (let i = 0; i < pg.points.length; i++) {
        const j = (i + 1) % pg.points.length;
        const { distance } = closestPointOnSegment(targetWorld, pg.points[i], pg.points[j]);
        if (distance < hitRadius) return pg.id;
      }
    }
    return null;
  }, [points, texts, polylines, lines, polygons, viewMode, view.zoom, dxfMeta, pickTextOnly, labelFont.sizePx]);

  // Pointer Up Handler - Commits points or selections safely without breaking on pan/zoom
  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
      if (e && e.currentTarget && 'hasPointerCapture' in e.currentTarget) {
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
      }
      return;
    }

    if (!pointerDownPosRef.current || !e) {
      setSelectionBox(null);
      return;
    }

    const down = pointerDownPosRef.current;
    pointerDownPosRef.current = null;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const movedDist = Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY);

    // 0. EJ ELECTRIC CONDUIT WORKFLOW OVERRIDE (must run before select/pan so clicking always picks or places)
    if (ejWorkflow && onEjCanvasClick) {
      setSelectionBox(null);
      if (movedDist > 10) {
        return;
      }
      const targetWorld = screenToWorld(screenX, screenY, rect.width, rect.height);
      const snapRes = evaluateSnap(targetWorld);
      const pickCoord = (pt: Point2D): Point2D => ({ x: pt.x, y: pt.y });
      if (ejWorkflow.step === 'selectPipe') {
        const hit = findClosestLinearTarget(targetWorld, 24 / view.zoom, lines, polylines, layers);
        onEjCanvasClick(pickCoord(snapRes.effectiveWorld), hit ? hit.id : null);
      } else {
        onEjCanvasClick(pickCoord(snapRes.effectiveWorld), null);
      }
      return;
    }

    // 0b. HSP SEWER PIPE WORKFLOW OVERRIDE
    if (hspWorkflow && onHspCanvasClick) {
      setSelectionBox(null);
      if (movedDist > 10) {
        return;
      }
      const targetWorld = screenToWorld(screenX, screenY, rect.width, rect.height);
      const snapRes = evaluateSnap(targetWorld);
      const pickCoord = (pt: Point2D): Point2D => ({ x: pt.x, y: pt.y });
      if (hspWorkflow.step === 'selectPipe') {
        const hit = findClosestLinearTarget(targetWorld, 24 / view.zoom, lines, polylines, layers);
        onHspCanvasClick(pickCoord(snapRes.effectiveWorld), hit ? hit.id : null);
      } else {
        onHspCanvasClick(pickCoord(snapRes.effectiveWorld), null);
      }
      return;
    }

    // 1. SELECT TOOL or Marquee Box Selection
    if (tool === 'select' || (selectionBox && movedDist > 6)) {
      if (selectionBox && movedDist > 6) {
        // Marquee Area Box Selection
        const minSx = Math.min(selectionBox.startScreen.x, selectionBox.currentScreen.x);
        const maxSx = Math.max(selectionBox.startScreen.x, selectionBox.currentScreen.x);
        const minSy = Math.min(selectionBox.startScreen.y, selectionBox.currentScreen.y);
        const maxSy = Math.max(selectionBox.startScreen.y, selectionBox.currentScreen.y);

        const p1 = screenToWorld(minSx, minSy, rect.width, rect.height);
        const p2 = screenToWorld(maxSx, maxSy, rect.width, rect.height);
        const box: BoundingBox2D = {
          minX: Math.min(p1.x, p2.x),
          maxX: Math.max(p1.x, p2.x),
          minY: Math.min(p1.y, p2.y),
          maxY: Math.max(p1.y, p2.y)
        };

        const foundIds: string[] = [];
        points.forEach(p => {
          const l = layerMap.current.get(p.layerId);
          if (l?.visible === false) return;
          const labelText = String(p.attributes?.TEXTSTRING ?? p.name ?? '');
          if (pickTextOnly && !labelText.trim()) return;
          if (isPointInBox(p, box)) {
            foundIds.push(p.id);
            return;
          }
          if (viewMode === 'cad' && labelText.trim()) {
            const layout = resolveCadTextLayout(p.attributes, l, dxfMeta);
            const seg = getCadTextBaselineSegment(p, labelText, layout, view.zoom);
            if (isLineInOrIntersectBox(seg.start, seg.end, box)) {
              foundIds.push(p.id);
            }
          }
        });
        if (!pickTextOnly) {
          lines.forEach(l => {
            const lay = layerMap.current.get(l.layerId);
            if (lay?.visible !== false && isLineInOrIntersectBox(l.start, l.end, box)) foundIds.push(l.id);
          });
          polylines.forEach(pl => {
            const lay = layerMap.current.get(pl.layerId);
            if (lay?.visible !== false && isPolylineInOrIntersectBox(pl.points, box, pl.isClosed)) foundIds.push(pl.id);
          });
          polygons.forEach(pg => {
            const lay = layerMap.current.get(pg.layerId);
            if (lay?.visible !== false && isPolylineInOrIntersectBox(pg.points, box)) foundIds.push(pg.id);
          });
        }
        texts.forEach(t => {
          const lay = layerMap.current.get(t.layerId);
          if (lay?.visible === false) return;
          if (isPointInBox({ x: t.x, y: t.y }, box)) {
            foundIds.push(t.id);
            return;
          }
          if (viewMode === 'cad') {
            const layout = resolveCadTextLayout(t.attributes, lay, dxfMeta, t.height, t.rotation);
            const seg = getCadTextBaselineSegment({ x: t.x, y: t.y }, t.text, layout, view.zoom);
            if (isLineInOrIntersectBox(seg.start, seg.end, box)) {
              foundIds.push(t.id);
            }
            return;
          }
          const worldH = Math.max(9.5 / Math.max(view.zoom, 0.001), t.height || 1);
          const estLenWorld = Math.max(worldH * 0.6, (t.text || '').length * worldH * 0.72);
          const rad = ((t.rotation || 0) * Math.PI) / 180;
          const endPt = { x: t.x + Math.cos(rad) * estLenWorld, y: t.y + Math.sin(rad) * estLenWorld };
          if (isLineInOrIntersectBox({ x: t.x, y: t.y }, endPt, box)) {
            foundIds.push(t.id);
          }
        });

        if (e.shiftKey || multiSelectMode) {
          const combined = Array.from(new Set([...selectedEntityIds, ...foundIds]));
          onSelectEntities?.(combined);
        } else {
          onSelectEntities?.(foundIds);
        }
      } else {
        // Single Click / Tap Selection
        const targetWorld = screenToWorld(screenX, screenY, rect.width, rect.height);
        const hitId = findSingleHitEntityId(targetWorld, 18 / view.zoom);

        if (e.shiftKey || multiSelectMode) {
          if (hitId) {
            const nextList = selectedEntityIds.includes(hitId)
              ? selectedEntityIds.filter(id => id !== hitId)
              : [...selectedEntityIds, hitId];
            onSelectEntities?.(nextList);
          }
        } else {
          onSelectEntities?.(hitId ? [hitId] : []);
        }
      }
      setSelectionBox(null);
      return;
    }

    // If moved > 10px (matches pan threshold), it was a pan or drag gesture, cancel drawing click!
    if (movedDist > 10) {
      return;
    }

    let targetWorld = screenToWorld(screenX, screenY, rect.width, rect.height);
    const snapRes = evaluateSnap(targetWorld);
    const pickCoord = (pt: Point2D): Point2D => ({ x: pt.x, y: pt.y });

    // 2. POLYLINE TOOL: STRICT NODE REQUIREMENT
    // User request: "연속 그리기는 측점(노드)가 있는 곳에서만 적용되게 해줘... 우리 도면은 텍스트가 노드점이 돼..."
    if (tool === 'polyline') {
      if (!snapRes.snap || (snapRes.snap.type !== 'node' && snapRes.snap.type !== 'endpoint' && snapRes.snap.type !== 'center')) {
        showNodeHint('연속선은 측점(노드), 도형 중심점 또는 텍스트 점을 클릭해서 연결해야 합니다.');
        return;
      }

      const ptToAdd = pickCoord(snapRes.snap.point);
      // Prevent consecutive identical points
      if (activePoints.length > 0) {
        const last = activePoints[activePoints.length - 1];
        if (distance2D(last, ptToAdd) < 0.0001) return;
      }
      setActivePoints(prev => [...prev, ptToAdd]);
      return;
    }

    // 3. MEASURE TOOL: MULTI-POINT ACCUMULATION
    if (tool === 'measure') {
      const ptToAdd = pickCoord(snapRes.snap ? snapRes.snap.point : snapRes.effectiveWorld);
      if (activePoints.length > 0) {
        const last = activePoints[activePoints.length - 1];
        if (distance2D(last, ptToAdd) < 0.0001) return;
      }
      setActivePoints(prev => [...prev, ptToAdd]);
      return;
    }

    // 4. POINT TOOL
    if (tool === 'point') {
      const ptName = `측점_${points.length + 1}`;
      const activeLayer = layers.find(l => l.id === activeLayerId);
      const inherited = buildPointAttributesWithLayerDefaults(ptName, activeLayer, dxfMeta);
      onAddPoint({
        id: `point-${Date.now()}`,
        name: ptName,
        x: snapRes.effectiveWorld.x,
        y: snapRes.effectiveWorld.y,
        layerId: activeLayerId,
        ...(inherited.color ? { color: inherited.color } : {}),
        isSurveyNode: false,
        attributes: inherited.attributes
      });
      return;
    }

    // 5. LINE TOOL
    if (tool === 'line') {
      const clickCoord = pickCoord(snapRes.effectiveWorld);
      if (activePoints.length === 0) {
        setActivePoints([clickCoord]);
      } else {
        const start = pickCoord(activePoints[0]);
        onAddLine({
          id: `line-${Date.now()}`,
          start,
          end: clickCoord,
          layerId: activeLayerId
        });
        setActivePoints([]);
      }
      return;
    }

    // 6. RECTANGLE TOOL (2-click corner-to-corner or 1-click locked dimension stamp)
    if (tool === 'rectangle') {
      const clickCoord = pickCoord(snapRes.effectiveWorld);
      if (rectDimSpec?.locked && Math.abs(rectDimSpec.width) > 1e-4 && Math.abs(rectDimSpec.height) > 1e-4) {
        onAddPolyline(
          createRectangleByDimensions(
            clickCoord,
            rectDimSpec.width,
            rectDimSpec.height,
            rectDimSpec.anchor,
            activeLayerId,
            `사각형_${polylines.length + 1}`
          )
        );
        setActivePoints([]);
        return;
      }
      if (activePoints.length === 0) {
        setActivePoints([clickCoord]);
      } else {
        const p1 = pickCoord(activePoints[0]);
        const p2 = clickCoord;
        if (Math.abs(p2.x - p1.x) > 1e-4 && Math.abs(p2.y - p1.y) > 1e-4) {
          onAddPolyline(createRectanglePolyline(p1, p2, activeLayerId, `사각형_${polylines.length + 1}`));
        }
        setActivePoints([]);
      }
      return;
    }

    // 7. CIRCLE TOOL (2-click center-to-radius or 1-click locked dimension stamp)
    if (tool === 'circle') {
      const clickCoord = pickCoord(snapRes.effectiveWorld);
      if (circleDimSpec?.locked && circleDimSpec.radius > 1e-4) {
        onAddPolyline(
          createCirclePolyline(
            clickCoord,
            circleDimSpec.radius,
            activeLayerId,
            64,
            `원_${polylines.length + 1}`
          )
        );
        setActivePoints([]);
        return;
      }
      if (activePoints.length === 0) {
        setActivePoints([clickCoord]);
      } else {
        const center = pickCoord(activePoints[0]);
        const radius = distance2D(center, clickCoord);
        if (radius > 1e-4) {
          onAddPolyline(createCirclePolyline(center, radius, activeLayerId, 64, `원_${polylines.length + 1}`));
        }
        setActivePoints([]);
      }
      return;
    }

    // 7.5 ELLIPSE TOOL (2-click bounding box or 1-click locked dimension stamp -> closed Polyline)
    if (tool === 'ellipse') {
      const clickCoord = pickCoord(snapRes.effectiveWorld);
      if (ellipseDimSpec?.locked && Math.abs(ellipseDimSpec.width) > 1e-4 && Math.abs(ellipseDimSpec.height) > 1e-4) {
        onAddPolyline(
          createEllipseByDimensions(
            clickCoord,
            ellipseDimSpec.width,
            ellipseDimSpec.height,
            ellipseDimSpec.anchor,
            activeLayerId,
            64,
            `타원_${polylines.length + 1}`
          )
        );
        setActivePoints([]);
        return;
      }
      if (activePoints.length === 0) {
        setActivePoints([clickCoord]);
      } else {
        const p1 = pickCoord(activePoints[0]);
        const p2 = clickCoord;
        if (Math.abs(p2.x - p1.x) > 1e-4 && Math.abs(p2.y - p1.y) > 1e-4) {
          onAddPolyline(createEllipseByBounds(p1, p2, activeLayerId, 64, `타원_${polylines.length + 1}`));
        }
        setActivePoints([]);
      }
      return;
    }

    // 8. POLYGON TOOL (Closed Line / Polyline)
    if (tool === 'polygon') {
      setActivePoints(prev => [...prev, pickCoord(snapRes.effectiveWorld)]);
      return;
    }

    // 8.5 LEADER TOOL (Pure Line leader + marker-free text attribute)
    if (tool === 'leader') {
      const clickCoord = pickCoord(snapRes.effectiveWorld);
      if (activePoints.length === 0) {
        setActivePoints([clickCoord]);
        showNodeHint('인출선이 꺾일 지점(글자 위치)을 클릭하세요.');
      } else {
        const targetPt = pickCoord(activePoints[0]);
        const effectiveHeight =
          leaderSpec?.autoSize || !leaderSpec?.textHeight
            ? Math.max(0.05, Number((14 / Math.max(view.zoom, 0.001)).toFixed(2)))
            : leaderSpec.textHeight;
        const presetText = (leaderSpec?.text || '').trim();

        if (presetText) {
          onAddPolyline(
            createLeaderPolyline(targetPt, clickCoord, presetText, effectiveHeight, activeLayerId)
          );
          setActivePoints([]);
        } else if (onRequestLeaderText) {
          onRequestLeaderText({
            target: targetPt,
            landing: clickCoord,
            textHeight: effectiveHeight
          });
          setActivePoints([]);
        } else {
          showNodeHint('상단 입력창에 인출선 글자를 입력해 주세요.');
        }
      }
      return;
    }

    // 8.6 STANDALONE TEXT TOOL (Pick location first -> type text)
    if (tool === 'text') {
      const clickCoord = pickCoord(snapRes.effectiveWorld);
      const effectiveHeight =
        textSpec?.autoSize || !textSpec?.textHeight
          ? Math.max(0.05, Number((14 / Math.max(view.zoom, 0.001)).toFixed(2)))
          : textSpec.textHeight;
      const rotationDeg = textSpec?.rotation ?? 0;
      onRequestTextPlacement?.({
        point: clickCoord,
        height: effectiveHeight,
        rotation: rotationDeg
      });
      return;
    }

    // 9. BREAK TOOL (1-point split or 2-point gap)
    if (tool === 'break') {
      if (breakMode === 'split') {
        const hit =
          resolveBreakHit(snapRes.effectiveWorld, snapRes.snap?.point) ??
          resolveBreakHit(targetWorld, snapRes.snap?.point);
        if (!hit) {
          showNodeHint('끊을 선(단일선/연속선) 위를 클릭하세요.');
          return;
        }
        if (layerMap.current.get(hit.layerId)?.locked) {
          showNodeHint('잠긴 레이어의 객체는 수정할 수 없습니다.');
          return;
        }
        const { mutation, error } = breakEntityAtPoint(hit, lines, polylines);
        if (error || !mutation) {
          showNodeHint(error || '이 위치에서는 선을 끊을 수 없습니다.');
          return;
        }
        onApplyGeometryMutation?.('선 끊기 (Break)', mutation);
        if (mutation.message) showNodeHint(mutation.message);
      } else {
        if (!breakFirstHit) {
          const hit =
            resolveBreakHit(snapRes.effectiveWorld, snapRes.snap?.point) ??
            resolveBreakHit(targetWorld, snapRes.snap?.point);
          if (!hit) {
            showNodeHint('끊을 선(단일선/연속선) 위를 클릭하세요.');
            return;
          }
          if (layerMap.current.get(hit.layerId)?.locked) {
            showNodeHint('잠긴 레이어의 객체는 수정할 수 없습니다.');
            return;
          }
          setBreakFirstHit(hit);
          showNodeHint('같은 선 위에서 두 번째 지점을 클릭하세요.');
        } else {
          const pair =
            resolveBreakPair(breakFirstHit, snapRes.effectiveWorld, snapRes.snap?.point) ??
            resolveBreakPair(breakFirstHit, targetWorld, snapRes.snap?.point);
          if (!pair) {
            showNodeHint('첫 번째 점과 같은 선 위를 클릭하세요. (취소: ESC)');
            return;
          }
          if (layerMap.current.get(pair.second.layerId)?.locked) {
            showNodeHint('잠긴 레이어의 객체는 수정할 수 없습니다.');
            return;
          }
          const { mutation, error } = breakEntityBetweenPoints(pair.first, pair.second, lines, polylines);
          if (error || !mutation) {
            showNodeHint(error || '구간 끊기에 실패했습니다.');
            return;
          }
          setBreakFirstHit(null);
          onApplyGeometryMutation?.('구간 끊기 (Break)', mutation);
          if (mutation.message) showNodeHint(mutation.message);
        }
      }
      return;
    }

    // 10. TRIM TOOL (Quick Trim against all visible cutting edges)
    if (tool === 'trim') {
      const hit = findClosestLinearTarget(targetWorld, 18 / view.zoom, lines, polylines, layers);
      if (!hit) {
        showNodeHint('자르기(Trim)할 선 구간을 클릭하세요.');
        return;
      }
      const { preview, error } = computeTrimOperation(hit, lines, polylines, polygons, layers);
      if (error || !preview) {
        showNodeHint(error || '교차하는 기준 선이 없어 자르기(Trim)할 수 없습니다.');
        return;
      }
      onApplyGeometryMutation?.('선 자르기 (Trim)', preview.mutation);
      return;
    }

    // 10.5 EXTEND TOOL (Extend by typed distance or to boundary edge)
    if (tool === 'extend') {
      const hit = findClosestLinearTarget(targetWorld, 18 / view.zoom, lines, polylines, layers);
      if (!hit) {
        showNodeHint('연장(Extend)할 선의 끝쪽을 클릭하세요.');
        return;
      }
      if (extendMode === 'distance') {
        if (!extendDistance || !isFinite(extendDistance) || extendDistance <= 0) {
          showNodeHint('상단 입력창에 연장할 치수(m)를 0보다 크게 입력해 주세요.');
          return;
        }
        const { preview, error } = computeExtendByDistanceOperation(hit, extendDistance, lines, polylines, layers);
        if (error || !preview) {
          showNodeHint(error || '선을 연장할 수 없습니다.');
          return;
        }
        onApplyGeometryMutation?.('선 치수 연장 (Extend)', preview.mutation);
      } else {
        const { preview, error } = computeExtendToBoundaryOperation(hit, lines, polylines, polygons, layers);
        if (error || !preview) {
          showNodeHint(error || '연장 방향에 닿는 경계 선이 없습니다.');
          return;
        }
        onApplyGeometryMutation?.('선 경계 연장 (Extend)', preview.mutation);
      }
      return;
    }

    // 11. JOIN TOOL (Click lines/polylines to toggle selection for joining)
    if (tool === 'join') {
      const hit = findClosestLinearTarget(targetWorld, 18 / view.zoom, lines, polylines, layers);
      if (!hit) return;
      if (layerMap.current.get(hit.layerId)?.locked) {
        showNodeHint('잠긴 레이어의 객체는 결합할 수 없습니다.');
        return;
      }
      if (hit.kind === 'polyline' && hit.isClosed) {
        showNodeHint('이미 폐합된 도형은 결합할 수 없습니다.');
        return;
      }
      const nextList = selectedEntityIds.includes(hit.id)
        ? selectedEntityIds.filter(id => id !== hit.id)
        : [...selectedEntityIds, hit.id];
      onSelectEntities?.(nextList);
      return;
    }

    // 12. MOVE TOOL (Select entity -> Base point -> Destination point; clicking a shape's center selects & anchors base point)
    if (tool === 'move') {
      if (selectedEntityIds.length === 0) {
        const hitId =
          findSingleHitEntityId(targetWorld, 18 / view.zoom) ||
          (snapRes.snap?.type === 'center' && snapRes.snap.sourceId ? snapRes.snap.sourceId : null);
        if (!hitId) {
          showNodeHint('먼저 이동할 객체(또는 도형 중심점)를 클릭하거나 영역 선택으로 지정하세요.');
          return;
        }
        if (snapRes.snap?.type === 'center' && snapRes.snap.sourceId === hitId) {
          const targetEntity =
            polylines.find(pl => pl.id === hitId) ||
            polygons.find(pg => pg.id === hitId);
          if (targetEntity && layerMap.current.get(targetEntity.layerId)?.locked) {
            onSelectEntities?.([hitId]);
            showNodeHint('잠긴 레이어의 객체는 이동할 수 없습니다.');
            return;
          }
          onSelectEntities?.([hitId]);
          setActivePoints([snapRes.snap.point]);
          showNodeHint('도형 중심을 기준점으로 선택했습니다. 이동할 목표 지점을 클릭하세요.');
          return;
        }
        onSelectEntities?.([hitId]);
        showNodeHint('기준점(도형 중심·꼭짓점·위치)을 클릭하거나 상단에 ΔX/ΔY를 입력하세요.');
        return;
      }

      if (activePoints.length === 0) {
        setActivePoints([snapRes.effectiveWorld]);
        showNodeHint('이동할 목표 지점을 클릭하세요.');
        return;
      }

      const base = activePoints[0];
      const dest = snapRes.effectiveWorld;
      const dx = dest.x - base.x;
      const dy = dest.y - base.y;
      const { mutation, error } = moveEntitiesByDelta(selectedEntityIds, dx, dy, {
        points,
        lines,
        polylines,
        polygons,
        texts,
        layers
      });
      if (error || !mutation) {
        showNodeHint(error || '객체를 이동할 수 없습니다.');
        return;
      }
      onApplyGeometryMutation?.('객체 이동 (Move)', mutation);
      setActivePoints([]);
      if (mutation.message) showNodeHint(mutation.message);
      return;
    }

    // 12b. ROTATE TOOL (Select entity -> Base point -> Angle point; CCW positive)
    if (tool === 'rotate') {
      if (selectedEntityIds.length === 0) {
        const hitId =
          findSingleHitEntityId(targetWorld, 18 / view.zoom) ||
          (snapRes.snap?.type === 'center' && snapRes.snap.sourceId ? snapRes.snap.sourceId : null);
        if (!hitId) {
          showNodeHint('먼저 회전할 객체(또는 문자·도형 중심점)를 클릭하거나 영역 선택으로 지정하세요.');
          return;
        }
        if (snapRes.snap?.type === 'center' && snapRes.snap.sourceId === hitId) {
          const targetEntity =
            polylines.find(pl => pl.id === hitId) ||
            polygons.find(pg => pg.id === hitId);
          if (targetEntity && layerMap.current.get(targetEntity.layerId)?.locked) {
            onSelectEntities?.([hitId]);
            showNodeHint('잠긴 레이어의 객체는 회전할 수 없습니다.');
            return;
          }
          onSelectEntities?.([hitId]);
          setActivePoints([snapRes.snap.point]);
          showNodeHint('도형 중심을 회전 기준점으로 지정했습니다. 회전 방향을 클릭하거나 상단에 각도(°)를 입력하세요.');
          return;
        }
        onSelectEntities?.([hitId]);
        showNodeHint('회전 기준점(문자 위치·도형 중심·꼭짓점)을 클릭하거나 상단에 각도(°)를 입력하세요.');
        return;
      }

      if (activePoints.length === 0) {
        setActivePoints([snapRes.effectiveWorld]);
        showNodeHint('회전할 방향(각도)을 화면에서 클릭하거나 상단에 각도(°)를 입력하세요.');
        return;
      }

      const base = activePoints[0];
      const dest = snapRes.effectiveWorld;
      const dx = dest.x - base.x;
      const dy = dest.y - base.y;
      if (Math.hypot(dx, dy) < 1e-6) {
        showNodeHint('기준점에서 조금 떨어뜨려 회전 방향을 지정하세요.');
        return;
      }
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const { mutation, error } = rotateEntitiesAroundBase(selectedEntityIds, base, angleDeg, {
        points,
        lines,
        polylines,
        polygons,
        texts,
        layers
      });
      if (error || !mutation) {
        showNodeHint(error || '객체를 회전할 수 없습니다.');
        return;
      }
      onApplyGeometryMutation?.('객체 회전 (Rotate)', mutation);
      setActivePoints([]);
      if (mutation.message) showNodeHint(mutation.message);
      return;
    }

    // 13. OFFSET TOOL (Pick line/polyline/polygon -> Pick side to create parallel copy)
    if (tool === 'offset') {
      if (!offsetDistance || !isFinite(offsetDistance) || offsetDistance <= 0) {
        showNodeHint('상단 입력창에 띄울 간격(m)을 0보다 크게 입력해 주세요.');
        return;
      }

      if (!offsetTarget) {
        const hit = findClosestOffsetTarget(targetWorld, 18 / view.zoom, lines, polylines, polygons, layers);
        if (!hit) {
          showNodeHint('간격띄우기할 선, 연속선 또는 폴리곤을 클릭하세요.');
          return;
        }
        onChangeOffsetTarget?.(hit);
        showNodeHint('띄울 방향(좌/우 또는 안/밖)을 화면에서 클릭하세요.');
        return;
      }

      const sidePt = snapRes.snap ? snapRes.snap.point : targetWorld;
      const { preview, error } = computeOffsetOperation(
        offsetTarget,
        sidePt,
        offsetDistance,
        lines,
        polylines,
        polygons,
        layers,
        activeLayerId
      );
      if (error || !preview) {
        showNodeHint(error || '간격띄우기 결과를 생성할 수 없습니다.');
        return;
      }
      onApplyGeometryMutation?.('간격띄우기 (Offset)', preview.mutation);
      onChangeOffsetTarget?.(null);
      if (preview.mutation.message) showNodeHint(preview.mutation.message);
      return;
    }
  };

  // Pointer Cancel / Leave Handler - cleanly resets pan/selection drag without committing a click
  const handlePointerCancelOrLeave = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
      try {
        if (e.currentTarget && 'hasPointerCapture' in e.currentTarget && e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
    pointerDownPosRef.current = null;
    setSelectionBox(null);
  };

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const worldBefore = screenToWorld(mouseX, mouseY, rect.width, rect.height);
    const zoomFactor = e.deltaY < 0 ? 1.2 : 0.833;
    const newZoom = Math.max(0.0001, Math.min(2000, view.zoom * zoomFactor));

    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const newPanX = worldBefore.x - (mouseX - cx) / newZoom;
    const newPanY = worldBefore.y + (mouseY - cy) / newZoom;

    if (!isWheelZooming) setIsWheelZooming(true);
    if (wheelSettleTimerRef.current !== null) {
      window.clearTimeout(wheelSettleTimerRef.current);
    }
    wheelSettleTimerRef.current = window.setTimeout(() => {
      wheelSettleTimerRef.current = null;
      setIsWheelZooming(false);
    }, 120);

    setView({
      panX: newPanX,
      panY: newPanY,
      zoom: newZoom
    });
  };

  // Double click / Tap to finish Polyline or Polygon
  const handleDoubleClick = () => {
    const pickCoord = (p: Point2D): Point2D => ({ x: p.x, y: p.y });

    if (tool === 'polyline' && activePoints.length >= 2) {
      onAddPolyline({
        id: `pl-${Date.now()}`,
        points: activePoints.map(pickCoord),
        isClosed: false,
        layerId: activeLayerId
      });
      setActivePoints([]);
    } else if (tool === 'polygon' && activePoints.length >= 3) {
      onAddPolyline({
        id: `poly-${Date.now()}`,
        name: `다각형_${polylines.length + 1}`,
        points: activePoints.map(pickCoord),
        isClosed: true,
        layerId: activeLayerId
      });
      setActivePoints([]);
    } else if (tool === 'measure') {
      setActivePoints([]);
    }
  };

  const viewRef = useRef(view);
  viewRef.current = view;

  // Mobile Pinch-to-zoom & two-finger pan
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        pointerDownPosRef.current = null; // Cancel single tap drawing
        setSelectionBox(null);
        setIsPinching(true);
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;
        const curView = viewRef.current;
        touchStartRef.current = {
          dist,
          midX,
          midY,
          panX: curView.panX,
          panY: curView.panY,
          zoom: curView.zoom
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const touchStart = touchStartRef.current;
      if (e.touches.length === 2 && touchStart) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const newDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const newMidX = (t1.clientX + t2.clientX) / 2;
        const newMidY = (t1.clientY + t2.clientY) / 2;

        const scale = newDist / (touchStart.dist || 1);
        const targetZoom = Math.max(0.0001, Math.min(2000, touchStart.zoom * scale));

        const dx = newMidX - touchStart.midX;
        const dy = newMidY - touchStart.midY;
        if (gpsFollowRef.current && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
          setGpsFollow(false);
        }

        setView({
          panX: touchStart.panX - dx / targetZoom,
          panY: touchStart.panY + dy / targetZoom,
          zoom: targetZoom
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        touchStartRef.current = null;
        setIsPinching(false);
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd);
    canvas.addEventListener('touchcancel', onTouchEnd);

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  // Screen Resize Observer
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      setViewportSize(prev => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    const canvas = canvasRef.current;
    let observer: ResizeObserver | null = null;
    if (canvas && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => handleResize());
      observer.observe(canvas);
    }

    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (observer) observer.disconnect();
    };
  }, []);

  // Main Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    const sizeChanged = canvas.width !== width * dpr || canvas.height !== height * dpr;
    if (sizeChanged) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    // Fast GPU-composited snapshot blit during pan / pinch / wheel zoom
    if (isMapInteracting && !sizeChanged && !selectionBox && !ejWorkflow && !hspWorkflow) {
      const snap = viewportSnapshotRef.current;
      if (
        snap &&
        snap.width === width &&
        snap.height === height &&
        snap.dpr === dpr &&
        snap.viewMode === viewMode &&
        snap.theme === theme &&
        snap.points === points &&
        snap.lines === lines &&
        snap.polylines === polylines &&
        snap.polygons === polygons &&
        snap.texts === texts &&
        snap.layerLookup === layerLookup &&
        snap.selectedSet === selectedSet &&
        snap.mapConfig === mapConfig &&
        snap.labelFont === labelFont &&
        snap.dxfMeta === dxfMeta &&
        snap.tileRenderTick === tileRenderTick &&
        snap.fontsLoadedTick === fontsLoadedTick &&
        snap.gpsWorldPos === gpsWorldPos
      ) {
        const scale = view.zoom / snap.zoom;
        const dx = (snap.panX - view.panX) * view.zoom + (width / 2) * (1 - scale);
        const dy = (view.panY - snap.panY) * view.zoom + (height / 2) * (1 - scale);
        if (
          scale >= 0.5 &&
          scale <= 2.0 &&
          Math.abs(dx) <= width * 0.4 &&
          Math.abs(dy) <= height * 0.4
        ) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = theme === 'dark' ? '#090d16' : '#f8fafc';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(snap.canvas, dx, dy, snap.width * scale, snap.height * scale);
          ctx.restore();
          return;
        }
      }
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Dark/Light CAD Background
    ctx.fillStyle = theme === 'dark' ? '#090d16' : '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    // 1.5 VWorld WMTS Background Map Overlay (available in both GIS and CAD modes)
    const mapActive = mapConfig.layer !== 'off';
    const isLightBackdrop = isLightMapBackdrop(mapActive ? mapConfig.layer : 'off', theme);
    const adaptColor = (raw: string | undefined, fallback: string) =>
      isLightBackdrop ? resolveBackdropColor(raw, true, fallback, '#0f172a') : (raw || fallback);
    const activeFontCss = getFontFamilyCss(labelFont.family);
    const labelWeight =
      labelFont.styleMode === 'bold-halo'
        ? '600'
        : labelFont.styleMode === 'layer'
          ? '500'
          : '400';
    if (mapActive) {
      if (!offscreenMapCanvasRef.current) {
        offscreenMapCanvasRef.current = document.createElement('canvas');
      }
      drawVWorldOverlay({
        ctx,
        offscreenCanvas: offscreenMapCanvasRef.current,
        snapshotRef: mapSnapshotRef,
        width,
        height,
        dpr,
        view,
        config: mapConfig,
        tileRenderTick,
        isInteracting: isMapInteracting,
        onTileLoaded: scheduleTileRedraw,
        onTileError: handleTileError
      });
    } else {
      mapSnapshotRef.current = null;
    }

    const getScreen = (p: Point2D) => worldToScreen(p, width, height);

    // Viewport Culling Bounds
    const marginMeters = 30 / view.zoom;
    const visMinX = view.panX - (width / 2) / view.zoom - marginMeters;
    const visMaxX = view.panX + (width / 2) / view.zoom + marginMeters;
    const visMinY = view.panY - (height / 2) / view.zoom - marginMeters;
    const visMaxY = view.panY + (height / 2) / view.zoom + marginMeters;

    // 3. Render Polygons
    polygons.forEach(pg => {
      const layer = layerMap.current.get(pg.layerId);
      if (layer && !layer.visible) return;
      if (pg.points.length < 3) return;

      let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
      for (let i = 0; i < pg.points.length; i++) {
        const pt = pg.points[i];
        pMinX = Math.min(pMinX, pt.x);
        pMinY = Math.min(pMinY, pt.y);
        pMaxX = Math.max(pMaxX, pt.x);
        pMaxY = Math.max(pMaxY, pt.y);
      }
      if (pMaxX < visMinX || pMinX > visMaxX || pMaxY < visMinY || pMinY > visMaxY) return;

      const isSelected = selectedSet.has(pg.id);
      const color = isSelected ? '#f59e0b' : adaptColor(pg.color || layer?.color, '#38bdf8');

      ctx.beginPath();
      const first = getScreen(pg.points[0]);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < pg.points.length; i++) {
        const pt = getScreen(pg.points[i]);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      ctx.fillStyle = isSelected ? '#f59e0b33' : (color + '22');
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 3.5 : 2;
      ctx.stroke();

      const pgCenterInfo = getPolygonCenter(pg);
      const showCenterHandle = isSelected || tool === 'move' || tool === 'rotate';

      // Area label
      if (view.zoom > 0.04) {
        const labelWorldCenter = pgCenterInfo ? pgCenterInfo.center : (() => {
          let cx = 0, cy = 0;
          pg.points.forEach(p => { cx += p.x; cy += p.y; });
          return { x: cx / pg.points.length, y: cy / pg.points.length };
        })();
        const screenC = getScreen(labelWorldCenter);
        const labelOffsetY = showCenterHandle ? 16 : 0;

        let area = 0;
        for (let i = 0; i < pg.points.length; i++) {
          const j = (i + 1) % pg.points.length;
          area += pg.points[i].x * pg.points[j].y - pg.points[j].x * pg.points[i].y;
        }
        area = Math.abs(area) / 2.0;

        ctx.font = `${labelWeight} 10px ${activeFontCss}`;
        ctx.textAlign = 'center';
        const areaText = `${area.toFixed(3)}㎡ (${(area / 3.305785).toFixed(3)}평)`;
        if (mapActive || labelFont.styleMode === 'bold-halo') {
          ctx.lineJoin = 'round';
          ctx.lineWidth = labelFont.styleMode === 'bold-halo' ? 2.5 : 1.6;
          ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.9)' : 'rgba(9, 13, 22, 0.8)';
          ctx.strokeText(areaText, screenC.x, screenC.y + labelOffsetY);
        }
        ctx.fillStyle = isSelected
          ? (isLightBackdrop ? '#d97706' : '#fbbf24')
          : (isLightBackdrop ? '#0f172a' : '#f8fafc');
        ctx.fillText(areaText, screenC.x, screenC.y + labelOffsetY);
      }

      if (isSelected) {
        ctx.fillStyle = '#fbbf24';
        pg.points.forEach(p => {
          const sp = getScreen(p);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      if (showCenterHandle && pgCenterInfo) {
        drawCenterNodeGlyph(ctx, getScreen(pgCenterInfo.center), isSelected, tool === 'move' || tool === 'rotate');
      }
    });

    let moveCenterGlyphCount = 0;

    // 4. Render Polylines
    polylines.forEach(pl => {
      const layer = layerMap.current.get(pl.layerId);
      if (layer && !layer.visible) return;
      if (pl.points.length < 2) return;

      let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
      for (let i = 0; i < pl.points.length; i++) {
        const pt = pl.points[i];
        pMinX = Math.min(pMinX, pt.x);
        pMinY = Math.min(pMinY, pt.y);
        pMaxX = Math.max(pMaxX, pt.x);
        pMaxY = Math.max(pMaxY, pt.y);
      }
      if (pMaxX < visMinX || pMinX > visMaxX || pMaxY < visMinY || pMinY > visMaxY) return;

      const isSelected = selectedSet.has(pl.id);
      const color = isSelected ? '#f59e0b' : adaptColor(pl.color || layer?.color, '#38bdf8');

      ctx.beginPath();
      const first = getScreen(pl.points[0]);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < pl.points.length; i++) {
        const pt = getScreen(pl.points[i]);
        ctx.lineTo(pt.x, pt.y);
      }
      if (pl.isClosed) ctx.closePath();

      if (pl.isClosed && String(pl.attributes?.CAD_HATCH || '').toUpperCase() === 'SOLID') {
        ctx.fillStyle = color;
        ctx.fill();
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 4 : (layer?.lineWidth || 2);
      ctx.stroke();

      const leaderFontH = Number(pl.attributes?.LEADER_FONT_H ?? pl.attributes?.CALLOUT_FONT_H);
      const worldFontH = Number.isFinite(leaderFontH) && leaderFontH > 0 ? leaderFontH : 1;

      // Render embedded Leader / legacy Callout text (pure line-based label with ZERO marker dots)
      const embeddedText =
        (typeof pl.attributes?.LEADER_TEXT === 'string' && pl.attributes.LEADER_TEXT.trim()) ||
        (typeof pl.attributes?.CALLOUT_TEXT === 'string' && pl.attributes.CALLOUT_TEXT.trim()) ||
        '';
      if (embeddedText) {
        const pxHeight = worldFontH * view.zoom;
        if (pxHeight >= 1.5) {
          const isLeaderStyle = !!pl.attributes?.LEADER_TEXT || String(pl.attributes?.CALLOUT_STYLE) === 'leader';
          const linesText = embeddedText.split(/\r?\n/);
          const lineStepPx = pxHeight * 1.25;

          ctx.save();
          ctx.font = `${labelWeight} ${pxHeight}px ${activeFontCss}`;
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.9)' : 'rgba(9, 13, 22, 0.85)';
          ctx.lineWidth = labelFont.styleMode === 'bold-halo'
            ? Math.max(1.5, Math.min(3.5, pxHeight * 0.18))
            : Math.max(1.2, Math.min(2.2, pxHeight * 0.12));
          ctx.fillStyle = isSelected
            ? (isLightBackdrop ? '#d97706' : '#fbbf24')
            : (viewMode === 'cad'
              ? adaptColor(pl.color || layer?.color, isLightBackdrop ? '#0f172a' : '#f8fafc')
              : labelFont.styleMode === 'simple'
                ? (isLightBackdrop ? '#1e293b' : '#f1f5f9')
                : adaptColor(pl.color || layer?.color, isLightBackdrop ? '#0f172a' : '#f8fafc'));

          if (isLeaderStyle && pl.points.length >= 2) {
            const pA = pl.points[pl.points.length - 2];
            const pB = pl.points[pl.points.length - 1];
            const shelfMidScreen = getScreen({ x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 });
            ctx.textBaseline = 'bottom';
            const bottomGap = Math.max(2, pxHeight * 0.25);
            for (let li = 0; li < linesText.length; li++) {
              const rowY = shelfMidScreen.y - bottomGap - (linesText.length - 1 - li) * lineStepPx;
              if (mapActive || labelFont.styleMode !== 'simple') {
                ctx.strokeText(linesText[li], shelfMidScreen.x, rowY);
              }
              ctx.fillText(linesText[li], shelfMidScreen.x, rowY);
            }
          } else {
            const centerScreen = getScreen({ x: (pMinX + pMaxX) / 2, y: (pMinY + pMaxY) / 2 });
            ctx.textBaseline = 'middle';
            const startY = centerScreen.y - ((linesText.length - 1) * lineStepPx) / 2;
            for (let li = 0; li < linesText.length; li++) {
              const rowY = startY + li * lineStepPx;
              if (mapActive || labelFont.styleMode !== 'simple') {
                ctx.strokeText(linesText[li], centerScreen.x, rowY);
              }
              ctx.fillText(linesText[li], centerScreen.x, rowY);
            }
          }
          ctx.restore();
        }
      }

      // If selected, highlight vertex nodes + center node; in Move mode also expose shape center nodes
      if (isSelected) {
        ctx.fillStyle = '#fbbf24';
        pl.points.forEach(p => {
          const sp = getScreen(p);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
          ctx.fill();
        });
        const centerInfo = getPolylineCenter(pl);
        if (centerInfo) {
          drawCenterNodeGlyph(ctx, getScreen(centerInfo.center), true, tool === 'move' || tool === 'rotate');
        }
      } else if ((tool === 'move' || tool === 'rotate') && moveCenterGlyphCount < 400) {
        const centerInfo = getPolylineCenter(pl);
        if (centerInfo) {
          moveCenterGlyphCount++;
          drawCenterNodeGlyph(ctx, getScreen(centerInfo.center), false, true);
        }
      }
    });

    // 5. Render Lines
    const linesByLayer = new Map<string, CADLine[]>();
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const minX = Math.min(l.start.x, l.end.x);
      const maxX = Math.max(l.start.x, l.end.x);
      const minY = Math.min(l.start.y, l.end.y);
      const maxY = Math.max(l.start.y, l.end.y);

      if (maxX < visMinX || minX > visMaxX || maxY < visMinY || minY > visMaxY) continue;

      let arr = linesByLayer.get(l.layerId);
      if (!arr) {
        arr = [];
        linesByLayer.set(l.layerId, arr);
      }
      arr.push(l);
    }

    linesByLayer.forEach((layerLines, layerId) => {
      const layer = layerMap.current.get(layerId);
      if (layer && !layer.visible) return;

      for (let i = 0; i < layerLines.length; i++) {
        const l = layerLines[i];
        const isSelected = selectedSet.has(l.id);
        const sp1 = getScreen(l.start);
        const sp2 = getScreen(l.end);

        ctx.beginPath();
        ctx.moveTo(sp1.x, sp1.y);
        ctx.lineTo(sp2.x, sp2.y);
        ctx.strokeStyle = isSelected ? '#f59e0b' : adaptColor(l.color || layer?.color, '#38bdf8');
        ctx.lineWidth = isSelected ? 4 : (layer?.lineWidth || 1.5);
        ctx.stroke();
      }
    });

    // 6. Render Survey Points & Nodes (CAD True-Scale Direct Path vs. QGIS Dynamic Label Collision Avoidance)
    const isCadMode = viewMode === 'cad';

    if (isCadMode) {
      let lastFont = '';
      let lastAlign: CanvasTextAlign | '' = '';
      let lastBaseline: CanvasTextBaseline | '' = '';
      let lastFill = '';
      let isTransformed = false;
      const defaultFill = isLightBackdrop ? '#0f172a' : '#f8fafc';
      const selectedFill = isLightBackdrop ? '#d97706' : '#fbbf24';

      const capHeightScale = getCadCapHeightScale(activeFontCss);

      const drawCadCachedText = (
        sx: number,
        sy: number,
        meta: CachedCadTextMeta,
        pxHeight: number,
        fillColor: string,
        isSelected: boolean
      ) => {
        const fontSpec = `400 ${pxHeight * capHeightScale}px ${activeFontCss}`;
        if (fontSpec !== lastFont) {
          ctx.font = fontSpec;
          lastFont = fontSpec;
        }
        if (meta.textAlign !== lastAlign) {
          ctx.textAlign = meta.textAlign;
          lastAlign = meta.textAlign;
        }
        if (meta.textBaseline !== lastBaseline) {
          ctx.textBaseline = meta.textBaseline;
          lastBaseline = meta.textBaseline;
        }
        if (fillColor !== lastFill) {
          ctx.fillStyle = fillColor;
          lastFill = fillColor;
        }

        if (meta.isSimple) {
          if (isTransformed) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            isTransformed = false;
          }
          ctx.fillText(meta.text, sx, sy);
          if (isSelected) {
            const tw = ctx.measureText(meta.text).width;
            const bounds = getCadTextLocalBounds(tw, pxHeight, meta.textAlign, meta.textBaseline);
            ctx.save();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(
              sx + bounds.minX - 2,
              sy + bounds.minY - 2,
              (bounds.maxX - bounds.minX) + 4,
              (bounds.maxY - bounds.minY) + 4
            );
            ctx.restore();
          }
        } else {
          ctx.setTransform(
            dpr * meta.mA,
            dpr * meta.mB,
            dpr * meta.mC,
            dpr * meta.mD,
            dpr * sx,
            dpr * sy
          );
          isTransformed = true;
          ctx.fillText(meta.text, 0, 0);
          if (isSelected) {
            const tw = ctx.measureText(meta.text).width;
            const bounds = getCadTextLocalBounds(tw, pxHeight, meta.textAlign, meta.textBaseline);
            ctx.save();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.2 / Math.max(meta.xScale, 0.2);
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(
              bounds.minX - 2,
              bounds.minY - 2,
              (bounds.maxX - bounds.minX) + 4,
              (bounds.maxY - bounds.minY) + 4
            );
            ctx.restore();
          }
        }
      };

      const halfW = width * 0.5;
      const halfH = height * 0.5;
      const z = view.zoom;
      const px0 = view.panX;
      const py0 = view.panY;

      // Single pass over points (no visiblePoints array or pointScreenCoords Map allocation in CAD mode)
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        if (pt.x < visMinX || pt.x > visMaxX || pt.y < visMinY || pt.y > visMaxY) continue;
        const layerRef = layerMap.current.get(pt.layerId);
        if (layerRef && !layerRef.visible) continue;

        const isSelected = selectedSet.has(pt.id);
        const sx = halfW + (pt.x - px0) * z;
        const sy = halfH - (pt.y - py0) * z;

        if (isSelected) {
          if (isTransformed) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            isTransformed = false;
          }
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 4, sy - 4, 8, 8);
          ctx.beginPath();
          ctx.moveTo(sx - 7, sy);
          ctx.lineTo(sx + 7, sy);
          ctx.moveTo(sx, sy - 7);
          ctx.lineTo(sx, sy + 7);
          ctx.stroke();
        }

        const meta = pointCadMetaCache ? pointCadMetaCache[i] : null;
        if (!meta) continue;

        const pxHeight = meta.height * z;
        if (pxHeight < 2.2 && !isSelected) continue;
        const drawHeight = isSelected ? Math.max(1.2, pxHeight) : pxHeight;
        const fill = isSelected ? selectedFill : adaptColor(pt.color || layerRef?.color, defaultFill);
        drawCadCachedText(sx, sy, meta, drawHeight, fill, isSelected);
      }

      // 7. Render CAD Text Entities in same cached-state loop
      for (let i = 0; i < texts.length; i++) {
        const txt = texts[i];
        if (txt.x < visMinX || txt.x > visMaxX || txt.y < visMinY || txt.y > visMaxY) continue;
        const tLayer = layerMap.current.get(txt.layerId);
        if (tLayer && !tLayer.visible) continue;

        const isSelected = selectedSet.has(txt.id);
        const meta = textCadMetaCache ? textCadMetaCache[i] : null;
        if (!meta) continue;

        const pxHeight = meta.height * z;
        if (pxHeight < 2.2 && !isSelected) continue;
        const sx = halfW + (txt.x - px0) * z;
        const sy = halfH - (txt.y - py0) * z;

        if (isSelected) {
          if (isTransformed) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            isTransformed = false;
          }
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 4, sy - 4, 8, 8);
        }

        const drawHeight = isSelected ? Math.max(1.2, pxHeight) : pxHeight;
        const fill = isSelected ? selectedFill : adaptColor(txt.color || tLayer?.color, defaultFill);
        drawCadCachedText(sx, sy, meta, drawHeight, fill, isSelected);
      }

      if (isTransformed) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    } else {
      const visiblePoints: CADPoint[] = [];
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        if (pt.x < visMinX || pt.x > visMaxX || pt.y < visMinY || pt.y > visMaxY) continue;
        const layer = layerMap.current.get(pt.layerId);
        if (layer && !layer.visible) continue;
        visiblePoints.push(pt);
      }

      // Step A: Draw point geometry (GIS mode)
      ctx.lineWidth = 1.5;
      const pointScreenCoords = new Map<string, { x: number; y: number }>();

      for (let i = 0; i < visiblePoints.length; i++) {
        const pt = visiblePoints[i];
        const sp = getScreen(pt);
        pointScreenCoords.set(pt.id, sp);
        const isSelected = selectedSet.has(pt.id);

        const layer = layerMap.current.get(pt.layerId);
        const attrs = pt.attributes || {};
        const sizeStr = String(attrs['marker-size'] ?? attrs['marker-siz'] ?? 'medium').trim().toLowerCase();
        const symbolStr = String(attrs['marker-symbol'] ?? attrs['marker-sym'] ?? 'circle').trim().toLowerCase();
        const r = (sizeStr === 'minimum' || sizeStr === 'min' || sizeStr === 'small')
          ? 2.5
          : (sizeStr === 'max' || sizeStr === 'maximum' || sizeStr === 'large')
            ? 6.5
            : 4;

        if (isSelected) {
          // Multi-select glow ring
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r + 4, 0, Math.PI * 2);
          ctx.stroke();
        }

        const ptColor = isSelected ? '#fbbf24' : adaptColor(pt.color || layer?.color, '#ef4444');
        ctx.strokeStyle = ptColor;
        ctx.fillStyle = ptColor;
        ctx.lineWidth = 1.5;

        if (symbolStr === 'circle') {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (symbolStr === 'square') {
          ctx.fillRect(sp.x - r, sp.y - r, r * 2, r * 2);
        } else if (symbolStr === 'triangle') {
          const h = r * 1.25;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y - h);
          ctx.lineTo(sp.x + h * 0.9, sp.y + h * 0.75);
          ctx.lineTo(sp.x - h * 0.9, sp.y + h * 0.75);
          ctx.closePath();
          ctx.fill();
        } else if (symbolStr === 'diamond') {
          const d = r * 1.25;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y - d);
          ctx.lineTo(sp.x + d, sp.y);
          ctx.lineTo(sp.x, sp.y + d);
          ctx.lineTo(sp.x - d, sp.y);
          ctx.closePath();
          ctx.fill();
        } else if (symbolStr === 'cross') {
          const c = r * 1.35;
          ctx.lineWidth = isSelected ? 2.5 : 2;
          ctx.beginPath();
          ctx.moveTo(sp.x - c, sp.y);
          ctx.lineTo(sp.x + c, sp.y);
          ctx.moveTo(sp.x, sp.y - c);
          ctx.lineTo(sp.x, sp.y + c);
          ctx.stroke();
        } else if (symbolStr === 'star') {
          const outerR = r * 1.35;
          const innerR = r * 0.58;
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const rad = k % 2 === 0 ? outerR : innerR;
            const angle = (Math.PI / 5) * k - Math.PI / 2;
            const px = sp.x + Math.cos(angle) * rad;
            const py = sp.y + Math.sin(angle) * rad;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          // Default 'marker': circle + crosshair
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
          ctx.stroke();

          const c = r * 1.45;
          ctx.beginPath();
          ctx.moveTo(sp.x - c, sp.y);
          ctx.lineTo(sp.x + c, sp.y);
          ctx.moveTo(sp.x, sp.y - c);
          ctx.lineTo(sp.x, sp.y + c);
          ctx.stroke();
        }
      }

      // Step B: QGIS Dynamic Label Placement
      const showPointLabels = (visiblePoints.length <= 2500 && view.zoom > 0.0001) || selectedSet.size > 0;
      if (showPointLabels) {
        // Keep track of screen bounding boxes already occupied by points or labels
        interface LabelBox {
          minX: number;
          minY: number;
          maxX: number;
          maxY: number;
        }
        const occupiedBoxes: LabelBox[] = [];

        const getPointRadius = (pt: CADPoint): number => {
          const sizeStr = String(pt.attributes?.['marker-size'] ?? pt.attributes?.['marker-siz'] ?? 'medium').trim().toLowerCase();
          if (sizeStr === 'minimum' || sizeStr === 'min' || sizeStr === 'small') return 2.5;
          if (sizeStr === 'max' || sizeStr === 'maximum' || sizeStr === 'large') return 6.5;
          return 4;
        };

        // Register point centers as small obstacles sized by marker radius to prevent labels from masking nodes
        for (let i = 0; i < visiblePoints.length; i++) {
          const pt = visiblePoints[i];
          const sp = pointScreenCoords.get(pt.id);
          if (sp) {
            const pad = getPointRadius(pt) + 1;
            occupiedBoxes.push({
              minX: sp.x - pad,
              minY: sp.y - pad,
              maxX: sp.x + pad,
              maxY: sp.y + pad
            });
          }
        }

        // Check AABB collision helper
        const checkCollision = (box: LabelBox): boolean => {
          for (let k = 0; k < occupiedBoxes.length; k++) {
            const occ = occupiedBoxes[k];
            if (box.minX < occ.maxX && box.maxX > occ.minX && box.minY < occ.maxY && box.maxY > occ.minY) {
              return true;
            }
          }
          return false;
        };

        // Prioritize selected points first so their labels are never dropped
        const prioritizedPoints = selectedSet.size === 0
          ? visiblePoints
          : [
              ...visiblePoints.filter(p => selectedSet.has(p.id)),
              ...visiblePoints.filter(p => !selectedSet.has(p.id))
            ];

        // Deduplication Map: prevents drawing identical labels at the same spot (common in DXF/SHP with overlapping point/text entities)
        const drawnLabels = new Set<string>();

        for (let i = 0; i < prioritizedPoints.length; i++) {
          const pt = prioritizedPoints[i];
          const sp = pointScreenCoords.get(pt.id);
          if (!sp) continue;

          const isSelected = selectedSet.has(pt.id);
          const layerRef = layerMap.current.get(pt.layerId);
          const labelText = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
          if (!labelText.trim()) continue;

          // Create a unique key for this label at this location (with 2px screen tolerance)
          const labelKey = `${labelText}_${Math.round(sp.x / 2)}_${Math.round(sp.y / 2)}`;
          if (drawnLabels.has(labelKey) && !isSelected) continue;
          drawnLabels.add(labelKey);

          const rawHeight = Number(pt.attributes?.TEXTHEIGHT ?? pt.attributes?.textheight ?? pt.attributes?.HEIGHT ?? pt.attributes?.height);
          const textHeightVal = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 1;
          const r = getPointRadius(pt);

          // Use clean fixed screen size (default 11px simple map label) unless scaleWithZoom is enabled
          const fontPx = labelFont.scaleWithZoom
            ? Math.round(
                Math.min(
                  48,
                  Math.max(
                    Math.min(24, Math.max(8, labelFont.sizePx * textHeightVal)),
                    textHeightVal * view.zoom
                  )
                )
              )
            : labelFont.sizePx;
          const fontSpec = `${labelWeight} ${fontPx}px ${activeFontCss}`;
          ctx.font = fontSpec;

          const tw = ctx.measureText(labelText).width;
          const lh = fontPx;
          const offset = Math.round(r + 3);
          const extOffset = Math.round(r + 11);

          const makeBox = (tx: number, ty: number): LabelBox => ({
            minX: tx - 1,
            minY: ty - lh,
            maxX: tx + tw + 1,
            maxY: ty + 3
          });

          // 8 standard QGIS compass candidate positions + 4 extended offset positions
          const candidates: { tx: number; ty: number; box: LabelBox; isExtended: boolean }[] = [
            { tx: sp.x + offset, ty: sp.y - 3, box: makeBox(sp.x + offset, sp.y - 3), isExtended: false },
            { tx: sp.x + offset, ty: sp.y + lh, box: makeBox(sp.x + offset, sp.y + lh), isExtended: false },
            { tx: sp.x - tw - offset, ty: sp.y - 3, box: makeBox(sp.x - tw - offset, sp.y - 3), isExtended: false },
            { tx: sp.x - tw - offset, ty: sp.y + lh, box: makeBox(sp.x - tw - offset, sp.y + lh), isExtended: false },
            { tx: sp.x - tw / 2, ty: sp.y - offset - 2, box: makeBox(sp.x - tw / 2, sp.y - offset - 2), isExtended: false },
            { tx: sp.x - tw / 2, ty: sp.y + offset + lh, box: makeBox(sp.x - tw / 2, sp.y + offset + lh), isExtended: false },
            { tx: sp.x + offset + 2, ty: sp.y + Math.round(lh * 0.35), box: makeBox(sp.x + offset + 2, sp.y + Math.round(lh * 0.35)), isExtended: false },
            { tx: sp.x - tw - offset - 2, ty: sp.y + Math.round(lh * 0.35), box: makeBox(sp.x - tw - offset - 2, sp.y + Math.round(lh * 0.35)), isExtended: false },
            { tx: sp.x + extOffset, ty: sp.y - Math.max(10, Math.round(lh * 0.8)), box: makeBox(sp.x + extOffset, sp.y - Math.max(10, Math.round(lh * 0.8))), isExtended: true },
            { tx: sp.x + extOffset, ty: sp.y + lh + 8, box: makeBox(sp.x + extOffset, sp.y + lh + 8), isExtended: true },
            { tx: sp.x - tw - extOffset, ty: sp.y - Math.max(10, Math.round(lh * 0.8)), box: makeBox(sp.x - tw - extOffset, sp.y - Math.max(10, Math.round(lh * 0.8))), isExtended: true },
            { tx: sp.x - tw - extOffset, ty: sp.y + lh + 8, box: makeBox(sp.x - tw - extOffset, sp.y + lh + 8), isExtended: true }
          ];

          let chosenCandidate = null;
          for (let c = 0; c < candidates.length; c++) {
            if (!checkCollision(candidates[c].box)) {
              chosenCandidate = candidates[c];
              break;
            }
          }

          if (!chosenCandidate && isSelected) {
            chosenCandidate = candidates[0];
          }

          if (chosenCandidate) {
            occupiedBoxes.push(chosenCandidate.box);

            if (chosenCandidate.isExtended) {
              ctx.save();
              ctx.strokeStyle = isSelected ? '#fbbf2477' : '#94a3b866';
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(sp.x, sp.y);
              const leaderEndX = chosenCandidate.tx < sp.x ? chosenCandidate.tx + tw : chosenCandidate.tx;
              ctx.lineTo(leaderEndX, chosenCandidate.ty - Math.round(lh * 0.3));
              ctx.stroke();
              ctx.restore();
            }

            ctx.save();
            ctx.font = fontSpec;
            ctx.textAlign = 'left';
            ctx.lineJoin = 'round';
            if (labelFont.styleMode === 'bold-halo') {
              ctx.strokeStyle = isLightBackdrop ? '#ffffff' : '#090d16';
              ctx.lineWidth = Math.max(2, Math.min(3.5, fontPx * 0.18));
              ctx.strokeText(labelText, chosenCandidate.tx, chosenCandidate.ty);
              ctx.fillStyle = isSelected
                ? (isLightBackdrop ? '#d97706' : '#fbbf24')
                : adaptColor(pt.color || layerRef?.color, isLightBackdrop ? '#1e293b' : '#e2e8f0');
            } else if (labelFont.styleMode === 'layer') {
              ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.92)' : 'rgba(9, 13, 22, 0.85)';
              ctx.lineWidth = 1.8;
              ctx.strokeText(labelText, chosenCandidate.tx, chosenCandidate.ty);
              ctx.fillStyle = isSelected
                ? (isLightBackdrop ? '#d97706' : '#fbbf24')
                : adaptColor(pt.color || layerRef?.color, isLightBackdrop ? '#1e293b' : '#e2e8f0');
            } else {
              // Simple clean mode (121510 reference look): lightweight regular text + whisper-thin readability halo on maps
              if (mapActive) {
                ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.85)' : 'rgba(9, 13, 22, 0.72)';
                ctx.lineWidth = 1.5;
                ctx.strokeText(labelText, chosenCandidate.tx, chosenCandidate.ty);
              }
              ctx.fillStyle = isSelected
                ? (isLightBackdrop ? '#d97706' : '#fbbf24')
                : (isLightBackdrop ? '#1e293b' : '#f1f5f9');
            }
            ctx.fillText(labelText, chosenCandidate.tx, chosenCandidate.ty);
            ctx.restore();
          }
        }
      }
    }

    // 7. Render Text Entities & Anchor Nodes (GIS mode; CAD mode rendered in Step 6 fast loop)
    if (!isCadMode) for (let i = 0; i < texts.length; i++) {
      const txt = texts[i];
      if (txt.x < visMinX || txt.x > visMaxX || txt.y < visMinY || txt.y > visMaxY) continue;
      const tLayer = layerMap.current.get(txt.layerId);
      if (tLayer && !tLayer.visible) continue;

      const sp = getScreen({ x: txt.x, y: txt.y });
      const isSelected = selectedSet.has(txt.id);

      const pxHeight = txt.height * view.zoom;
      if (pxHeight < 0.2) continue; 
      const renderPxHeight = Math.max(9.5, pxHeight); 

      ctx.fillStyle = isSelected ? '#f59e0b' : adaptColor(txt.color || tLayer?.color, isLightBackdrop ? '#1e293b' : '#ffffff');
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, isSelected ? 3.5 : 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(sp.x, sp.y);
      if (txt.rotation) {
        ctx.rotate((-txt.rotation * Math.PI) / 180);
      }
      ctx.font = `${labelWeight} ${renderPxHeight}px ${activeFontCss}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      if (mapActive || labelFont.styleMode === 'bold-halo') {
        ctx.lineJoin = 'round';
        ctx.lineWidth = labelFont.styleMode === 'bold-halo'
          ? Math.max(1.5, Math.min(3.5, renderPxHeight * 0.18))
          : 1.5;
        ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.88)' : 'rgba(9, 13, 22, 0.78)';
        ctx.strokeText(txt.text, 4, 0);
      }
      ctx.fillStyle = isSelected
        ? (isLightBackdrop ? '#d97706' : '#fbbf24')
        : labelFont.styleMode === 'simple'
          ? (isLightBackdrop ? '#1e293b' : '#f1f5f9')
          : adaptColor(txt.color || tLayer?.color, isLightBackdrop ? '#1e293b' : '#ffffff');
      ctx.fillText(txt.text, 4, 0);

      if (isSelected) {
        const tw = ctx.measureText(txt.text).width;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(2, -renderPxHeight, tw + 4, renderPxHeight + 2);
      }
      ctx.restore();
    }

    // 7.5 Locked-Dimension Shape Stamp Previews (before 1st click)
    const effectivePreviewCursor = activeSnap ? activeSnap.point : cursorWorld;
    if (activePoints.length === 0 && effectivePreviewCursor) {
      if (tool === 'rectangle' && rectDimSpec?.locked && Math.abs(rectDimSpec.width) > 1e-4 && Math.abs(rectDimSpec.height) > 1e-4) {
        const previewPoly = createRectangleByDimensions(
          effectivePreviewCursor,
          rectDimSpec.width,
          rectDimSpec.height,
          rectDimSpec.anchor,
          activeLayerId
        );
        const sPts = previewPoly.points.map(getScreen);
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(sPts[0].x, sPts[0].y);
        for (let i = 1; i < sPts.length; i++) ctx.lineTo(sPts[i].x, sPts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        const sc = getScreen(effectivePreviewCursor);
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const label = `${Math.abs(rectDimSpec.width).toFixed(2)}m × ${Math.abs(rectDimSpec.height).toFixed(2)}m (치수고정)`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sc.x + 12, sc.y - 24, tw + 12, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sc.x + 18, sc.y - 14);
        ctx.restore();
      } else if (tool === 'circle' && circleDimSpec?.locked && circleDimSpec.radius > 1e-4) {
        const sc = getScreen(effectivePreviewCursor);
        const radiusPx = circleDimSpec.radius * view.zoom;
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, radiusPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const label = `R = ${circleDimSpec.radius.toFixed(3)}m (D = ${(circleDimSpec.radius * 2).toFixed(3)}m · 고정)`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sc.x + 12, sc.y - 24, tw + 12, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sc.x + 18, sc.y - 14);
        ctx.restore();
      } else if (tool === 'ellipse' && ellipseDimSpec?.locked && Math.abs(ellipseDimSpec.width) > 1e-4 && Math.abs(ellipseDimSpec.height) > 1e-4) {
        const previewPoly = createEllipseByDimensions(
          effectivePreviewCursor,
          ellipseDimSpec.width,
          ellipseDimSpec.height,
          ellipseDimSpec.anchor,
          activeLayerId,
          64
        );
        const sPts = previewPoly.points.map(getScreen);
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(sPts[0].x, sPts[0].y);
        for (let i = 1; i < sPts.length; i++) ctx.lineTo(sPts[i].x, sPts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        const sc = getScreen(effectivePreviewCursor);
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const label = `타원 ${Math.abs(ellipseDimSpec.width).toFixed(2)}m × ${Math.abs(ellipseDimSpec.height).toFixed(2)}m (고정)`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sc.x + 12, sc.y - 24, tw + 12, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sc.x + 18, sc.y - 14);
        ctx.restore();
      } else if (tool === 'text' && !pendingText) {
        const sc = getScreen(effectivePreviewCursor);
        const effH =
          textSpec?.autoSize || !textSpec?.textHeight
            ? Math.max(0.05, Number((14 / Math.max(view.zoom, 0.001)).toFixed(2)))
            : textSpec.textHeight;
        const pxH = Math.max(9.5, effH * view.zoom);
        const rotDeg = textSpec?.rotation ?? 0;

        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sc.x - 6, sc.y);
        ctx.lineTo(sc.x + 6, sc.y);
        ctx.moveTo(sc.x, sc.y - 6);
        ctx.lineTo(sc.x, sc.y + 6);
        ctx.stroke();

        ctx.translate(sc.x, sc.y);
        if (rotDeg) ctx.rotate((-rotDeg * Math.PI) / 180);
        ctx.font = `${labelWeight} ${pxH}px ${activeFontCss}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.fillText('문자 위치', 5, -2);
        ctx.restore();
      }
    }

    // 7.8 Pending Leader Draft Preview (while post-draw text input popup is open)
    if (pendingLeader) {
      const textStr = (leaderSpec?.text || '').trim() || '글자 입력...';
      const draftPl = createLeaderPolyline(
        pendingLeader.target,
        pendingLeader.landing,
        textStr,
        pendingLeader.textHeight,
        activeLayerId
      );
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      const p0 = getScreen(draftPl.points[0]);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < draftPl.points.length; i++) {
        const ps = getScreen(draftPl.points[i]);
        ctx.lineTo(ps.x, ps.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const pxH = pendingLeader.textHeight * view.zoom;
      if (pxH >= 2 && draftPl.points.length >= 3) {
        const pA = draftPl.points[1];
        const pB = draftPl.points[2];
        const midS = getScreen({ x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 });
        ctx.font = `${labelWeight} ${pxH}px ${activeFontCss}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(textStr, midS.x, midS.y - Math.max(2, pxH * 0.25));
      }
      ctx.restore();
    }

    // 7.9 Pending Standalone Text Draft Preview (while post-pick input popup is open)
    if (pendingText) {
      const sp = getScreen(pendingText.point);
      const pxH = Math.max(9.5, pendingText.height * view.zoom);
      const previewStr = pendingText.text.trim() || '문자 입력...';

      ctx.save();
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.translate(sp.x, sp.y);
      if (pendingText.rotation) {
        ctx.rotate((-pendingText.rotation * Math.PI) / 180);
      }
      ctx.font = `${labelWeight} ${pxH}px ${activeFontCss}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const tw = ctx.measureText(previewStr).width;

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(2, -pxH - 2, tw + 8, pxH + 4);
      ctx.setLineDash([]);

      ctx.fillStyle = pendingText.text.trim() ? '#38bdf8' : 'rgba(56, 189, 248, 0.72)';
      ctx.fillText(previewStr, 4, 0);
      ctx.restore();
    }

    // 8. Render Active Drawing / Multi-Point Measuring Path / Move Ghost Preview
    if (activePoints.length > 0) {
      if (tool === 'move') {
        const base = activePoints[0];
        const sBase = getScreen(base);
        const target = effectivePreviewCursor;
        ctx.save();

        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sBase.x, sBase.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (target && selectedSet.size > 0) {
          const dx = target.x - base.x;
          const dy = target.y - base.y;
          const sDest = getScreen(target);

          // Ghost preview of translated selected entities
          ctx.strokeStyle = '#38bdf8';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 4]);

          for (const pt of points) {
            if (!selectedSet.has(pt.id)) continue;
            const sp = getScreen({ x: pt.x + dx, y: pt.y + dy });
            if (isCadMode) {
              ctx.save();
              ctx.setLineDash([]);
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 1.3;
              ctx.strokeRect(sp.x - 3.5, sp.y - 3.5, 7, 7);
              ctx.restore();

              const labelText = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
              if (labelText.trim()) {
                const l = layerMap.current.get(pt.layerId);
                const layout = resolveCadTextLayout(pt.attributes, l, dxfMeta);
                const pxH = Math.max(1.2, layout.height * view.zoom);
                ctx.save();
                ctx.translate(sp.x, sp.y);
                if (layout.rotationDeg) ctx.rotate((-layout.rotationDeg * Math.PI) / 180);
                if (layout.xScale !== 1) ctx.scale(layout.xScale, 1);
                if (layout.obliqueDeg) {
                  ctx.transform(1, 0, -Math.tan((layout.obliqueDeg * Math.PI) / 180), 1, 0, 0);
                }
                ctx.font = `400 ${pxH}px ${activeFontCss}`;
                ctx.textAlign = layout.textAlign;
                ctx.textBaseline = layout.textBaseline;
                ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
                ctx.fillText(labelText, 0, 0);
                ctx.restore();
              }
            } else {
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }
          for (const ln of lines) {
            if (!selectedSet.has(ln.id)) continue;
            const sp1 = getScreen({ x: ln.start.x + dx, y: ln.start.y + dy });
            const sp2 = getScreen({ x: ln.end.x + dx, y: ln.end.y + dy });
            ctx.beginPath();
            ctx.moveTo(sp1.x, sp1.y);
            ctx.lineTo(sp2.x, sp2.y);
            ctx.stroke();
          }
          for (const pl of polylines) {
            if (!selectedSet.has(pl.id) || pl.points.length < 2) continue;
            ctx.beginPath();
            const p0 = getScreen({ x: pl.points[0].x + dx, y: pl.points[0].y + dy });
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < pl.points.length; i++) {
              const pi = getScreen({ x: pl.points[i].x + dx, y: pl.points[i].y + dy });
              ctx.lineTo(pi.x, pi.y);
            }
            if (pl.isClosed) ctx.closePath();
            ctx.stroke();

            const centerInfo = getPolylineCenter(pl);
            if (centerInfo) {
              const gc = getScreen({ x: centerInfo.center.x + dx, y: centerInfo.center.y + dy });
              ctx.save();
              ctx.setLineDash([]);
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(gc.x, gc.y, 4.5, 0, Math.PI * 2);
              ctx.moveTo(gc.x - 6, gc.y);
              ctx.lineTo(gc.x + 6, gc.y);
              ctx.moveTo(gc.x, gc.y - 6);
              ctx.lineTo(gc.x, gc.y + 6);
              ctx.stroke();
              ctx.restore();
            }
          }
          for (const pg of polygons) {
            if (!selectedSet.has(pg.id) || pg.points.length < 3) continue;
            ctx.beginPath();
            const p0 = getScreen({ x: pg.points[0].x + dx, y: pg.points[0].y + dy });
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < pg.points.length; i++) {
              const pi = getScreen({ x: pg.points[i].x + dx, y: pg.points[i].y + dy });
              ctx.lineTo(pi.x, pi.y);
            }
            ctx.closePath();
            ctx.stroke();

            const centerInfo = getPolygonCenter(pg);
            if (centerInfo) {
              const gc = getScreen({ x: centerInfo.center.x + dx, y: centerInfo.center.y + dy });
              ctx.save();
              ctx.setLineDash([]);
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(gc.x, gc.y, 4.5, 0, Math.PI * 2);
              ctx.moveTo(gc.x - 6, gc.y);
              ctx.lineTo(gc.x + 6, gc.y);
              ctx.moveTo(gc.x, gc.y - 6);
              ctx.lineTo(gc.x, gc.y + 6);
              ctx.stroke();
              ctx.restore();
            }
          }
          for (const t of texts) {
            if (!selectedSet.has(t.id)) continue;
            const sp = getScreen({ x: t.x + dx, y: t.y + dy });
            if (isCadMode) {
              ctx.save();
              ctx.setLineDash([]);
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 1.3;
              ctx.strokeRect(sp.x - 3.5, sp.y - 3.5, 7, 7);
              ctx.restore();

              const l = layerMap.current.get(t.layerId);
              const layout = resolveCadTextLayout(t.attributes, l, dxfMeta, t.height, t.rotation);
              const pxH = Math.max(1.2, layout.height * view.zoom);
              ctx.save();
              ctx.translate(sp.x, sp.y);
              if (layout.rotationDeg) ctx.rotate((-layout.rotationDeg * Math.PI) / 180);
              if (layout.xScale !== 1) ctx.scale(layout.xScale, 1);
              if (layout.obliqueDeg) {
                ctx.transform(1, 0, -Math.tan((layout.obliqueDeg * Math.PI) / 180), 1, 0, 0);
              }
              ctx.font = `400 ${pxH}px ${activeFontCss}`;
              ctx.textAlign = layout.textAlign;
              ctx.textBaseline = layout.textBaseline;
              ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
              ctx.fillText(t.text, 0, 0);
              ctx.restore();
            } else {
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              const pxH = Math.max(9.5, t.height * view.zoom);
              ctx.save();
              ctx.translate(sp.x, sp.y);
              if (t.rotation) ctx.rotate((-t.rotation * Math.PI) / 180);
              ctx.font = `${labelWeight} ${pxH}px ${activeFontCss}`;
              ctx.textAlign = 'left';
              ctx.textBaseline = 'bottom';
              ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
              ctx.fillText(t.text, 4, 0);
              ctx.restore();
            }
          }

          // Vector guide line from base to target
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(sBase.x, sBase.y);
          ctx.lineTo(sDest.x, sDest.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(sDest.x, sDest.y, 4.5, 0, Math.PI * 2);
          ctx.fill();

          const distM = Math.hypot(dx, dy);
          const label = `ΔX ${dx >= 0 ? '+' : ''}${dx.toFixed(3)}m · ΔY ${dy >= 0 ? '+' : ''}${dy.toFixed(3)}m (${distM.toFixed(3)}m)`;
          ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(sDest.x + 12, sDest.y - 24, tw + 12, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, sDest.x + 18, sDest.y - 14);
        }
        ctx.restore();
      } else if (tool === 'rotate') {
        const base = activePoints[0];
        const sBase = getScreen(base);
        const target = effectivePreviewCursor;
        ctx.save();

        // Base pivot marker
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sBase.x, sBase.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (target && selectedSet.size > 0) {
          const dx = target.x - base.x;
          const dy = target.y - base.y;
          const distM = Math.hypot(dx, dy);
          if (distM > 1e-6) {
            const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
            const sDest = getScreen(target);

            // Ghost preview of rotated selected entities
            ctx.strokeStyle = '#38bdf8';
            ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([5, 4]);

            for (const pt of points) {
              if (!selectedSet.has(pt.id)) continue;
              const rp = rotatePointAroundBase(pt, base, angleDeg);
              const sp = getScreen(rp);
              if (isCadMode) {
                ctx.save();
                ctx.setLineDash([]);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 1.3;
                ctx.strokeRect(sp.x - 3.5, sp.y - 3.5, 7, 7);
                ctx.restore();

                const labelText = String(pt.attributes?.TEXTSTRING ?? pt.name ?? '');
                if (labelText.trim()) {
                  const l = layerMap.current.get(pt.layerId);
                  const layout = resolveCadTextLayout(pt.attributes, l, dxfMeta);
                  const nextRot = layout.rotationDeg + angleDeg;
                  const pxH = Math.max(1.2, layout.height * view.zoom);
                  ctx.save();
                  ctx.translate(sp.x, sp.y);
                  if (nextRot) ctx.rotate((-nextRot * Math.PI) / 180);
                  if (layout.xScale !== 1) ctx.scale(layout.xScale, 1);
                  if (layout.obliqueDeg) {
                    ctx.transform(1, 0, -Math.tan((layout.obliqueDeg * Math.PI) / 180), 1, 0, 0);
                  }
                  ctx.font = `400 ${pxH}px ${activeFontCss}`;
                  ctx.textAlign = layout.textAlign;
                  ctx.textBaseline = layout.textBaseline;
                  ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
                  ctx.fillText(labelText, 0, 0);
                  ctx.restore();
                }
              } else {
                ctx.beginPath();
                ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }
            }
            for (const ln of lines) {
              if (!selectedSet.has(ln.id)) continue;
              const sp1 = getScreen(rotatePointAroundBase(ln.start, base, angleDeg));
              const sp2 = getScreen(rotatePointAroundBase(ln.end, base, angleDeg));
              ctx.beginPath();
              ctx.moveTo(sp1.x, sp1.y);
              ctx.lineTo(sp2.x, sp2.y);
              ctx.stroke();
            }
            for (const pl of polylines) {
              if (!selectedSet.has(pl.id) || pl.points.length < 2) continue;
              ctx.beginPath();
              const p0 = getScreen(rotatePointAroundBase(pl.points[0], base, angleDeg));
              ctx.moveTo(p0.x, p0.y);
              for (let i = 1; i < pl.points.length; i++) {
                const pi = getScreen(rotatePointAroundBase(pl.points[i], base, angleDeg));
                ctx.lineTo(pi.x, pi.y);
              }
              if (pl.isClosed) ctx.closePath();
              ctx.stroke();
            }
            for (const pg of polygons) {
              if (!selectedSet.has(pg.id) || pg.points.length < 3) continue;
              ctx.beginPath();
              const p0 = getScreen(rotatePointAroundBase(pg.points[0], base, angleDeg));
              ctx.moveTo(p0.x, p0.y);
              for (let i = 1; i < pg.points.length; i++) {
                const pi = getScreen(rotatePointAroundBase(pg.points[i], base, angleDeg));
                ctx.lineTo(pi.x, pi.y);
              }
              ctx.closePath();
              ctx.stroke();
            }
            for (const t of texts) {
              if (!selectedSet.has(t.id)) continue;
              const rp = rotatePointAroundBase({ x: t.x, y: t.y }, base, angleDeg);
              const sp = getScreen(rp);
              if (isCadMode) {
                ctx.save();
                ctx.setLineDash([]);
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 1.3;
                ctx.strokeRect(sp.x - 3.5, sp.y - 3.5, 7, 7);
                ctx.restore();

                const l = layerMap.current.get(t.layerId);
                const layout = resolveCadTextLayout(t.attributes, l, dxfMeta, t.height, t.rotation);
                const nextRot = layout.rotationDeg + angleDeg;
                const pxH = Math.max(1.2, layout.height * view.zoom);
                ctx.save();
                ctx.translate(sp.x, sp.y);
                if (nextRot) ctx.rotate((-nextRot * Math.PI) / 180);
                if (layout.xScale !== 1) ctx.scale(layout.xScale, 1);
                if (layout.obliqueDeg) {
                  ctx.transform(1, 0, -Math.tan((layout.obliqueDeg * Math.PI) / 180), 1, 0, 0);
                }
                ctx.font = `400 ${pxH}px ${activeFontCss}`;
                ctx.textAlign = layout.textAlign;
                ctx.textBaseline = layout.textBaseline;
                ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
                ctx.fillText(t.text, 0, 0);
                ctx.restore();
              } else {
                ctx.beginPath();
                ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                const pxH = Math.max(9.5, t.height * view.zoom);
                const nextRot = (t.rotation ?? 0) + angleDeg;
                ctx.save();
                ctx.translate(sp.x, sp.y);
                if (nextRot) ctx.rotate((-nextRot * Math.PI) / 180);
                ctx.font = `${labelWeight} ${pxH}px ${activeFontCss}`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'bottom';
                ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
                ctx.fillText(t.text, 4, 0);
                ctx.restore();
              }
            }

            // Reference 0° ray + current ray + angle arc
            const rayLenPx = Math.min(Math.max(Math.hypot(sDest.x - sBase.x, sDest.y - sBase.y), 24), 48);
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
            ctx.lineWidth = 1.1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(sBase.x, sBase.y);
            ctx.lineTo(sBase.x + rayLenPx, sBase.y);
            ctx.stroke();

            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(sBase.x, sBase.y);
            ctx.lineTo(sDest.x, sDest.y);
            ctx.stroke();
            ctx.setLineDash([]);

            const arcR = Math.min(28, rayLenPx * 0.72);
            const endRad = -(angleDeg * Math.PI) / 180;
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(sBase.x, sBase.y, arcR, 0, endRad, angleDeg > 0);
            ctx.stroke();

            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(sDest.x, sDest.y, 4.5, 0, Math.PI * 2);
            ctx.fill();

            const normDeg = ((angleDeg % 360) + 360) % 360;
            const label = `↻ ${angleDeg >= 0 ? '+' : ''}${angleDeg.toFixed(1)}° (${normDeg.toFixed(1)}°)`;
            ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(sDest.x + 12, sDest.y - 24, tw + 12, 20, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fbbf24';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, sDest.x + 18, sDest.y - 14);
          }
        }
        ctx.restore();
      } else if (tool === 'measure') {
        // Distinct Multi-Point Measurement Path
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const first = getScreen(activePoints[0]);
        ctx.moveTo(first.x, first.y);

        for (let i = 1; i < activePoints.length; i++) {
          const pt = getScreen(activePoints[i]);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();

        // Rubber-band to cursor
        if (cursorWorld) {
          const curSp = getScreen(cursorWorld);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          const last = getScreen(activePoints[activePoints.length - 1]);
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(curSp.x, curSp.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Draw measurement points with sequential numbers
        activePoints.forEach((p, idx) => {
          const sp = getScreen(p);
          ctx.fillStyle = '#0891b2';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.font = `bold 8.5px ${CANVAS_SANS_FONT}`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${idx + 1}`, sp.x, sp.y);
        });

        // Draw distance badges along completed segments
        let cumDist = 0;
        for (let i = 0; i < activePoints.length - 1; i++) {
          const p1 = activePoints[i];
          const p2 = activePoints[i + 1];
          const seg = distance2D(p1, p2);
          cumDist += seg;
          const midW = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
          const midS = getScreen(midW);

          ctx.font = `9.5px ${CANVAS_MONO_FONT}`;
          const badgeText = `${seg.toFixed(3)}m`;
          const tw = ctx.measureText(badgeText).width;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(midS.x - tw / 2 - 5, midS.y - 9, tw + 10, 17, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#67e8f9';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, midS.x, midS.y - 0.5);
        }

        // Live cursor distance callout with cumulative sum
        if (cursorWorld) {
          const last = activePoints[activePoints.length - 1];
          const segDist = distance2D(last, cursorWorld);
          const totalDist = cumDist + segDist;
          const curSp = getScreen(cursorWorld);

          ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
          const label = `+${segDist.toFixed(3)}m (누적: ${totalDist.toFixed(3)}m)`;
          const tw = ctx.measureText(label).width;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(curSp.x + 12, curSp.y - 24, tw + 12, 20, 5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#22d3ee';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, curSp.x + 18, curSp.y - 14);
        }
      } else if (tool === 'rectangle' && activePoints.length === 1 && cursorWorld) {
        const p1 = activePoints[0];
        const p2 = cursorWorld;
        const s1 = getScreen(p1);
        const s2 = getScreen(p2);
        const rx = Math.min(s1.x, s2.x);
        const ry = Math.min(s1.y, s2.y);
        const rw = Math.abs(s2.x - s1.x);
        const rh = Math.abs(s2.y - s1.y);

        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);

        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(s1.x, s1.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const wM = Math.abs(p2.x - p1.x);
        const hM = Math.abs(p2.y - p1.y);
        const label = `${wM.toFixed(3)}m × ${hM.toFixed(3)}m (${(wM * hM).toFixed(2)}㎡)`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(s2.x + 12, s2.y - 24, tw + 12, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, s2.x + 18, s2.y - 14);
      } else if (tool === 'circle' && activePoints.length === 1 && cursorWorld) {
        const center = activePoints[0];
        const sc = getScreen(center);
        const sp = getScreen(cursorWorld);
        const radiusM = distance2D(center, cursorWorld);
        const radiusPx = radiusM * view.zoom;

        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, radiusPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Radius guide line
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const label = `R = ${radiusM.toFixed(3)}m (D = ${(radiusM * 2).toFixed(3)}m)`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sp.x + 12, sp.y - 24, tw + 12, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sp.x + 18, sp.y - 14);
      } else if (tool === 'ellipse' && activePoints.length === 1 && cursorWorld) {
        const p1 = activePoints[0];
        const p2 = cursorWorld;
        const center = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        const sc = getScreen(center);
        const s1 = getScreen(p1);
        const s2 = getScreen(p2);
        const rxPx = Math.abs(s2.x - s1.x) / 2;
        const ryPx = Math.abs(s2.y - s1.y) / 2;

        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, Math.max(1, rxPx), Math.max(1, ryPx), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Bounding rect light guide
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.strokeRect(Math.min(s1.x, s2.x), Math.min(s1.y, s2.y), Math.abs(s2.x - s1.x), Math.abs(s2.y - s1.y));
        ctx.setLineDash([]);

        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(s1.x, s1.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const wM = Math.abs(p2.x - p1.x);
        const hM = Math.abs(p2.y - p1.y);
        const areaM2 = Math.PI * (wM / 2) * (hM / 2);
        const label = `타원 ${wM.toFixed(3)}m × ${hM.toFixed(3)}m (${areaM2.toFixed(2)}㎡)`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(s2.x + 12, s2.y - 24, tw + 12, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, s2.x + 18, s2.y - 14);
      } else if (tool === 'leader' && activePoints.length === 1 && cursorWorld) {
        const targetPt = activePoints[0];
        const sTarget = getScreen(targetPt);
        const textStr = (leaderSpec?.text || '').trim() || '글자 입력';
        const effH = leaderSpec?.autoSize || !leaderSpec?.textHeight
          ? Math.max(0.05, Number((14 / Math.max(view.zoom, 0.001)).toFixed(2)))
          : leaderSpec.textHeight;
        const previewPl = createLeaderPolyline(
          targetPt,
          cursorWorld,
          textStr,
          effH,
          activeLayerId
        );

        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        const p0 = getScreen(previewPl.points[0]);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < previewPl.points.length; i++) {
          const ps = getScreen(previewPl.points[i]);
          ctx.lineTo(ps.x, ps.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(sTarget.x, sTarget.y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const pxH = effH * view.zoom;
        if (pxH >= 2 && previewPl.points.length >= 3) {
          const pA = previewPl.points[1];
          const pB = previewPl.points[2];
          const shelfMidS = getScreen({ x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 });
          const linesText = textStr.split(/\r?\n/);
          const lineStepPx = pxH * 1.25;
          ctx.font = `${labelWeight} ${pxH}px ${activeFontCss}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = (leaderSpec?.text || '').trim() ? '#38bdf8' : 'rgba(56, 189, 248, 0.75)';
          const bottomGap = Math.max(2, pxH * 0.25);
          linesText.forEach((lt, li) => {
            ctx.fillText(lt, shelfMidS.x, shelfMidS.y - bottomGap - (linesText.length - 1 - li) * lineStepPx);
          });
        }
        ctx.restore();
      } else {
        // Standard Polyline / Polygon / Line Drawing Preview
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);

        ctx.beginPath();
        const first = getScreen(activePoints[0]);
        ctx.moveTo(first.x, first.y);

        for (let i = 1; i < activePoints.length; i++) {
          const pt = getScreen(activePoints[i]);
          ctx.lineTo(pt.x, pt.y);
        }

        if (cursorWorld) {
          const curSp = getScreen(cursorWorld);
          ctx.lineTo(curSp.x, curSp.y);

          if (tool === 'polygon' && activePoints.length >= 2) {
            ctx.lineTo(first.x, first.y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Vertex markers
        activePoints.forEach((p, idx) => {
          const sp = getScreen(p);
          ctx.fillStyle = idx === 0 ? '#10b981' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // Live cursor distance callout
        if (cursorWorld) {
          const last = activePoints[activePoints.length - 1];
          const segDist = distance2D(last, cursorWorld);
          const curSp = getScreen(cursorWorld);

          ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
          const label = `${segDist.toFixed(3)}m`;
          const tw = ctx.measureText(label).width;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(curSp.x + 12, curSp.y - 23, tw + 12, 19, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#38bdf8';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, curSp.x + 18, curSp.y - 13.5);
        }
      }
    }

    // 8.5 CAD Trim & Break Live Overlays
    if (tool === 'trim' && hoveredTrimPreview) {
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.setLineDash([6, 4]);
      hoveredTrimPreview.trimSegments.forEach(segPts => {
        if (segPts.length < 2) return;
        ctx.beginPath();
        const p0 = getScreen(segPts[0]);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < segPts.length; i++) {
          const ps = getScreen(segPts[i]);
          ctx.lineTo(ps.x, ps.y);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Draw cut X markers at intersection boundaries
      hoveredTrimPreview.cutPoints.forEach(cp => {
        const sp = getScreen(cp);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(sp.x - 5, sp.y - 5);
        ctx.lineTo(sp.x + 5, sp.y + 5);
        ctx.moveTo(sp.x + 5, sp.y - 5);
        ctx.lineTo(sp.x - 5, sp.y + 5);
        ctx.stroke();

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sp.x - 5, sp.y - 5);
        ctx.lineTo(sp.x + 5, sp.y + 5);
        ctx.moveTo(sp.x + 5, sp.y - 5);
        ctx.lineTo(sp.x - 5, sp.y + 5);
        ctx.stroke();
      });
      ctx.restore();
    }

    if (tool === 'break') {
      ctx.save();
      if (breakFirstHit) {
        const sp1 = getScreen(breakFirstHit.point);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp1.x, sp1.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (breakMode === 'gap' && hoveredBreakPair?.second) {
        const gapPreview = computeBreakGapPreview(hoveredBreakPair.first, hoveredBreakPair.second, lines, polylines);
        if (gapPreview && gapPreview.points.length >= 2) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          const p0 = getScreen(gapPreview.points[0]);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < gapPreview.points.length; i++) {
            const ps = getScreen(gapPreview.points[i]);
            ctx.lineTo(ps.x, ps.y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if (hoveredBreakHit) {
        const sp = getScreen(hoveredBreakHit.point);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(sp.x - 6, sp.y - 6);
        ctx.lineTo(sp.x + 6, sp.y + 6);
        ctx.moveTo(sp.x + 6, sp.y - 6);
        ctx.lineTo(sp.x - 6, sp.y + 6);
        ctx.stroke();

        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sp.x - 6, sp.y - 6);
        ctx.lineTo(sp.x + 6, sp.y + 6);
        ctx.moveTo(sp.x + 6, sp.y - 6);
        ctx.lineTo(sp.x - 6, sp.y + 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (tool === 'extend' && hoveredExtendPreview) {
      const sFrom = getScreen(hoveredExtendPreview.fromPoint);
      const sTo = getScreen(hoveredExtendPreview.toPoint);
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sFrom.x, sFrom.y);
      ctx.lineTo(sTo.x, sTo.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sFrom.x, sFrom.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(sTo.x, sTo.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const label = `+${hoveredExtendPreview.addedLength.toFixed(3)}m`;
      ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sTo.x + 12, sTo.y - 23, tw + 12, 19, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sTo.x + 18, sTo.y - 13.5);
      ctx.restore();
    }

    if (tool === 'offset') {
      const highlightTarget = offsetTarget || hoveredOffsetCandidate;
      if (highlightTarget) {
        ctx.save();
        ctx.strokeStyle = offsetTarget ? '#f59e0b' : 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = offsetTarget ? 3.5 : 2.5;
        if (highlightTarget.kind === 'line') {
          const ln = lines.find(l => l.id === highlightTarget.id);
          if (ln) {
            const p1 = getScreen(ln.start);
            const p2 = getScreen(ln.end);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        } else if (highlightTarget.kind === 'polyline') {
          const pl = polylines.find(p => p.id === highlightTarget.id);
          if (pl && pl.points.length >= 2) {
            ctx.beginPath();
            const p0 = getScreen(pl.points[0]);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < pl.points.length; i++) {
              const pi = getScreen(pl.points[i]);
              ctx.lineTo(pi.x, pi.y);
            }
            if (pl.isClosed) ctx.closePath();
            ctx.stroke();
          }
        } else {
          const pg = polygons.find(p => p.id === highlightTarget.id);
          if (pg && pg.points.length >= 3) {
            ctx.beginPath();
            const p0 = getScreen(pg.points[0]);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < pg.points.length; i++) {
              const pi = getScreen(pg.points[i]);
              ctx.lineTo(pi.x, pi.y);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      if (hoveredOffsetPreview && hoveredOffsetPreview.previewPoints.length >= 2) {
        ctx.save();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        const p0 = getScreen(hoveredOffsetPreview.previewPoints[0]);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < hoveredOffsetPreview.previewPoints.length; i++) {
          const pi = getScreen(hoveredOffsetPreview.previewPoints[i]);
          ctx.lineTo(pi.x, pi.y);
        }
        if (hoveredOffsetPreview.isClosed) ctx.closePath();
        ctx.stroke();

        const gFrom = getScreen(hoveredOffsetPreview.guideFrom);
        const gTo = getScreen(hoveredOffsetPreview.guideTo);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(gFrom.x, gFrom.y);
        ctx.lineTo(gTo.x, gTo.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gTo.x, gTo.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const label = `간격 ${Math.abs(hoveredOffsetPreview.signedDistance).toFixed(3)}m`;
        ctx.font = `10.5px ${CANVAS_MONO_FONT}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(gTo.x + 12, gTo.y - 23, tw + 12, 19, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, gTo.x + 18, gTo.y - 13.5);
        ctx.restore();
      }
    }

    // 8.5 EJ Electric Conduit Live Interactive Preview
    if (ejWorkflow) {
      ctx.save();
      const previewColor = '#f59e0b';
      const solidFill = isLightBackdrop ? '#0f172a' : '#38bdf8';

      // Highlight hovered conduit during selectPipe (plus AutoCAD-style pickbox)
      if (ejWorkflow.step === 'selectPipe' && effectivePreviewCursor) {
        const hoverHit = findClosestLinearTarget(
          effectivePreviewCursor,
          24 / view.zoom,
          lines,
          polylines,
          layers
        );
        if (hoverHit) {
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 4.5;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          if (hoverHit.kind === 'line') {
            const ln = lines.find(l => l.id === hoverHit.id);
            if (ln) {
              const s1 = getScreen(ln.start);
              const s2 = getScreen(ln.end);
              ctx.beginPath();
              ctx.moveTo(s1.x, s1.y);
              ctx.lineTo(s2.x, s2.y);
              ctx.stroke();
            }
          } else {
            const pl = polylines.find(p => p.id === hoverHit.id);
            if (pl && pl.points.length >= 2) {
              ctx.beginPath();
              const sp0 = getScreen(pl.points[0]);
              ctx.moveTo(sp0.x, sp0.y);
              for (let i = 1; i < pl.points.length; i++) {
                const spi = getScreen(pl.points[i]);
                ctx.lineTo(spi.x, spi.y);
              }
              if (pl.isClosed) ctx.closePath();
              ctx.stroke();
            }
          }
        }
        const sc = getScreen(effectivePreviewCursor);
        ctx.strokeStyle = hoverHit ? '#22d3ee' : '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sc.x - 6, sc.y - 6, 12, 12);
      }

      // Shared crisp text preview renderer with optional interference bounding box
      const drawPreviewSpecText = (
        pos: Point2D,
        str: string,
        thtWorld: number,
        rotDeg: number,
        effX: number,
        fillColor: string,
        showBox: boolean,
        boxColorRgb: string
      ) => {
        if (!str) return;
        const sp = getScreen(pos);
        const pxH = Math.max(4, thtWorld * view.zoom);
        const capScale = getCadCapHeightScale(activeFontCss);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        if (rotDeg) ctx.rotate((-rotDeg * Math.PI) / 180);
        if (Math.abs(effX - 1) >= 1e-3) ctx.scale(effX, 1);
        ctx.font = `400 ${pxH * capScale}px ${activeFontCss}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        if (showBox) {
          const tw = ctx.measureText(str).width;
          const padX = 2 / Math.max(effX, 0.25);
          const padY = Math.max(1.5, pxH * 0.12);
          ctx.fillStyle = `rgba(${boxColorRgb}, 0.14)`;
          ctx.fillRect(-padX, -pxH - padY * 0.5, tw + padX * 2, pxH + padY * 1.4);
          ctx.strokeStyle = `rgba(${boxColorRgb}, 0.72)`;
          ctx.lineWidth = 1 / Math.max(effX, 0.25);
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(-padX, -pxH - padY * 0.5, tw + padX * 2, pxH + padY * 1.4);
          ctx.setLineDash([]);
        }

        ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.92)' : 'rgba(9, 13, 22, 0.9)';
        ctx.lineWidth = Math.max(2, Math.min(4.2, pxH * 0.18)) / Math.max(effX, 0.25);
        ctx.lineJoin = 'round';
        ctx.strokeText(str, 0, 0);
        ctx.fillStyle = fillColor;
        ctx.fillText(str, 0, 0);
        ctx.restore();
      };

      // Compute finalized or live leader + text preview (starts immediately once pt1 is chosen!)
      let liveLeader: EjLeaderTextPlan | null = ejWorkflow.leaderPlan || null;
      let isElbowPreview = false;

      if (!liveLeader && ejWorkflow.step === 'textDir' && ejWorkflow.pt1 && ejWorkflow.pt2) {
        liveLeader = computeEjLeaderAndText(
          ejWorkflow.settings,
          ejWorkflow.layout,
          ejWorkflow.targetLength,
          ejWorkflow.pt1,
          ejWorkflow.pt2,
          effectivePreviewCursor,
          dxfMeta
        );
      } else if (!liveLeader && ejWorkflow.step === 'leaderElbow' && ejWorkflow.pt1) {
        const rawHt = parseFloat(ejWorkflow.settings.txtHt);
        const safeTht = Number.isFinite(rawHt) && rawHt > 0 ? rawHt : 1.0;
        const hasMove =
          effectivePreviewCursor &&
          Math.hypot(
            effectivePreviewCursor.x - ejWorkflow.pt1.x,
            effectivePreviewCursor.y - ejWorkflow.pt1.y
          ) > 1e-4;
        const previewPt2: Point2D = hasMove
          ? effectivePreviewCursor!
          : { x: ejWorkflow.pt1.x + safeTht * 2, y: ejWorkflow.pt1.y + safeTht * 2 };
        const dxElbow = previewPt2.x - ejWorkflow.pt1.x;
        const previewDirPt: Point2D = {
          x: previewPt2.x + (dxElbow >= 0 ? 1 : -1),
          y: previewPt2.y
        };
        liveLeader = computeEjLeaderAndText(
          ejWorkflow.settings,
          ejWorkflow.layout,
          ejWorkflow.targetLength,
          ejWorkflow.pt1,
          previewPt2,
          previewDirPt,
          dxfMeta
        );
        isElbowPreview = true;
      }

      if (liveLeader) {
        const sp1 = getScreen(liveLeader.pt1);
        const sp2 = getScreen(liveLeader.pt2);
        const sp3 = getScreen(liveLeader.pt3);
        const isFinalized = Boolean(ejWorkflow.leaderPlan);

        ctx.strokeStyle = previewColor;
        ctx.lineWidth = isFinalized ? 2 : 1.9;
        ctx.setLineDash(isFinalized ? [] : [5, 4]);
        ctx.beginPath();
        ctx.moveTo(sp1.x, sp1.y);
        ctx.lineTo(sp2.x, sp2.y);
        ctx.lineTo(sp3.x, sp3.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Anchor dots for pt1 (start) and pt2 (elbow) during interactive placement
        if (!isFinalized) {
          ctx.fillStyle = previewColor;
          ctx.beginPath();
          ctx.arc(sp1.x, sp1.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isLightBackdrop ? '#ffffff' : '#0f172a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sp2.x, sp2.y, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        const previewStyle = resolveCadStyleMetrics(
          ejWorkflow.settings.txtSt || dxfMeta?.defaultTextStyle,
          dxfMeta
        );
        const ejTextColor = isLightBackdrop ? '#b45309' : '#fbbf24';
        const showBox = !isFinalized;

        const mainEffX = computeCadCanvasXScale(
          liveLeader.mainDisplay,
          activeFontCss,
          previewStyle.widthFactor,
          previewStyle.isShxFont
        );
        ctx.save();
        if (isElbowPreview) ctx.globalAlpha = 0.9;
        drawPreviewSpecText(
          liveLeader.txtPt,
          liveLeader.mainDisplay,
          liveLeader.tht,
          liveLeader.textRotDeg,
          mainEffX,
          ejTextColor,
          showBox,
          '245, 158, 11'
        );
        if (liveLeader.subPipe && liveLeader.subTxtPt) {
          const subEffX = computeCadCanvasXScale(
            liveLeader.subPipe,
            activeFontCss,
            previewStyle.widthFactor,
            previewStyle.isShxFont
          );
          drawPreviewSpecText(
            liveLeader.subTxtPt,
            liveLeader.subPipe,
            liveLeader.tht,
            liveLeader.textRotDeg,
            subEffX,
            ejTextColor,
            showBox,
            '245, 158, 11'
          );
        }
        ctx.restore();
      }

      if (ejWorkflow.step === 'sectionBase' && effectivePreviewCursor) {
        const previewSec = computeEjSectionPlan(effectivePreviewCursor, ejWorkflow.settings.grid, 0);
        if (previewSec) {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          const c0 = getScreen(previewSec.corners[0]);
          ctx.moveTo(c0.x, c0.y);
          for (let i = 1; i < 4; i++) {
            const ci = getScreen(previewSec.corners[i]);
            ctx.lineTo(ci.x, ci.y);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);

          for (const cir of previewSec.circles) {
            const sc = getScreen(cir.center);
            const rPx = Math.max(1.5, cir.radius * view.zoom);
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, rPx, 0, Math.PI * 2);
            if (cir.hatch) {
              ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
              ctx.fill();
            }
            ctx.stroke();
          }

          if (ejWorkflow.pt1) {
            const near = findNearestCorner(ejWorkflow.pt1, previewSec.corners);
            const sp1 = getScreen(ejWorkflow.pt1);
            const spN = getScreen(near);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(sp1.x, sp1.y);
            ctx.lineTo(spN.x, spN.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }

      if (ejWorkflow.step === 'sectionDir' && ejWorkflow.secPt) {
        const secAngRad = snapEjCardinalAngleRad(ejWorkflow.secPt, effectivePreviewCursor);
        const secPlan = computeEjSectionPlan(ejWorkflow.secPt, ejWorkflow.settings.grid, secAngRad);
        if (secPlan) {
          ctx.strokeStyle = previewColor;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          const c0 = getScreen(secPlan.corners[0]);
          ctx.moveTo(c0.x, c0.y);
          for (let i = 1; i < 4; i++) {
            const ci = getScreen(secPlan.corners[i]);
            ctx.lineTo(ci.x, ci.y);
          }
          ctx.closePath();
          ctx.stroke();

          for (const cir of secPlan.circles) {
            const sc = getScreen(cir.center);
            const rPx = Math.max(1.5, cir.radius * view.zoom);
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, rPx, 0, Math.PI * 2);
            if (cir.hatch) {
              ctx.fillStyle = solidFill;
              ctx.fill();
            }
            ctx.stroke();
          }

          if (ejWorkflow.pt1) {
            const near = findNearestCorner(ejWorkflow.pt1, secPlan.corners);
            const sp1 = getScreen(ejWorkflow.pt1);
            const spN = getScreen(near);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(sp1.x, sp1.y);
            ctx.lineTo(spN.x, spN.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          const sBase = getScreen(ejWorkflow.secPt);
          ctx.fillStyle = previewColor;
          ctx.beginPath();
          ctx.arc(sBase.x, sBase.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // 8.6 HSP Sewer Pipe Live Interactive Preview (cardinal 0/90/180/270° snap)
    if (hspWorkflow) {
      ctx.save();
      const lOpt = getHspColorOption(hspWorkflow.settings.lcolor);
      const tOpt = getHspColorOption(hspWorkflow.settings.tcolor);
      const previewLineColor = resolveBackdropColor(lOpt.hex || '#06b6d4', isLightBackdrop);
      const previewTextColor = resolveBackdropColor(tOpt.hex || '#22d3ee', isLightBackdrop);

      if (hspWorkflow.step === 'selectPipe' && effectivePreviewCursor) {
        const hoverHit = findClosestLinearTarget(
          effectivePreviewCursor,
          24 / view.zoom,
          lines,
          polylines,
          layers
        );
        if (hoverHit) {
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 4.5;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          if (hoverHit.kind === 'line') {
            const ln = lines.find(l => l.id === hoverHit.id);
            if (ln) {
              const s1 = getScreen(ln.start);
              const s2 = getScreen(ln.end);
              ctx.beginPath();
              ctx.moveTo(s1.x, s1.y);
              ctx.lineTo(s2.x, s2.y);
              ctx.stroke();
            }
          } else {
            const pl = polylines.find(p => p.id === hoverHit.id);
            if (pl && pl.points.length >= 2) {
              ctx.beginPath();
              const sp0 = getScreen(pl.points[0]);
              ctx.moveTo(sp0.x, sp0.y);
              for (let i = 1; i < pl.points.length; i++) {
                const spi = getScreen(pl.points[i]);
                ctx.lineTo(spi.x, spi.y);
              }
              if (pl.isClosed) ctx.closePath();
              ctx.stroke();
            }
          }
        }
        const sc = getScreen(effectivePreviewCursor);
        ctx.strokeStyle = hoverHit ? '#22d3ee' : previewLineColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sc.x - 6, sc.y - 6, 12, 12);
      }

      // Live HSP leader + text preview starting immediately once pt1 is chosen!
      let liveHspPlan: HspLeaderTextPlan | null = null;
      let isHspElbowPreview = false;

      if (hspWorkflow.step === 'textDir' && hspWorkflow.pt1 && hspWorkflow.pt2) {
        liveHspPlan = computeHspLeaderAndText(
          hspWorkflow.settings,
          hspWorkflow.targetLength,
          hspWorkflow.pt1,
          hspWorkflow.pt2,
          effectivePreviewCursor,
          dxfMeta
        );
      } else if (hspWorkflow.step === 'leaderElbow' && hspWorkflow.pt1) {
        const rawHt = parseFloat(hspWorkflow.settings.txtHt);
        const safeTht = Number.isFinite(rawHt) && rawHt > 0 ? rawHt : 1.0;
        const hasMove =
          effectivePreviewCursor &&
          Math.hypot(
            effectivePreviewCursor.x - hspWorkflow.pt1.x,
            effectivePreviewCursor.y - hspWorkflow.pt1.y
          ) > 1e-4;
        const previewPt2: Point2D = hasMove
          ? effectivePreviewCursor!
          : { x: hspWorkflow.pt1.x + safeTht * 2, y: hspWorkflow.pt1.y + safeTht * 2 };
        const dxElbow = previewPt2.x - hspWorkflow.pt1.x;
        const previewDirPt: Point2D = {
          x: previewPt2.x + (dxElbow >= 0 ? 1 : -1),
          y: previewPt2.y
        };
        liveHspPlan = computeHspLeaderAndText(
          hspWorkflow.settings,
          hspWorkflow.targetLength,
          hspWorkflow.pt1,
          previewPt2,
          previewDirPt,
          dxfMeta
        );
        isHspElbowPreview = true;
      }

      if (liveHspPlan) {
        const sp1 = getScreen(liveHspPlan.pt1);
        const sp2 = getScreen(liveHspPlan.pt2);
        const sp3 = getScreen(liveHspPlan.pt3);

        ctx.strokeStyle = previewLineColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(sp1.x, sp1.y);
        ctx.lineTo(sp2.x, sp2.y);
        ctx.lineTo(sp3.x, sp3.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = previewLineColor;
        ctx.beginPath();
        ctx.arc(sp1.x, sp1.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isLightBackdrop ? '#ffffff' : '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sp2.x, sp2.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const previewStyle = resolveCadStyleMetrics(
          hspWorkflow.settings.txtSt || dxfMeta?.defaultTextStyle,
          dxfMeta
        );
        const capScale = getCadCapHeightScale(activeFontCss);
        const effX = computeCadCanvasXScale(
          liveHspPlan.jewonDisplay,
          activeFontCss,
          previewStyle.widthFactor,
          previewStyle.isShxFont
        );
        const spTxt = getScreen(liveHspPlan.txtPt);
        const pxH = Math.max(4, liveHspPlan.tht * view.zoom);
        ctx.save();
        if (isHspElbowPreview) ctx.globalAlpha = 0.9;
        ctx.translate(spTxt.x, spTxt.y);
        if (liveHspPlan.textRotDeg) ctx.rotate((-liveHspPlan.textRotDeg * Math.PI) / 180);
        if (Math.abs(effX - 1) >= 1e-3) ctx.scale(effX, 1);
        ctx.font = `400 ${pxH * capScale}px ${activeFontCss}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // Translucent interference bounding box behind HSP text preview
        const tw = ctx.measureText(liveHspPlan.jewonDisplay).width;
        const padX = 2 / Math.max(effX, 0.25);
        const padY = Math.max(1.5, pxH * 0.12);
        ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
        ctx.fillRect(-padX, -pxH - padY * 0.5, tw + padX * 2, pxH + padY * 1.4);
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.75)';
        ctx.lineWidth = 1 / Math.max(effX, 0.25);
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(-padX, -pxH - padY * 0.5, tw + padX * 2, pxH + padY * 1.4);
        ctx.setLineDash([]);

        // Crisp halo for readability over dense CAD geometry / satellite tiles
        ctx.strokeStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.92)' : 'rgba(9, 13, 22, 0.9)';
        ctx.lineWidth = Math.max(2, Math.min(4.2, pxH * 0.18)) / Math.max(effX, 0.25);
        ctx.lineJoin = 'round';
        ctx.strokeText(liveHspPlan.jewonDisplay, 0, 0);
        ctx.fillStyle = previewTextColor;
        ctx.fillText(liveHspPlan.jewonDisplay, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    // 9. Marquee Selection Box (AutoCAD Blue Window Style)
    if (selectionBox) {
      const bx = Math.min(selectionBox.startScreen.x, selectionBox.currentScreen.x);
      const by = Math.min(selectionBox.startScreen.y, selectionBox.currentScreen.y);
      const bw = Math.abs(selectionBox.currentScreen.x - selectionBox.startScreen.x);
      const bh = Math.abs(selectionBox.currentScreen.y - selectionBox.startScreen.y);

      if (bw > 2 || bh > 2) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
      }
    }

    // 9.5 Live GPS Location Dot (Pure Display Only)
    if (gpsWorldPos) {
      const sp = getScreen(gpsWorldPos);
      ctx.save();

      // Accuracy radius circle (skip huge low-precision IP radius > 500m)
      if (gpsWorldPos.accuracy > 0 && gpsWorldPos.accuracy <= 500) {
        const accPx = Math.max(10, gpsWorldPos.accuracy * view.zoom);
        ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.48)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, accPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Heading direction cone when moving
      if (gpsWorldPos.heading !== null) {
        const headingRad = ((gpsWorldPos.heading - 90) * Math.PI) / 180;
        const coneR = 26;
        const spread = Math.PI / 6;
        const grad = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, coneR);
        grad.addColorStop(0, 'rgba(37, 99, 235, 0.55)');
        grad.addColorStop(1, 'rgba(37, 99, 235, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y);
        ctx.arc(sp.x, sp.y, coneR, headingRad - spread, headingRad + spread);
        ctx.closePath();
        ctx.fill();
      }

      // White halo + vivid blue core dot
      ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Compact accuracy badge
      const accLabel = `내 위치 ±${Math.round(gpsWorldPos.accuracy)}m`;
      ctx.font = `600 9.5px ${CANVAS_SANS_FONT}`;
      const tw = ctx.measureText(accLabel).width;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sp.x - tw / 2 - 5, sp.y + 12, tw + 10, 17, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(accLabel, sp.x, sp.y + 20.5);

      ctx.restore();
    }

    // Capture crisp full-scene bitmap snapshot (before transient snap indicator) for smooth pan/zoom
    if (!selectionBox && !ejWorkflow && !hspWorkflow && width > 0 && height > 0) {
      const prevSnap = viewportSnapshotRef.current;
      const snapshotUpToDate =
        prevSnap !== null &&
        prevSnap.panX === view.panX &&
        prevSnap.panY === view.panY &&
        prevSnap.zoom === view.zoom &&
        prevSnap.width === width &&
        prevSnap.height === height &&
        prevSnap.dpr === dpr &&
        prevSnap.viewMode === viewMode &&
        prevSnap.theme === theme &&
        prevSnap.points === points &&
        prevSnap.lines === lines &&
        prevSnap.polylines === polylines &&
        prevSnap.polygons === polygons &&
        prevSnap.texts === texts &&
        prevSnap.layerLookup === layerLookup &&
        prevSnap.selectedSet === selectedSet &&
        prevSnap.mapConfig === mapConfig &&
        prevSnap.labelFont === labelFont &&
        prevSnap.dxfMeta === dxfMeta &&
        prevSnap.tileRenderTick === tileRenderTick &&
        prevSnap.fontsLoadedTick === fontsLoadedTick &&
        prevSnap.gpsWorldPos === gpsWorldPos;

      if (!snapshotUpToDate) {
        const snapCanvas = prevSnap?.canvas || document.createElement('canvas');
        if (snapCanvas.width !== canvas.width || snapCanvas.height !== canvas.height) {
          snapCanvas.width = canvas.width;
          snapCanvas.height = canvas.height;
        }
        const snapCtx = snapCanvas.getContext('2d');
        if (snapCtx) {
          snapCtx.clearRect(0, 0, snapCanvas.width, snapCanvas.height);
          snapCtx.drawImage(canvas, 0, 0);
          viewportSnapshotRef.current = {
            canvas: snapCanvas,
            panX: view.panX,
            panY: view.panY,
            zoom: view.zoom,
            width,
            height,
            dpr,
            viewMode,
            theme,
            points,
            lines,
            polylines,
            polygons,
            texts,
            layerLookup,
            selectedSet,
            mapConfig,
            labelFont,
            dxfMeta,
            tileRenderTick,
            fontsLoadedTick,
            gpsWorldPos
          };
        }
      }
    }

    // 10. Magnetic Snap Indicator
    if (activeSnap) {
      const snapSp = getScreen(activeSnap.point);
      drawSnapMarker(ctx, snapSp, activeSnap.type, activeSnap.label, theme);
    }

    ctx.restore();
  }, [
    view,
    layerLookup,
    points,
    lines,
    polylines,
    polygons,
    texts,
    activePoints,
    cursorWorld,
    activeSnap,
    tool,
    selectedSet,
    selectionBox,
    worldToScreen,
    viewportSize,
    hoveredTrimPreview,
    hoveredExtendPreview,
    hoveredOffsetCandidate,
    hoveredOffsetPreview,
    offsetTarget,
    hoveredBreakHit,
    hoveredBreakPair,
    breakFirstHit,
    breakMode,
    extendMode,
    extendDistance,
    rectDimSpec,
    circleDimSpec,
    ellipseDimSpec,
    leaderSpec,
    pendingLeader,
    textSpec,
    pendingText,
    activeLayerId,
    theme,
    mapConfig,
    labelFont,
    fontsLoadedTick,
    tileRenderTick,
    isMapInteracting,
    scheduleTileRedraw,
    handleTileError,
    gpsWorldPos,
    viewMode,
    dxfMeta,
    pointCadMetaCache,
    textCadMetaCache,
    ejWorkflow,
    hspWorkflow
  ]);

  const activeMapSpec = VWORLD_LAYERS.find(l => l.id === mapConfig.layer);

  return (
    <div className="relative w-full h-full overflow-hidden select-none touch-none">
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${
          isSpacePressed || (!ejWorkflow && !hspWorkflow && tool === 'pan')
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-crosshair'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancelOrLeave}
        onPointerLeave={handlePointerCancelOrLeave}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      {/* VWorld Attribution Watermark when Map is Active */}
      {mapConfig.layer !== 'off' && (
        <div className="pointer-events-none absolute left-3 bottom-1 sm:bottom-2 z-10 px-2 py-0.5 rounded-md bg-slate-950/60 text-slate-200 text-[9px] font-sans backdrop-blur-sm border border-white/10">
          © VWorld (국토교통부) · {mapConfig.sourceCrs}
        </div>
      )}

      {/* Floating Map Overlay Selector + AutoCAD Z-E (Zoom Extents) Button */}
      <div className="absolute right-3.5 bottom-20 sm:bottom-7 z-20 pointer-events-none flex flex-col items-end gap-2">
        {mapMenuOpen && (
          <div className="pointer-events-auto w-72 max-w-[calc(100vw-28px)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/90 rounded-2xl shadow-2xl p-3 space-y-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-1.5">
                <MapIcon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">VWorld 배경지도</span>
              </div>
              <button
                onClick={() => setMapMenuOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title="닫기"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => selectMapLayer('off')}
                className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 border transition ${
                  mapConfig.layer === 'off'
                    ? 'bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-800 dark:border-slate-100 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <EyeOff className="w-3 h-3" />
                <span>끄기</span>
              </button>
              {VWORLD_LAYERS.map(layerSpec => {
                const isSelected = mapConfig.layer === layerSpec.id;
                return (
                  <button
                    key={layerSpec.id}
                    onClick={() => selectMapLayer(isSelected ? 'off' : layerSpec.id)}
                    className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold border transition truncate ${
                      isSelected
                        ? 'bg-sky-600 text-white border-sky-500 shadow-md shadow-sky-600/25'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {layerSpec.shortLabel}
                  </button>
                );
              })}
            </div>

            {mapConfig.layer !== 'off' && (
              <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">지도 투명도</span>
                    <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                      {Math.round(mapConfig.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={5}
                    value={Math.round(mapConfig.opacity * 100)}
                    onChange={e => {
                      const pct = Number(e.target.value);
                      onChangeMapConfig(prev => ({ ...prev, opacity: pct / 100 }));
                    }}
                    className="w-full accent-sky-500 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    도면 좌표계 (VWorld 연동)
                  </label>
                  <select
                    value={mapConfig.sourceCrs}
                    onChange={e => onChangeMapConfig(prev => ({ ...prev, sourceCrs: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-sky-300 text-[11px] rounded-xl px-2 py-1.5 outline-none font-semibold"
                  >
                    {Object.values(COORDINATE_SYSTEMS)
                      .filter(cs => cs.code !== 'LOCAL')
                      .map(cs => (
                        <option key={cs.code} value={cs.code}>
                          {cs.code} · {cs.name}
                        </option>
                      ))}
                  </select>
                </div>

                {onOpenFontPanel && (
                  <button
                    onClick={() => {
                      setMapMenuOpen(false);
                      onOpenFontPanel();
                    }}
                    className="w-full py-1.5 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between transition"
                  >
                    <span>라벨 폰트 · 글자 크기 변경</span>
                    <span className="text-[10px] text-sky-600 dark:text-sky-400 font-bold">{labelFont.sizePx}px ›</span>
                  </button>
                )}

                {mapTileError && (
                  <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-700/70 text-[10px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    지도 타일을 불러오지 못했습니다. 네트워크 상태 또는 VWorld API 키 허용 도메인을 확인해 주세요.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <button
          onClick={handleGpsButtonClick}
          title={
            !gpsEnabled
              ? '현재 내 위치 표시 (실시간 이동)'
              : gpsFollow
                ? '내 위치 추적 중 (누르면 끄기)'
                : '내 위치로 화면 이동'
          }
          className={`pointer-events-auto relative flex items-center justify-center p-2.5 rounded-2xl shadow-xl backdrop-blur-md border transition active:scale-95 ${
            gpsEnabled && gpsFollow
              ? 'bg-blue-600 hover:bg-blue-500 text-white border-blue-400 shadow-blue-600/35'
              : gpsEnabled
                ? 'bg-blue-50 dark:bg-slate-900 text-blue-600 dark:text-blue-400 border-blue-400 dark:border-blue-500 shadow-blue-500/20'
                : 'bg-white/90 dark:bg-slate-900/90 hover:bg-blue-600 text-slate-700 dark:text-slate-200 hover:text-white border-slate-200 dark:border-slate-700 hover:border-blue-500'
          }`}
        >
          <LocateFixed className={`w-5 h-5 ${gpsEnabled && !gpsRaw ? 'animate-pulse' : ''}`} />
          {gpsEnabled && (
            <span
              className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white dark:border-slate-900 ${
                gpsFollow ? 'bg-emerald-400 animate-ping' : 'bg-blue-500'
              }`}
            />
          )}
        </button>

        <button
          onClick={() => setMapMenuOpen(prev => !prev)}
          title="VWorld 배경지도 설정"
          className={`pointer-events-auto relative flex items-center gap-1.5 px-2.5 py-2.5 rounded-2xl shadow-xl backdrop-blur-md border transition active:scale-95 ${
            mapConfig.layer !== 'off'
              ? 'bg-sky-600 hover:bg-sky-500 text-white border-sky-400 shadow-sky-600/30'
              : 'bg-white/90 dark:bg-slate-900/90 hover:bg-sky-600 text-slate-700 dark:text-slate-200 hover:text-white border-slate-200 dark:border-slate-700 hover:border-sky-500'
          }`}
        >
          <MapIcon className="w-5 h-5" />
          {activeMapSpec && (
            <span className="text-[11px] font-bold pr-0.5">{activeMapSpec.shortLabel}</span>
          )}
        </button>

        <button
          onClick={() => zoomExtents()}
          title="전체 맞춤"
          className="pointer-events-auto flex items-center justify-center p-2.5 bg-white/90 dark:bg-slate-900/90 hover:bg-sky-600 text-sky-600 dark:text-sky-400 hover:text-white border border-slate-200 dark:border-slate-700 hover:border-sky-500 rounded-2xl shadow-xl backdrop-blur-md transition group active:scale-95"
        >
          <Focus className="w-5 h-5 transition" />
        </button>
      </div>


      {/* Strict Node Requirement Visual Toast */}
      {nodeHintToast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 bg-amber-500/95 text-slate-950 font-bold px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 text-xs border border-amber-300 animate-in fade-in slide-in-from-top-2 duration-150 backdrop-blur-sm pointer-events-none">
          <MapPin className="w-4 h-4 shrink-0 text-slate-950" />
          <span>{nodeHintToast}</span>
        </div>
      )}
    </div>
  );
};

// Helper: Draw Center Node Handle (for circles, rectangles, ellipses, arcs, polygons)
function drawCenterNodeGlyph(
  ctx: CanvasRenderingContext2D,
  screenPt: { x: number; y: number },
  isSelected: boolean,
  isMoveMode: boolean
) {
  const { x, y } = screenPt;
  ctx.save();
  const radius = isSelected ? 4.8 : 3.8;
  const arm = isSelected ? 7.5 : 6;
  ctx.strokeStyle = isSelected ? '#f59e0b' : (isMoveMode ? 'rgba(56, 189, 248, 0.85)' : '#fbbf24');
  ctx.fillStyle = isSelected ? 'rgba(245, 158, 11, 0.22)' : 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = isSelected ? 1.8 : 1.4;

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.stroke();

  ctx.fillStyle = isSelected ? '#ffffff' : '#38bdf8';
  ctx.beginPath();
  ctx.arc(x, y, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Helper: Draw Magnetic Snap Marker
function drawSnapMarker(
  ctx: CanvasRenderingContext2D,
  screenPt: { x: number; y: number },
  type: SnapType,
  label: string,
  theme: 'light' | 'dark' = 'dark'
) {
  const { x, y } = screenPt;
  ctx.lineWidth = 2;

  if (type === 'node') {
    ctx.strokeStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'endpoint') {
    ctx.strokeStyle = '#22c55e';
    ctx.strokeRect(x - 6, y - 6, 12, 12);
  } else if (type === 'center') {
    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x + 9, y);
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x, y + 9);
    ctx.stroke();
  } else if (type === 'midpoint') {
    ctx.strokeStyle = '#06b6d4';
    ctx.beginPath();
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y + 6);
    ctx.lineTo(x - 7, y + 6);
    ctx.closePath();
    ctx.stroke();
  } else if (type === 'intersection') {
    ctx.strokeStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 6);
    ctx.lineTo(x + 6, y + 6);
    ctx.moveTo(x + 6, y - 6);
    ctx.lineTo(x - 6, y + 6);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 5);
    ctx.lineTo(x + 5, y + 5);
    ctx.lineTo(x - 5, y + 5);
    ctx.lineTo(x + 5, y - 5);
    ctx.closePath();
    ctx.stroke();
  }

  // Snap Label Badge
  ctx.font = `10px ${CANVAS_SANS_FONT}`;
  const textW = ctx.measureText(label).width;
  ctx.fillStyle = theme === 'dark' ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.95)';
  ctx.strokeStyle = type === 'center'
    ? '#f59e0b'
    : (theme === 'dark' ? '#22c55e' : '#16a34a');
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 10, textW + 10, 17, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = type === 'center'
    ? (theme === 'dark' ? '#fbbf24' : '#d97706')
    : (theme === 'dark' ? '#4ade80' : '#15803d');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + 15, y + 22);
}

