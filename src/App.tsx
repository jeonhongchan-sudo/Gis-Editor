/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Trash2, Ruler, X, Check, Layers, CheckSquare, Database, Unlink, Scissors, ArrowUpRight, Link2, Square, Circle, Lock, Move, RotateCw, TextCursorInput, Zap, Droplets, ArrowLeft, Calculator } from 'lucide-react';
import { distance2D } from './utils/geometry';
import { CADGeometryMutation, OffsetTargetHit, computeSelectionCenter, createCirclePolyline, createEllipseByDimensions, createLeaderPolyline, createRectangleByDimensions, joinLinearEntities, moveEntitiesByDelta, rotateEntitiesAroundBase } from './utils/cadOperations';
import { forceRefreshAppFromServer } from './utils/pwaRefresh';
import { VWorldMapLayer, VWorldOverlayConfig } from './utils/vworldTiles';
import { LabelFontConfig, loadLabelFontConfig, saveLabelFontConfig } from './utils/labelFont';
import { COORDINATE_SYSTEMS } from './utils/projections';
import { 
  CADLayer, 
  CADLine, 
  CADPoint, 
  CADPolygon, 
  CADPolyline, 
  CADText, 
  DxfDrawingMeta,
  HistoryStep, 
  Point2D, 
  SnapPoint, 
  ToolMode,
  UnifiedCADData,
  ViewMode
} from './types/cad';
import {
  applyLayerLineDefaults,
  mergeDxfDrawingMeta,
  mergeLayerCadDefaults,
  resolveLayerTextDefaults
} from './utils/layerDefaults';
import { CADCanvas, EjCanvasWorkflowState, HspCanvasWorkflowState } from './components/CADCanvas';
import { Toolbar } from './components/Toolbar';
import { CoordinateBar } from './components/CoordinateBar';
import { LayerPanel } from './components/LayerPanel';
import { CadCommandBar, CadCommandLogEntry } from './components/CadCommandBar';
import { OdbExportModal } from './components/OdbExportModal';
import { EjModal } from './components/EjModal';
import { HspModal } from './components/HspModal';
import {
  EJ_LAYER_NAME,
  EjLayoutResult,
  EjSectionPlan,
  EjSettings,
  applyEjjPrecisionBatch,
  buildEjEntities,
  computeEjLeaderAndText,
  computeEjSectionPlan,
  computeEjTargetLength,
  computeSelectedDepthAverage,
  loadEjSettings,
  saveEjSettings,
  snapEjCardinalAngleRad
} from './utils/ejOperations';
import {
  HSP_LAYER_NAME,
  HspSettings,
  buildHspEntities,
  computeHspLeaderAndText,
  computeHspTargetLength,
  loadHspSettings,
  saveHspSettings
} from './utils/hspOperations';
import { CAD_COMMANDS, LispCommandKind, parseCadCommand } from './utils/cadCommands';
import {
  LinearLengthSummary,
  SelectedEntityBundle,
  collectSelectedEntities,
  computeAllLayersVisible,
  computeHiddenLayers,
  computeIsolatedLayers,
  computeLinearTotalLength
} from './utils/lispOperations';
import { PointTableModal } from './components/PointTableModal';
import { AttributeEditorModal, EntityType } from './components/AttributeEditorModal';
import { ImportModal } from './components/ImportModal';
import { ExportModal } from './components/ExportModal';
import { ManualPointModal } from './components/ManualPointModal';
import { HelpModal } from './components/HelpModal';
import { SurveyCodeGuideModal } from './components/SurveyCodeGuideModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { db } from './db/localDb.ts';
import { useLiveQuery } from 'dexie-react-hooks';

const DEFAULT_LAYERS: CADLayer[] = [
  {
    id: 'layer-0',
    name: '0',
    color: '#38bdf8',
    visible: true,
    locked: false,
    lineWidth: 1.5
  }
];

export default function App() {
  // Local Project Persistence (Disabled as per user request: Reset on startup)
  const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);

  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
  });

  // Display / Working Mode (GIS vs CAD)
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    return localStorage.getItem('view_mode') === 'cad' ? 'cad' : 'gis';
  });

  useEffect(() => {
    localStorage.setItem('view_mode', viewMode);
  }, [viewMode]);

  // VWorld Background Map Overlay Config
  const [mapConfig, setMapConfig] = useState<VWorldOverlayConfig>(() => {
    const savedLayer = localStorage.getItem('vworld_map_layer') as VWorldMapLayer | null;
    const savedOpacity = Number(localStorage.getItem('vworld_map_opacity'));
    const savedCrs = localStorage.getItem('vworld_source_crs');
    const validLayers: VWorldMapLayer[] = ['off', 'Base', 'Satellite'];
    const validCrs = savedCrs && COORDINATE_SYSTEMS[savedCrs] && savedCrs !== 'LOCAL' ? savedCrs : 'EPSG:5186';
    return {
      layer: savedLayer && validLayers.includes(savedLayer) ? savedLayer : 'off',
      opacity: Number.isFinite(savedOpacity) && savedOpacity >= 0.2 && savedOpacity <= 1 ? savedOpacity : 0.75,
      sourceCrs: validCrs
    };
  });

  useEffect(() => {
    localStorage.setItem('vworld_map_layer', mapConfig.layer);
    localStorage.setItem('vworld_map_opacity', String(mapConfig.opacity));
    localStorage.setItem('vworld_source_crs', mapConfig.sourceCrs);
  }, [mapConfig]);

  const [labelFont, setLabelFont] = useState<LabelFontConfig>(() => loadLabelFontConfig());
  const [fontPanelOpen, setFontPanelOpen] = useState<boolean>(false);

  const handleChangeLabelFont = useCallback((next: LabelFontConfig) => {
    saveLabelFontConfig(next);
    setLabelFont(next);
  }, []);

  // On Mount: Load last project if exists
  useEffect(() => {
    const initApp = async () => {
      const lastId = localStorage.getItem('last_project_id');
      if (lastId) {
        const parsedId = parseInt(lastId, 10);
        const existing = !isNaN(parsedId) ? await db.projects.get(parsedId) : undefined;
        if (existing) {
          setCurrentProjectId(existing.id!);
          return;
        }
        localStorage.removeItem('last_project_id');
      }
      const latest = await db.projects.orderBy('updatedAt').last();
      if (latest) {
        setCurrentProjectId(latest.id!);
      }
    };
    initApp();
  }, []);

  useEffect(() => {
    if (currentProjectId !== null) {
      localStorage.setItem('last_project_id', currentProjectId.toString());
    }
  }, [currentProjectId]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const [zoomExtentsTrigger, setZoomExtentsTrigger] = useState<{ timestamp: number; targetPoints?: Point2D[] } | null>(null);
  const lastKeySequenceRef = useRef<{ key: string; time: number } | null>(null);

  const handleZoomExtents = useCallback((targetPoints?: Point2D[]) => {
    setZoomExtentsTrigger({ timestamp: Date.now(), targetPoints });
  }, []);

  // Entities & Layers (LIVE from IndexedDB)
  const dbLayers = useLiveQuery(async () => {
    if (currentProjectId === null) return [];
    return await db.layers.where('projectId').equals(currentProjectId).toArray();
  }, [currentProjectId]);

  const dbPoints = useLiveQuery(async () => {
    if (currentProjectId === null) return [];
    return await db.points.where('projectId').equals(currentProjectId).toArray();
  }, [currentProjectId]);

  const dbLines = useLiveQuery(async () => {
    if (currentProjectId === null) return [];
    return await db.lines.where('projectId').equals(currentProjectId).toArray();
  }, [currentProjectId]);

  const dbPolylines = useLiveQuery(async () => {
    if (currentProjectId === null) return [];
    return await db.polylines.where('projectId').equals(currentProjectId).toArray();
  }, [currentProjectId]);

  const dbPolygons = useLiveQuery(async () => {
    if (currentProjectId === null) return [];
    return await db.polygons.where('projectId').equals(currentProjectId).toArray();
  }, [currentProjectId]);

  const dbTexts = useLiveQuery(async () => {
    if (currentProjectId === null) return [];
    return await db.texts.where('projectId').equals(currentProjectId).toArray();
  }, [currentProjectId]);

  // UI state for transient edits and rendering (Synchronized with DB changes)
  const [layers, setLayers] = useState<CADLayer[]>(DEFAULT_LAYERS);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer-0');
  const [points, setPoints] = useState<CADPoint[]>([]);
  const [lines, setLines] = useState<CADLine[]>([]);
  const [polylines, setPolylines] = useState<CADPolyline[]>([]);
  const [polygons, setPolygons] = useState<CADPolygon[]>([]);
  const [texts, setTexts] = useState<CADText[]>([]);
  const [dxfMeta, setDxfMeta] = useState<DxfDrawingMeta | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    if (currentProjectId === null) {
      setDxfMeta(undefined);
      return;
    }
    db.projects.get(currentProjectId).then(proj => {
      if (!cancelled) {
        setDxfMeta(proj?.dxfMeta);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [currentProjectId]);

  // Sync DB results to local state for fast canvas rendering and transient edits
  useEffect(() => {
    if (dbLayers) {
      const effectiveLayers = dbLayers.length > 0 ? dbLayers : DEFAULT_LAYERS;
      setLayers(effectiveLayers);
      setActiveLayerId(prev => (effectiveLayers.some(l => l.id === prev) ? prev : effectiveLayers[0].id));
    }
  }, [dbLayers]);

  useEffect(() => { if (dbPoints) setPoints(dbPoints); }, [dbPoints]);
  useEffect(() => { if (dbLines) setLines(dbLines); }, [dbLines]);
  useEffect(() => { if (dbPolylines) setPolylines(dbPolylines); }, [dbPolylines]);
  useEffect(() => { if (dbPolygons) setPolygons(dbPolygons); }, [dbPolygons]);
  useEffect(() => { if (dbTexts) setTexts(dbTexts); }, [dbTexts]);

  const lastZoomedProjectRef = useRef<number | null>(null);

  // Handle Zoom Extents on initial load or project change only
  useEffect(() => {
    if (currentProjectId !== null && lastZoomedProjectRef.current !== currentProjectId) {
      const hasEntities =
        (dbPoints && dbPoints.length > 0) ||
        (dbLines && dbLines.length > 0) ||
        (dbPolylines && dbPolylines.length > 0);
      if (hasEntities) {
        lastZoomedProjectRef.current = currentProjectId;
        setTimeout(() => handleZoomExtents(), 100);
      }
    } else if (currentProjectId === null) {
      lastZoomedProjectRef.current = null;
    }
  }, [currentProjectId, handleZoomExtents, dbPoints, dbLines, dbPolylines]);

  // Selection & Tools
  const [tool, setTool] = useState<ToolMode>('pan');
  const [breakMode, setBreakMode] = useState<'split' | 'gap'>('split');
  const [extendMode, setExtendMode] = useState<'distance' | 'boundary'>('distance');
  const [extendDistanceInput, setExtendDistanceInput] = useState<string>('1');
  const [moveDxInput, setMoveDxInput] = useState<string>('0');
  const [moveDyInput, setMoveDyInput] = useState<string>('0');
  const [rotateAngleInput, setRotateAngleInput] = useState<string>('90');
  const [rotateInPlace, setRotateInPlace] = useState<boolean>(false);
  const [offsetDistanceInput, setOffsetDistanceInput] = useState<string>('1');
  const [offsetTarget, setOffsetTarget] = useState<OffsetTargetHit | null>(null);
  const [rectWidthInput, setRectWidthInput] = useState<string>('');
  const [rectHeightInput, setRectHeightInput] = useState<string>('');
  const [rectAnchor, setRectAnchor] = useState<'corner' | 'center'>('corner');
  const [rectDimLocked, setRectDimLocked] = useState<boolean>(false);
  const [circleDimMode, setCircleDimMode] = useState<'radius' | 'diameter'>('radius');
  const [circleDimInput, setCircleDimInput] = useState<string>('');
  const [circleDimLocked, setCircleDimLocked] = useState<boolean>(false);
  const [ellipseWidthInput, setEllipseWidthInput] = useState<string>('');
  const [ellipseHeightInput, setEllipseHeightInput] = useState<string>('');
  const [ellipseAnchor, setEllipseAnchor] = useState<'corner' | 'center'>('center');
  const [ellipseDimLocked, setEllipseDimLocked] = useState<boolean>(false);
  const [leaderTextInput, setLeaderTextInput] = useState<string>('');
  const [leaderHeightInput, setLeaderHeightInput] = useState<string>('1.5');
  const [leaderAutoSize, setLeaderAutoSize] = useState<boolean>(true);
  const [pendingLeader, setPendingLeader] = useState<{
    target: Point2D;
    landing: Point2D;
    textHeight: number;
  } | null>(null);
  const [pendingLeaderText, setPendingLeaderText] = useState<string>('');
  const [textHeightInput, setTextHeightInput] = useState<string>('1.5');
  const [textAutoSize, setTextAutoSize] = useState<boolean>(true);
  const [textRotationInput, setTextRotationInput] = useState<string>('0');
  const [pendingTextPlacement, setPendingTextPlacement] = useState<{
    point: Point2D;
    height: number;
    rotation: number;
  } | null>(null);
  const [pendingTextValue, setPendingTextValue] = useState<string>('');
  const [cadToast, setCadToast] = useState<string | null>(null);
  const cadToastTimerRef = useRef<any>(null);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [selectedEntityIds, setSelectedEntityIds] = useState<string[]>([]);
  const [multiSelectMode, setMultiSelectMode] = useState<boolean>(false);
  const selectedEntityId = selectedEntityIds[0] || null;
  const setSelectedEntityId = useCallback((id: string | null) => {
    setSelectedEntityIds(id ? [id] : []);
  }, []);

  const showCadToast = useCallback((msg: string) => {
    if (cadToastTimerRef.current) clearTimeout(cadToastTimerRef.current);
    setCadToast(msg);
    cadToastTimerRef.current = setTimeout(() => setCadToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (cadToastTimerRef.current) clearTimeout(cadToastTimerRef.current);
    };
  }, []);

  // CAD Mode Command Line state
  const cadCmdInputRef = useRef<HTMLInputElement | null>(null);
  const cadCmdLogIdRef = useRef(1);
  const [cadCmdInput, setCadCmdInput] = useState('');
  const [cadCmdHistory, setCadCmdHistory] = useState<CadCommandLogEntry[]>([]);
  const [lastCadCommand, setLastCadCommand] = useState<string>('');

  const appendCadCmdLog = useCallback((text: string, kind: CadCommandLogEntry['kind']) => {
    const id = cadCmdLogIdRef.current++;
    setCadCmdHistory(prev => [...prev.slice(-79), { id, text, kind }]);
  }, []);

  // LISP interactive command state (EN / EF / ODB / LLP)
  const [pendingLispCmd, setPendingLispCmd] = useState<Exclude<LispCommandKind, 'an'> | null>(null);
  const prevMultiSelectRef = useRef<boolean>(false);
  const [odbBundle, setOdbBundle] = useState<SelectedEntityBundle | null>(null);
  const [llpResult, setLlpResult] = useState<LinearLengthSummary | null>(null);
  const executePendingLispRef = useRef<(() => void) | null>(null);

  // Active Drawing State
  const [activePoints, setActivePoints] = useState<Point2D[]>([]);
  const [cursorWorld, setCursorWorld] = useState<Point2D | null>(null);
  const [activeSnap, setActiveSnap] = useState<SnapPoint | null>(null);
  const [showBatchLayerMenu, setShowBatchLayerMenu] = useState(false);
  const [liveMeasurement, setLiveMeasurement] = useState<{
    currentSegment: number;
    totalLength: number;
    area?: number;
    pointCount: number;
  }>({ currentSegment: 0, totalLength: 0, pointCount: 0 });


  // Modals & Panels
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [showAttributeModal, setShowAttributeModal] = useState(false);
  const [attributeTargetIds, setAttributeTargetIds] = useState<string[] | undefined>(undefined);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showCodeGuideModal, setShowCodeGuideModal] = useState(false);
  const [showManualPointModal, setShowManualPointModal] = useState(false);
  const [ejModalOpen, setEjModalOpen] = useState(false);
  const [ejSettings, setEjSettings] = useState<EjSettings>(() => loadEjSettings());
  const [ejWorkflow, setEjWorkflow] = useState<EjCanvasWorkflowState | null>(null);
  const [ejDepthCalcActive, setEjDepthCalcActive] = useState(false);
  const ejDepthCalcPrevSelectionRef = useRef<string[]>([]);
  const finishEjDepthCalcRef = useRef<(() => void) | null>(null);
  const [ejjWorkflow, setEjjWorkflow] = useState<{
    step: 'selectText' | 'choosePrecision';
    textId: string | null;
    layerId: string | null;
    layerName: string;
    sampleText: string;
  } | null>(null);
  const applyEjjPrecisionRef = useRef<((precision: 0 | 1) => Promise<void>) | null>(null);
  const commitEjEntitiesRef = useRef<((wf: EjCanvasWorkflowState, secPlan: EjSectionPlan | null) => Promise<void>) | null>(null);
  const [hspModalOpen, setHspModalOpen] = useState(false);
  const [hspSettings, setHspSettings] = useState<HspSettings>(() => loadHspSettings());
  const [hspWorkflow, setHspWorkflow] = useState<HspCanvasWorkflowState | null>(null);

  // History for Undo / Redo
  const MAX_HISTORY = 15;
  const [history, setHistory] = useState<HistoryStep[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const isUndoingOrRedoing = useRef(false);

  const pushHistory = useCallback((desc: string) => {
    if (isUndoingOrRedoing.current) return;
    const step: HistoryStep = {
      layers: [...layers],
      points: [...points],
      lines: [...lines],
      polylines: [...polylines],
      polygons: [...polygons],
      texts: [...texts],
      description: desc
    };
    const startIdx = Math.max(0, historyIndex + 1 - (MAX_HISTORY - 1));
    const nextIndex = historyIndex + 1 - startIdx;
    setHistory(prev => [...prev.slice(startIdx, historyIndex + 1), step]);
    setHistoryIndex(nextIndex);
  }, [layers, points, lines, polylines, polygons, texts, historyIndex]);

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      isUndoingOrRedoing.current = true;
      const targetStep = history[historyIndex - 1];
      setLayers(targetStep.layers);
      setPoints(targetStep.points);
      setLines(targetStep.lines);
      setPolylines(targetStep.polylines);
      setPolygons(targetStep.polygons);
      setTexts(targetStep.texts);
      setHistoryIndex(prev => prev - 1);
      setTimeout(() => { isUndoingOrRedoing.current = false; }, 50);
    }
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      isUndoingOrRedoing.current = true;
      const targetStep = history[historyIndex + 1];
      setLayers(targetStep.layers);
      setPoints(targetStep.points);
      setLines(targetStep.lines);
      setPolylines(targetStep.polylines);
      setPolygons(targetStep.polygons);
      setTexts(targetStep.texts);
      setHistoryIndex(prev => prev + 1);
      setTimeout(() => { isUndoingOrRedoing.current = false; }, 50);
    }
  }, [history, historyIndex]);

  const parsedExtendDistance = useMemo(() => {
    const v = parseFloat(extendDistanceInput);
    return isFinite(v) && v > 0 ? v : null;
  }, [extendDistanceInput]);

  const parsedOffsetDistance = useMemo(() => {
    const v = parseFloat(offsetDistanceInput);
    return isFinite(v) && v > 0 ? v : null;
  }, [offsetDistanceInput]);

  const rectDimSpec = useMemo(() => {
    const w = parseFloat(rectWidthInput);
    const h = parseFloat(rectHeightInput);
    if (!isFinite(w) || !isFinite(h) || Math.abs(w) <= 1e-4 || Math.abs(h) <= 1e-4) return null;
    return { width: w, height: h, anchor: rectAnchor, locked: rectDimLocked };
  }, [rectWidthInput, rectHeightInput, rectAnchor, rectDimLocked]);

  const circleDimSpec = useMemo(() => {
    const v = parseFloat(circleDimInput);
    if (!isFinite(v) || v <= 1e-4) return null;
    const radius = circleDimMode === 'diameter' ? v / 2 : v;
    return { radius, locked: circleDimLocked };
  }, [circleDimInput, circleDimMode, circleDimLocked]);

  const ellipseDimSpec = useMemo(() => {
    const w = parseFloat(ellipseWidthInput);
    const h = parseFloat(ellipseHeightInput);
    if (!isFinite(w) || !isFinite(h) || Math.abs(w) <= 1e-4 || Math.abs(h) <= 1e-4) return null;
    return { width: w, height: h, anchor: ellipseAnchor, locked: ellipseDimLocked };
  }, [ellipseWidthInput, ellipseHeightInput, ellipseAnchor, ellipseDimLocked]);

  const leaderSpec = useMemo(() => {
    const rawH = parseFloat(leaderHeightInput);
    const textHeight = isFinite(rawH) && rawH > 1e-3 ? rawH : null;
    return {
      text: pendingLeader ? pendingLeaderText : leaderTextInput,
      textHeight,
      autoSize: leaderAutoSize
    };
  }, [leaderTextInput, leaderHeightInput, leaderAutoSize, pendingLeader, pendingLeaderText]);

  const textDraftSpec = useMemo(() => {
    const rawH = parseFloat(textHeightInput);
    const textHeight = isFinite(rawH) && rawH > 1e-3 ? rawH : null;
    const rawRot = parseFloat(textRotationInput);
    const rotation = isFinite(rawRot) ? rawRot : 0;
    return {
      textHeight,
      autoSize: textAutoSize,
      rotation
    };
  }, [textHeightInput, textAutoSize, textRotationInput]);

  const pendingTextPreview = useMemo(() => {
    if (!pendingTextPlacement) return null;
    const rawH = parseFloat(textHeightInput);
    const height = !textAutoSize && isFinite(rawH) && rawH > 1e-3
      ? rawH
      : pendingTextPlacement.height;
    const rawRot = parseFloat(textRotationInput);
    const rotation = isFinite(rawRot) ? rawRot : pendingTextPlacement.rotation;
    return {
      point: pendingTextPlacement.point,
      height,
      rotation,
      text: pendingTextValue
    };
  }, [pendingTextPlacement, pendingTextValue, textAutoSize, textHeightInput, textRotationInput]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement).tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      if (ejModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setEjModalOpen(false);
        }
        return;
      }
      if (hspModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setHspModalOpen(false);
        }
        return;
      }
      if (e.key === 'F3') {
        e.preventDefault();
        setSnapEnabled(prev => {
          const next = !prev;
          showCadToast(`자석 스냅(OSNAP): ${next ? '켜짐' : '꺼짐'}`);
          if (viewMode === 'cad') appendCadCmdLog(`OSNAP: ${next ? 'ON' : 'OFF'}`, 'ok');
          return next;
        });
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo(); else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Escape') {
        setActivePoints([]);
        setOffsetTarget(null);
        setPendingLeader(null);
        setPendingLeaderText('');
        setPendingTextPlacement(null);
        setPendingTextValue('');
        setSelectedEntityIds([]);
        if (ejDepthCalcActive) {
          setEjDepthCalcActive(false);
          setMultiSelectMode(prevMultiSelectRef.current);
          setSelectedEntityIds(ejDepthCalcPrevSelectionRef.current);
          setEjModalOpen(true);
          appendCadCmdLog('EJ 심도계산 취소', 'info');
          return;
        }
        if (ejjWorkflow) {
          setEjjWorkflow(null);
          appendCadCmdLog('EJJ 취소', 'info');
        }
        if (ejWorkflow) {
          setEjWorkflow(null);
          appendCadCmdLog('EJ 취소', 'info');
        }
        if (hspWorkflow) {
          setHspWorkflow(null);
          appendCadCmdLog('HSP 취소', 'info');
        }
        if (pendingLispCmd !== null) {
          setPendingLispCmd(null);
          setMultiSelectMode(prevMultiSelectRef.current);
          appendCadCmdLog(`${pendingLispCmd.toUpperCase()} 취소`, 'info');
        }
        setLlpResult(null);
      } else if (e.key === 'Enter') {
        if (ejDepthCalcActive) {
          e.preventDefault();
          finishEjDepthCalcRef.current?.();
          return;
        }
        if (ejjWorkflow?.step === 'choosePrecision') {
          e.preventDefault();
          void applyEjjPrecisionRef.current?.(1);
          return;
        }
        if (ejWorkflow) {
          if (ejWorkflow.step === 'sectionBase') {
            e.preventDefault();
            void commitEjEntitiesRef.current?.(ejWorkflow, null);
            return;
          }
          if (ejWorkflow.step === 'sectionDir' && ejWorkflow.secPt) {
            e.preventDefault();
            const secPlan = computeEjSectionPlan(ejWorkflow.secPt, ejWorkflow.settings.grid, 0);
            void commitEjEntitiesRef.current?.(ejWorkflow, secPlan);
            return;
          }
        }
        if (pendingLispCmd !== null) {
          e.preventDefault();
          executePendingLispRef.current?.();
          return;
        }
        if (tool === 'join') {
          handleExecuteJoin();
        } else if (tool === 'move') {
          handleExecuteNumericMove();
        } else if (tool === 'rotate') {
          handleExecuteNumericRotate();
        } else if (tool === 'rectangle' && activePoints.length === 1 && rectDimSpec) {
          handleCreateRectangleByDimension();
        } else if (tool === 'circle' && activePoints.length === 1 && circleDimSpec) {
          handleCreateCircleByDimension();
        } else if (tool === 'ellipse' && activePoints.length === 1 && ellipseDimSpec) {
          handleCreateEllipseByDimension();
        } else {
          handleFinishDrawing();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const allIds = [
          ...points.map(p => p.id),
          ...lines.map(l => l.id),
          ...polylines.map(pl => pl.id),
          ...polygons.map(pg => pg.id),
          ...texts.map(t => t.id)
        ];
        setSelectedEntityIds(allIds);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedEntityIds.length > 0) handleDeleteSelected();
      } else if (
        viewMode === 'cad' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (/^[a-zA-Z?]$/.test(e.key))
      ) {
        // In CAD mode, typing a letter directly routes to the docked AutoCAD command bar
        e.preventDefault();
        setCadCmdInput(e.key.toUpperCase());
        cadCmdInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'z') {
        lastKeySequenceRef.current = { key: 'z', time: Date.now() };
      } else if (e.key.toLowerCase() === 'e') {
        if (lastKeySequenceRef.current?.key === 'z' && Date.now() - lastKeySequenceRef.current.time < 1500) {
          e.preventDefault();
          handleZoomExtents();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, handleZoomExtents, selectedEntityIds, activePoints, points, lines, polylines, polygons, texts, tool, rectDimSpec, circleDimSpec, ellipseDimSpec, viewMode, showCadToast, appendCadCmdLog, pendingLispCmd, rotateAngleInput, rotateInPlace, ejWorkflow, ejModalOpen, ejDepthCalcActive, ejjWorkflow, hspWorkflow, hspModalOpen]);

  const saveEntityToDb = async (type: 'points'|'lines'|'polylines'|'polygons'|'texts', data: any) => {
    try {
      let pid = currentProjectId;
      if (pid === null) {
        pid = await db.projects.add({ name: '새 프로젝트', createdAt: Date.now(), updatedAt: Date.now() });
        const layersToSave = layers.length > 0 ? layers : DEFAULT_LAYERS;
        await db.layers.bulkPut(layersToSave.map(l => ({ ...l, projectId: pid! })));
      }
      if (data.layerId) {
        const existingLayer = await db.layers.get(data.layerId);
        if (!existingLayer || existingLayer.projectId !== pid) {
          const matchingLayer = layers.find(l => l.id === data.layerId) || {
            id: data.layerId,
            name: data.layerId.replace(/^layer-/, '') || '0',
            color: '#38bdf8',
            visible: true,
            locked: false,
            lineWidth: 1.5
          };
          await db.layers.put({ ...matchingLayer, projectId: pid! });
          setLayers(prev => (prev.some(l => l.id === matchingLayer.id) ? prev : [...prev, matchingLayer]));
        }
      }
      await (db as any)[type].put({ ...data, projectId: pid! });
      if (currentProjectId === null) {
        lastZoomedProjectRef.current = pid!;
        setCurrentProjectId(pid!);
      }
    } catch (err) {
      console.error('Failed to save entity to IndexedDB:', err);
    }
  };

  const handleFinishDrawing = async () => {
    if (activePoints.length >= 2) {
      const preparedPoints = activePoints.map(p => ({ x: p.x, y: p.y }));
      if (tool === 'polyline') {
        const newPl: CADPolyline = {
          id: `pl-${Date.now()}`,
          name: `연속선_${polylines.length + 1}`,
          points: preparedPoints,
          isClosed: false,
          layerId: activeLayerId
        };
        setPolylines(prev => [...prev, newPl]);
        await saveEntityToDb('polylines', newPl);
        pushHistory('연속선 생성');
      } else if (tool === 'polygon' && preparedPoints.length >= 3) {
        const newPolyLine: CADPolyline = {
          id: `poly-${Date.now()}`,
          name: `다각형_${polylines.length + 1}`,
          points: preparedPoints,
          isClosed: true,
          layerId: activeLayerId
        };
        setPolylines(prev => [...prev, newPolyLine]);
        await saveEntityToDb('polylines', newPolyLine);
        pushHistory('다각형 선 생성');
      }
    }
    setActivePoints([]);
  };

  const handleAddPoint = async (point: CADPoint) => {
    setPoints(prev => [...prev, point]);
    await saveEntityToDb('points', point);
    pushHistory('측점 추가');
  };

  const handleAddLine = async (line: CADLine) => {
    const targetLayer = layers.find(l => l.id === line.layerId);
    const enriched = applyLayerLineDefaults(line, targetLayer);
    setLines(prev => [...prev, enriched]);
    await saveEntityToDb('lines', enriched);
    pushHistory('단일선 추가');
  };

  const handleAddPolyline = async (polyline: CADPolyline) => {
    const targetLayer = layers.find(l => l.id === polyline.layerId);
    const enriched = applyLayerLineDefaults(polyline, targetLayer);
    setPolylines(prev => [...prev, enriched]);
    await saveEntityToDb('polylines', enriched);
    pushHistory('연속선 추가');
  };

  const handleAddText = async (textEntity: CADText) => {
    const targetLayer = layers.find(l => l.id === textEntity.layerId);
    const defaults = resolveLayerTextDefaults(targetLayer, dxfMeta);
    const mergedAttrs: Record<string, string | number> = {
      ...(textEntity.attributes || {})
    };
    if (defaults.textStyle && !mergedAttrs.TEXTSTYLE) {
      mergedAttrs.TEXTSTYLE = defaults.textStyle;
    }
    if (defaults.dxfAci !== undefined && mergedAttrs.DXF_ACI === undefined) {
      mergedAttrs.DXF_ACI = defaults.dxfAci;
    }
    const enriched: CADText = {
      ...textEntity,
      ...(textEntity.color ? { color: textEntity.color } : defaults.color ? { color: defaults.color } : {}),
      ...(Object.keys(mergedAttrs).length > 0 ? { attributes: mergedAttrs } : {})
    };
    setTexts(prev => [...prev, enriched]);
    await saveEntityToDb('texts', enriched);
    pushHistory('문자 추가');
  };

  const handleConfirmPendingText = async () => {
    if (!pendingTextPlacement) return;
    const clean = pendingTextValue.trim();
    if (!clean) {
      showCadToast('입력할 문자를 작성해 주세요.');
      return;
    }
    const rawH = parseFloat(textHeightInput);
    const finalHeight = !textAutoSize && isFinite(rawH) && rawH > 1e-3
      ? rawH
      : pendingTextPlacement.height;
    const rawRot = parseFloat(textRotationInput);
    const finalRotation = isFinite(rawRot) ? rawRot : pendingTextPlacement.rotation;

    const newText: CADText = {
      id: `txt-${Date.now()}`,
      x: pendingTextPlacement.point.x,
      y: pendingTextPlacement.point.y,
      text: clean,
      height: finalHeight,
      rotation: finalRotation,
      layerId: activeLayerId
    };
    await handleAddText(newText);
    setPendingTextPlacement(null);
    setPendingTextValue('');
  };

  const handleConfirmPendingLeader = async () => {
    if (!pendingLeader) return;
    const clean = pendingLeaderText.trim();
    if (!clean) {
      showCadToast('표시할 글자를 입력해 주세요.');
      return;
    }
    const newLeader = createLeaderPolyline(
      pendingLeader.target,
      pendingLeader.landing,
      clean,
      pendingLeader.textHeight,
      activeLayerId
    );
    await handleAddPolyline(newLeader);
    setPendingLeader(null);
    setPendingLeaderText('');
  };

  const handleSelectTool = useCallback((nextTool: ToolMode) => {
    setActivePoints([]);
    setOffsetTarget(null);
    setPendingLeader(null);
    setPendingLeaderText('');
    setPendingTextPlacement(null);
    setPendingTextValue('');
    if (ejWorkflow && nextTool !== 'select') {
      setEjWorkflow(null);
    }
    if (ejDepthCalcActive && nextTool !== 'select') {
      setEjDepthCalcActive(false);
      setMultiSelectMode(prevMultiSelectRef.current);
    }
    if (ejjWorkflow && nextTool !== 'select') {
      setEjjWorkflow(null);
    }
    if (hspWorkflow && nextTool !== 'select') {
      setHspWorkflow(null);
    }
    if (pendingLispCmd !== null && nextTool !== 'select') {
      setPendingLispCmd(null);
      setMultiSelectMode(prevMultiSelectRef.current);
    }
    if (nextTool === 'join') {
      const validLineIds = new Set([...lines.map(l => l.id), ...polylines.filter(pl => !pl.isClosed).map(pl => pl.id)]);
      setSelectedEntityIds(prev => prev.filter(id => validLineIds.has(id)));
    }
    setTool(nextTool);
  }, [lines, polylines, pendingLispCmd, ejWorkflow, ejDepthCalcActive, ejjWorkflow, hspWorkflow]);

  const handleCreateRectangleByDimension = async () => {
    const w = parseFloat(rectWidthInput);
    const h = parseFloat(rectHeightInput);
    if (!isFinite(w) || !isFinite(h) || Math.abs(w) <= 1e-4 || Math.abs(h) <= 1e-4) {
      showCadToast('가로(W)와 세로(H) 치수(m)를 0이 아닌 값으로 입력해 주세요.');
      return;
    }
    if (activePoints.length === 0) {
      showCadToast('먼저 도면에서 시작점(기준점)을 클릭해 주세요.');
      return;
    }
    const newRect = createRectangleByDimensions(
      activePoints[0],
      w,
      h,
      rectAnchor,
      activeLayerId,
      `사각형_${polylines.length + 1}`
    );
    await handleAddPolyline(newRect);
    setActivePoints([]);
    showCadToast(`${Math.abs(w).toFixed(2)}m × ${Math.abs(h).toFixed(2)}m 사각형을 생성했습니다.`);
  };

  const handleCreateCircleByDimension = async () => {
    const v = parseFloat(circleDimInput);
    if (!isFinite(v) || v <= 1e-4) {
      showCadToast('반지름 또는 지름 치수(m)를 0보다 크게 입력해 주세요.');
      return;
    }
    if (activePoints.length === 0) {
      showCadToast('먼저 도면에서 원의 중심점을 클릭해 주세요.');
      return;
    }
    const radius = circleDimMode === 'diameter' ? v / 2 : v;
    const newCircle = createCirclePolyline(
      activePoints[0],
      radius,
      activeLayerId,
      64,
      `원_${polylines.length + 1}`
    );
    await handleAddPolyline(newCircle);
    setActivePoints([]);
    showCadToast(`반지름 ${radius.toFixed(3)}m 원을 생성했습니다.`);
  };

  const handleCreateEllipseByDimension = async () => {
    const w = parseFloat(ellipseWidthInput);
    const h = parseFloat(ellipseHeightInput);
    if (!isFinite(w) || !isFinite(h) || Math.abs(w) <= 1e-4 || Math.abs(h) <= 1e-4) {
      showCadToast('가로(W)와 세로(H) 지름 치수(m)를 0이 아닌 값으로 입력해 주세요.');
      return;
    }
    if (activePoints.length === 0) {
      showCadToast('먼저 도면에서 기준점(중심 또는 모서리)을 클릭해 주세요.');
      return;
    }
    const newEllipse = createEllipseByDimensions(
      activePoints[0],
      w,
      h,
      ellipseAnchor,
      activeLayerId,
      64,
      `타원_${polylines.length + 1}`
    );
    await handleAddPolyline(newEllipse);
    setActivePoints([]);
    showCadToast(`${Math.abs(w).toFixed(2)}m × ${Math.abs(h).toFixed(2)}m 타원을 생성했습니다.`);
  };

  const applyGeometryMutation = async (description: string, mutation: CADGeometryMutation) => {
    const delLineSet = new Set(mutation.deleteLineIds);
    const delPlSet = new Set(mutation.deletePolylineIds);
    const upsertLineSet = new Set(mutation.upsertLines.map(l => l.id));
    const upsertPlSet = new Set(mutation.upsertPolylines.map(pl => pl.id));
    const upsertPtList = mutation.upsertPoints || [];
    const upsertPgList = mutation.upsertPolygons || [];
    const upsertTxtList = mutation.upsertTexts || [];
    const upsertPtSet = new Set(upsertPtList.map(p => p.id));
    const upsertPgSet = new Set(upsertPgList.map(pg => pg.id));
    const upsertTxtSet = new Set(upsertTxtList.map(t => t.id));

    if (upsertPtList.length > 0) {
      setPoints(prev => [...prev.filter(p => !upsertPtSet.has(p.id)), ...upsertPtList]);
    }
    setLines(prev => [
      ...prev.filter(l => !delLineSet.has(l.id) && !upsertLineSet.has(l.id)),
      ...mutation.upsertLines
    ]);
    setPolylines(prev => [
      ...prev.filter(pl => !delPlSet.has(pl.id) && !upsertPlSet.has(pl.id)),
      ...mutation.upsertPolylines
    ]);
    if (upsertPgList.length > 0) {
      setPolygons(prev => [...prev.filter(pg => !upsertPgSet.has(pg.id)), ...upsertPgList]);
    }
    if (upsertTxtList.length > 0) {
      setTexts(prev => [...prev.filter(t => !upsertTxtSet.has(t.id)), ...upsertTxtList]);
    }
    setSelectedEntityIds(prev => prev.filter(id => !delLineSet.has(id) && !delPlSet.has(id)));

    if (currentProjectId !== null) {
      const pid = currentProjectId;
      await Promise.all([
        mutation.deleteLineIds.length > 0 ? db.lines.where('id').anyOf(mutation.deleteLineIds as any).delete() : Promise.resolve(),
        mutation.deletePolylineIds.length > 0 ? db.polylines.where('id').anyOf(mutation.deletePolylineIds as any).delete() : Promise.resolve(),
        mutation.upsertLines.length > 0 ? db.lines.bulkPut(mutation.upsertLines.map(l => ({ ...l, projectId: pid }))) : Promise.resolve(),
        mutation.upsertPolylines.length > 0 ? db.polylines.bulkPut(mutation.upsertPolylines.map(pl => ({ ...pl, projectId: pid }))) : Promise.resolve(),
        upsertPtList.length > 0 ? db.points.bulkPut(upsertPtList.map(p => ({ ...p, projectId: pid }))) : Promise.resolve(),
        upsertPgList.length > 0 ? db.polygons.bulkPut(upsertPgList.map(pg => ({ ...pg, projectId: pid }))) : Promise.resolve(),
        upsertTxtList.length > 0 ? db.texts.bulkPut(upsertTxtList.map(t => ({ ...t, projectId: pid }))) : Promise.resolve(),
      ]);
    }

    pushHistory(description);
    if (mutation.message) {
      showCadToast(mutation.message);
    }
  };

  const handleExecuteJoin = async () => {
    const { mutation, error } = joinLinearEntities(selectedEntityIds, lines, polylines, layers, 0.01);
    if (error || !mutation) {
      showCadToast(error || '결합할 수 있는 선이 없습니다.');
      return;
    }
    await applyGeometryMutation('선 결합 (Join)', mutation);
    setSelectedEntityIds(mutation.upsertPolylines.map(pl => pl.id));
  };

  const handleExecuteNumericMove = async () => {
    const dx = moveDxInput.trim() === '' ? 0 : parseFloat(moveDxInput);
    const dy = moveDyInput.trim() === '' ? 0 : parseFloat(moveDyInput);
    const { mutation, error } = moveEntitiesByDelta(selectedEntityIds, dx, dy, {
      points,
      lines,
      polylines,
      polygons,
      texts,
      layers
    });
    if (error || !mutation) {
      showCadToast(error || '이동할 수 없습니다.');
      return;
    }
    await applyGeometryMutation('객체 이동 (Move)', mutation);
    setActivePoints([]);
  };

  const handleExecuteNumericRotate = async (overrideAngleDeg?: number, overrideInPlace?: boolean) => {
    const rawAngle = overrideAngleDeg !== undefined
      ? overrideAngleDeg
      : (rotateAngleInput.trim() === '' ? 0 : parseFloat(rotateAngleInput));
    const useInPlace = overrideInPlace !== undefined ? overrideInPlace : rotateInPlace;
    const base =
      activePoints.length > 0
        ? activePoints[0]
        : computeSelectionCenter(selectedEntityIds, { points, lines, polylines, polygons, texts }) || { x: 0, y: 0 };
    const { mutation, error } = rotateEntitiesAroundBase(
      selectedEntityIds,
      base,
      rawAngle,
      { points, lines, polylines, polygons, texts, layers },
      { inPlace: useInPlace }
    );
    if (error || !mutation) {
      showCadToast(error || '회전할 수 없습니다.');
      return;
    }
    await applyGeometryMutation('객체 회전 (Rotate)', mutation);
    setActivePoints([]);
    if (mutation.message) {
      showCadToast(mutation.message);
      appendCadCmdLog(mutation.message, 'ok');
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedEntityIds.length === 0 || currentProjectId === null) return;
    const idSet = new Set(selectedEntityIds);
    
    // UI state removal
    setPoints(pts => pts.filter(p => !idSet.has(p.id)));
    setLines(ls => ls.filter(l => !idSet.has(l.id)));
    setPolylines(pls => pls.filter(p => !idSet.has(p.id)));
    setPolygons(pgs => pgs.filter(p => !idSet.has(p.id)));
    setTexts(txts => txts.filter(t => !idSet.has(t.id)));
    
    // DB removal
    await Promise.all([
      db.points.where('id').anyOf(selectedEntityIds as any).delete(),
      db.lines.where('id').anyOf(selectedEntityIds as any).delete(),
      db.polylines.where('id').anyOf(selectedEntityIds as any).delete(),
      db.polygons.where('id').anyOf(selectedEntityIds as any).delete(),
      db.texts.where('id').anyOf(selectedEntityIds as any).delete(),
    ]);

    setSelectedEntityIds([]);
    pushHistory(`선택 객체 ${selectedEntityIds.length}개 삭제`);
  };

  const handleBatchChangeLayer = async (targetLayerId: string) => {
    if (!targetLayerId || selectedEntityIds.length === 0 || currentProjectId === null) return;
    const idSet = new Set(selectedEntityIds);

    setPoints(prev => prev.map(p => idSet.has(p.id) ? { ...p, layerId: targetLayerId } : p));
    setLines(prev => prev.map(l => idSet.has(l.id) ? { ...l, layerId: targetLayerId } : l));
    setPolylines(prev => prev.map(pl => idSet.has(pl.id) ? { ...pl, layerId: targetLayerId } : pl));
    setPolygons(prev => prev.map(pg => idSet.has(pg.id) ? { ...pg, layerId: targetLayerId } : pg));
    setTexts(prev => prev.map(t => idSet.has(t.id) ? { ...t, layerId: targetLayerId } : t));

    const ptsToUpdate = points.filter(p => idSet.has(p.id)).map(p => ({ ...p, layerId: targetLayerId, projectId: currentProjectId }));
    const linesToUpdate = lines.filter(l => idSet.has(l.id)).map(l => ({ ...l, layerId: targetLayerId, projectId: currentProjectId }));
    const plsToUpdate = polylines.filter(pl => idSet.has(pl.id)).map(pl => ({ ...pl, layerId: targetLayerId, projectId: currentProjectId }));
    const pgsToUpdate = polygons.filter(pg => idSet.has(pg.id)).map(pg => ({ ...pg, layerId: targetLayerId, projectId: currentProjectId }));
    const txtsToUpdate = texts.filter(t => idSet.has(t.id)).map(t => ({ ...t, layerId: targetLayerId, projectId: currentProjectId }));

    await Promise.all([
      ptsToUpdate.length > 0 ? db.points.bulkPut(ptsToUpdate) : Promise.resolve(),
      linesToUpdate.length > 0 ? db.lines.bulkPut(linesToUpdate) : Promise.resolve(),
      plsToUpdate.length > 0 ? db.polylines.bulkPut(plsToUpdate) : Promise.resolve(),
      pgsToUpdate.length > 0 ? db.polygons.bulkPut(pgsToUpdate) : Promise.resolve(),
      txtsToUpdate.length > 0 ? db.texts.bulkPut(txtsToUpdate) : Promise.resolve(),
    ]);

    pushHistory(`선택 객체 ${selectedEntityIds.length}개 레이어 일괄 변경`);
  };

  const handleUpdateEntityAttributes = async (updates: { id: string; type: EntityType; name?: string; height?: number; rotation?: number; attributes: Record<string, string | number> }[]) => {
    if (updates.length === 0) return;
    const updateMap = new Map(updates.map(u => [u.id, u]));
    const resolvedPointUpdates = new Map<string, { name: string; attributes: Record<string, string | number> }>();

    const redundantOrColorKeys = new Set([
      'id', 'name', 'title', 'text', 'layer', 'layerid',
      'dxftype', 'issurveynode', 'isclosed', 'z',
      'color', 'marker-color', 'stroke', 'stroke-width'
    ]);

    updates.forEach(u => {
      const cleanedInput: Record<string, string | number> = {};
      Object.entries(u.attributes || {}).forEach(([k, v]) => {
        if (!redundantOrColorKeys.has(k.trim().toLowerCase())) {
          cleanedInput[k] = v;
        }
      });

      if (u.type === 'point') {
        const existingPt = points.find(p => p.id === u.id);
        const attrText = cleanedInput.TEXTSTRING !== undefined ? String(cleanedInput.TEXTSTRING).trim() : '';
        const nameChanged = u.name !== undefined && existingPt && u.name !== existingPt.name;
        const finalName = nameChanged ? u.name! : (attrText || u.name || existingPt?.name || '');
        const rawH = Number(cleanedInput.TEXTHEIGHT ?? cleanedInput.textheight ?? existingPt?.attributes?.TEXTHEIGHT ?? 1);
        const finalAttrs: Record<string, string | number> = {
          ...cleanedInput,
          TEXTSTRING: nameChanged ? finalName : (attrText || finalName),
          TEXTHEIGHT: Number.isFinite(rawH) && rawH > 0 ? rawH : 1,
          'marker-symbol': String(cleanedInput['marker-symbol'] || existingPt?.attributes?.['marker-symbol'] || 'circle'),
          'marker-size': String(cleanedInput['marker-size'] || existingPt?.attributes?.['marker-size'] || 'medium')
        };
        resolvedPointUpdates.set(u.id, { name: finalName, attributes: finalAttrs });
      } else {
        u.attributes = cleanedInput;
      }
    });

    // 1. Update UI State
    setPoints(prev => prev.map(p => {
      const rp = resolvedPointUpdates.get(p.id);
      return rp ? { ...p, name: rp.name || p.name, attributes: rp.attributes } : p;
    }));
    setLines(prev => prev.map(l => {
      const u = updateMap.get(l.id);
      return (u && u.type === 'line') ? { ...l, name: u.name || l.name, attributes: u.attributes } : l;
    }));
    setPolylines(prev => prev.map(pl => {
      const u = updateMap.get(pl.id);
      return (u && u.type === 'polyline') ? { ...pl, name: u.name || pl.name, attributes: u.attributes } : pl;
    }));
    setPolygons(prev => prev.map(pg => {
      const u = updateMap.get(pg.id);
      return (u && u.type === 'polygon') ? { ...pg, name: u.name || pg.name, attributes: u.attributes } : pg;
    }));
    setTexts(prev => prev.map(t => {
      const u = updateMap.get(t.id);
      if (!u || u.type !== 'text') return t;
      return {
        ...t,
        text: u.name || t.text,
        ...(u.height !== undefined && Number.isFinite(u.height) && u.height > 0 ? { height: u.height } : {}),
        ...(u.rotation !== undefined && Number.isFinite(u.rotation) ? { rotation: u.rotation } : {}),
        attributes: u.attributes
      };
    }));

    // 2. Persist to DB
    if (currentProjectId !== null) {
      const dbUpdates: Promise<any>[] = [];
      
      updates.forEach(u => {
        let collection: any;
        switch (u.type) {
          case 'point': collection = db.points; break;
          case 'line': collection = db.lines; break;
          case 'polyline': collection = db.polylines; break;
          case 'polygon': collection = db.polygons; break;
          case 'text': collection = db.texts; break;
        }
        
        if (collection) {
          const rp = u.type === 'point' ? resolvedPointUpdates.get(u.id) : undefined;
          const updateObj: any = { attributes: rp ? rp.attributes : u.attributes, projectId: currentProjectId };
          const nextName = rp ? rp.name : u.name;
          if (nextName) {
            if (u.type === 'text') updateObj.text = nextName;
            else updateObj.name = nextName;
          }
          if (u.type === 'text') {
            if (u.height !== undefined && Number.isFinite(u.height) && u.height > 0) updateObj.height = u.height;
            if (u.rotation !== undefined && Number.isFinite(u.rotation)) updateObj.rotation = u.rotation;
          }
          dbUpdates.push(collection.where('id').equals(u.id).modify(updateObj));
        }
      });

      await Promise.all(dbUpdates);
    }

    pushHistory(`객체 속성(OD) ${updates.length}개 수정`);
  };

  const handleCreateSampleData = async () => {
    // 1. Ensure project exists
    let pid = currentProjectId;
    if (pid === null) {
      pid = await db.projects.add({ name: '샘플 현장 데이터', createdAt: Date.now(), updatedAt: Date.now() });
      const layersToSave = layers.length > 0 ? layers : DEFAULT_LAYERS;
      await db.layers.bulkPut(layersToSave.map(l => ({ ...l, projectId: pid! })));
    }

    // 2. Sample Manhole (Point)
    const manhole: CADPoint = {
      id: `sample-pt-${Date.now()}-1`,
      name: '맨홀_MH01',
      x: 100, y: 100, z: 15.5,
      layerId: activeLayerId,
      isSurveyNode: true,
      attributes: {
        'TEXTSTRING': '맨홀_MH01',
        'TEXTHEIGHT': 1,
        'marker-symbol': 'circle',
        'marker-size': 'medium',
        '시설종류': '맨홀',
        '규격': 'D600',
        '재질': '철근콘크리트',
        '심도': '1.5',
        '상태': '양호',
        '비고': '샘플 데이터'
      }
    };

    // 3. Sample Utility Pole (Point)
    const pole: CADPoint = {
      id: `sample-pt-${Date.now()}-2`,
      name: '전주_P12',
      x: 120, y: 110,
      layerId: activeLayerId,
      isSurveyNode: true,
      attributes: {
        'TEXTSTRING': '전주_P12',
        'TEXTHEIGHT': 1,
        'marker-symbol': 'circle',
        'marker-size': 'medium',
        '시설종류': '전주',
        '규격': '12m',
        '재질': '콘크리트',
        '상태': '보통',
        '비고': '샘플 전주'
      }
    };

    // 4. Sample Pipeline (Line)
    const pipeline: CADLine = {
      id: `sample-ln-${Date.now()}`,
      name: '상수관로_L01',
      start: { x: 100, y: 100 },
      end: { x: 120, y: 110 },
      layerId: activeLayerId,
      attributes: {
        '시설구분': '상수관',
        '규격': 'D100',
        '재질': 'PE',
        '매설심도': '1.2',
        '상태': '양호'
      }
    };

    setPoints(prev => [...prev, manhole, pole]);
    setLines(prev => [...prev, pipeline]);

    await Promise.all([
      db.points.bulkPut([{ ...manhole, projectId: pid! }, { ...pole, projectId: pid! }]),
      db.lines.put({ ...pipeline, projectId: pid! })
    ]);

    if (currentProjectId === null) {
      lastZoomedProjectRef.current = pid!;
      setCurrentProjectId(pid!);
    }

    handleZoomExtents([manhole, pole]);
    pushHistory('샘플 데이터 생성');
    alert('맨홀, 전주, 관로 샘플 데이터가 생성되었습니다.');
  };

  const handleDeletePoint = async (id: string) => {
    setPoints(pts => pts.filter(p => p.id !== id));
    await db.points.where('id').equals(id as any).delete();
    pushHistory('측점 삭제');
  };

  const handleClearAllPoints = async () => {
    if (currentProjectId === null) return;
    setPoints([]);
    await db.points.where('projectId').equals(currentProjectId).delete();
    pushHistory('모든 측점 삭제');
  };

  const clearEntireDatabase = async () => {
    localStorage.removeItem('last_project_id');
    await Promise.all([
      db.projects.clear(),
      db.layers.clear(),
      db.points.clear(),
      db.lines.clear(),
      db.polylines.clear(),
      db.polygons.clear(),
      db.texts.clear()
    ]);
  };

  /**
   * Centralized Import Logic: Unified Data Management for DXF, SHP, CSV, GeoJSON
   * This ensures all sources are stored in the same IndexedDB schema and state.
   */
  const handleImportUnifiedData = async (data: UnifiedCADData, append: boolean) => {
    let pid = currentProjectId;

    if (!append) {
      // User requested "Replace Mode": 
      // 1. Purge the entire IndexedDB to prevent "junk projects" accumulation
      await clearEntireDatabase();
      
      // 2. Clear current UI transient state & previous undo history
      setSelectedEntityIds([]); 
      setMultiSelectMode(false);
      setActivePoints([]); 
      setHistory([]);
      setHistoryIndex(-1);
      
      // 3. Create fresh project record
      pid = await db.projects.add({ 
        name: data.layerName || '현장 프로젝트', 
        createdAt: Date.now(), 
        updatedAt: Date.now(),
        ...(data.dxfMeta ? { dxfMeta: data.dxfMeta } : {})
      });
      setDxfMeta(data.dxfMeta);

      // 4. Atomic Database Transaction for Replace (all data)
      const p = pid!;
      const incomingLayers = data.layers && data.layers.length > 0 ? data.layers : DEFAULT_LAYERS;
      
      await Promise.all([
        db.layers.bulkPut(incomingLayers.map(ly => ({ ...ly, projectId: p }))),
        db.points.bulkPut(data.points.map(pt => ({ ...pt, projectId: p }))),
        db.lines.bulkPut(data.lines.map(ln => ({ ...ln, projectId: p }))),
        db.polylines.bulkPut(data.polylines.map(pln => ({ ...pln, projectId: p }))),
        db.polygons.bulkPut(data.polygons.map(pgy => ({ ...pgy, projectId: p }))),
        (data.texts || []).length > 0 ? db.texts.bulkPut(data.texts!.map(txt => ({ ...txt, projectId: p }))) : Promise.resolve()
      ]);

      setCurrentProjectId(pid!);
    } else {
      // Append Mode
      const wasNullProject = pid === null;
      const isEmptyCanvas =
        points.length === 0 &&
        lines.length === 0 &&
        polylines.length === 0 &&
        polygons.length === 0 &&
        texts.length === 0;
      const baseExistingLayers = layers.length > 0 ? layers : DEFAULT_LAYERS;
      const mergedMeta = mergeDxfDrawingMeta(isEmptyCanvas ? undefined : dxfMeta, data.dxfMeta);
      setDxfMeta(mergedMeta);

      if (pid === null) {
        pid = await db.projects.add({ 
          name: data.layerName || '현장 프로젝트', 
          createdAt: Date.now(), 
          updatedAt: Date.now(),
          ...(mergedMeta ? { dxfMeta: mergedMeta } : {})
        });
        await db.layers.bulkPut(baseExistingLayers.map(l => ({ ...l, projectId: pid! })));
      } else if (data.dxfMeta) {
        await db.projects.update(pid, { dxfMeta: mergedMeta, updatedAt: Date.now() });
      }

      const incomingLayers = data.layers && data.layers.length > 0 ? data.layers : DEFAULT_LAYERS;

      // Robust Append/Merge Logic
      const idMap = new Map<string, string>();
      const existingLayersById = new Map(baseExistingLayers.map(l => [l.id, l]));
      const existingLayersByName = new Map(baseExistingLayers.map(l => [l.name.trim(), l]));
      const layersToAppend: CADLayer[] = [];

      incomingLayers.forEach((newLayer: CADLayer) => {
        const nameKey = newLayer.name.trim();
        const existing = existingLayersById.get(newLayer.id) || existingLayersByName.get(nameKey);
        if (existing) {
          idMap.set(newLayer.id, existing.id);
          const mergedLayer = mergeLayerCadDefaults(existing, newLayer, wasNullProject || isEmptyCanvas);
          if (JSON.stringify(mergedLayer) !== JSON.stringify(existing)) {
            layersToAppend.push(mergedLayer);
          }
        } else {
          layersToAppend.push(newLayer);
          idMap.set(newLayer.id, newLayer.id);
        }
      });

      const remap = <T extends { layerId: string }>(items: T[]): T[] => 
        items.map(item => ({ ...item, layerId: idMap.get(item.layerId) || item.layerId }));

      const finalPoints = remap(data.points);
      const finalLines = remap(data.lines);
      const finalPolylines = remap(data.polylines);
      const finalPolygons = remap(data.polygons);
      const finalTexts = remap(data.texts || []);

      // Atomic Database Transaction for Append BEFORE updating currentProjectId
      await Promise.all([
        layersToAppend.length > 0 ? db.layers.bulkPut(layersToAppend.map(l => ({ ...l, projectId: pid! }))) : Promise.resolve(),
        db.points.bulkPut(finalPoints.map(p => ({ ...p, projectId: pid! }))),
        db.lines.bulkPut(finalLines.map(l => ({ ...l, projectId: pid! }))),
        db.polylines.bulkPut(finalPolylines.map(pl => ({ ...pl, projectId: pid! }))),
        db.polygons.bulkPut(finalPolygons.map(pg => ({ ...pg, projectId: pid! }))),
        finalTexts.length > 0 ? db.texts.bulkPut(finalTexts.map(t => ({ ...t, projectId: pid! }))) : Promise.resolve()
      ]);

      if (wasNullProject) {
        lastZoomedProjectRef.current = pid!;
        setCurrentProjectId(pid!);
      }
    }

    // Zoom and finish
    const zoomTargets = data.points.length > 0
      ? data.points
      : [
          ...data.lines.flatMap(l => [l.start, l.end]),
          ...data.polylines.flatMap(pl => pl.points),
          ...data.polygons.flatMap(pg => pg.points)
        ];
    setTimeout(() => {
      handleZoomExtents(zoomTargets);
    }, 200);
    if (append) {
      pushHistory(`${data.layerName || '데이터'} 불러오기`);
    } else {
      const incomingLayers = data.layers && data.layers.length > 0 ? data.layers : DEFAULT_LAYERS;
      setHistory([{
        layers: incomingLayers,
        points: data.points,
        lines: data.lines,
        polylines: data.polylines,
        polygons: data.polygons,
        texts: data.texts || [],
        description: `${data.layerName || '데이터'} 불러오기`
      }]);
      setHistoryIndex(0);
    }
  };

  const handleImportCSVPoints = async (
    newPoints: CADPoint[],
    append: boolean,
    targetLayer?: CADLayer,
    options?: { zOnlyMergeByXY?: boolean }
  ) => {
    if (options?.zOnlyMergeByXY && append) {
      const fmtCoord3 = (val: number): string => {
        const rounded = Number(val.toFixed(3));
        return (Object.is(rounded, -0) || rounded === 0 ? 0 : rounded).toFixed(3);
      };
      const makeXYKey3 = (x: number, y: number): string => `${fmtCoord3(x)}|${fmtCoord3(y)}`;

      const zByXY = new Map<string, number>();
      newPoints.forEach(np => {
        if (np.z !== undefined && Number.isFinite(np.z) && Number.isFinite(np.x) && Number.isFinite(np.y)) {
          zByXY.set(makeXYKey3(np.x, np.y), np.z);
        }
      });

      if (zByXY.size === 0) {
        showCadToast('추가할 유효한 Z값이 없습니다.');
        return;
      }

      const updatedExisting: CADPoint[] = [];
      const nextPoints = points.map(pt => {
        const matchedZ = zByXY.get(makeXYKey3(pt.x, pt.y));
        if (matchedZ !== undefined) {
          const updated: CADPoint = { ...pt, z: matchedZ };
          updatedExisting.push(updated);
          return updated;
        }
        return pt;
      });

      if (updatedExisting.length === 0) {
        showCadToast('X, Y 소수점 3자리까지 일치하는 기존 측점이 없습니다.');
        return;
      }

      pushHistory(`기존 측점 ${updatedExisting.length}개 Z값 추가`);
      setPoints(nextPoints);

      if (currentProjectId !== null) {
        await db.points.bulkPut(updatedExisting.map(p => ({ ...p, projectId: currentProjectId })));
      }
      showCadToast(`기존 측점 ${updatedExisting.length}개에 Z값을 추가했습니다.`);
      return;
    }

    const csvLayers = targetLayer
      ? !append && targetLayer.id !== 'layer-0'
        ? [DEFAULT_LAYERS[0], targetLayer]
        : [targetLayer]
      : [];
    await handleImportUnifiedData({
      points: newPoints,
      lines: [],
      polylines: [],
      polygons: [],
      texts: [],
      layers: csvLayers,
      layerName: 'CSV/Excel 데이터'
    }, append);
    if (targetLayer) {
      setActiveLayerId(targetLayer.id);
    }
  };

  const handleImportSHP = async (data: UnifiedCADData, append: boolean) => {
    await handleImportUnifiedData(data, append);
  };

  const selLinesCount = useMemo(() => {
    if (selectedEntityIds.length === 0) return 0;
    const selSet = new Set(selectedEntityIds);
    let count = 0;
    for (let i = 0; i < lines.length; i++) if (selSet.has(lines[i].id)) count++;
    for (let i = 0; i < polylines.length; i++) if (selSet.has(polylines[i].id)) count++;
    return count;
  }, [selectedEntityIds, lines, polylines]);

  const selectedSinglePoint = useMemo(() => {
    if (selectedEntityIds.length !== 1) return null;
    return points.find(p => p.id === selectedEntityIds[0]) || null;
  }, [selectedEntityIds, points]);

  const measureCumulative = useMemo(() => {
    if (tool !== 'measure' || activePoints.length < 2) return 0;
    let sum = 0;
    for (let i = 0; i < activePoints.length - 1; i++) {
      sum += distance2D(activePoints[i], activePoints[i + 1]);
    }
    return sum;
  }, [tool, activePoints]);

  const handleRefreshApp = useCallback(async () => {
    const result = await forceRefreshAppFromServer();
    if (!result.refreshed) {
      showCadToast('오프라인 상태입니다. 저장된 도면과 현재 버전을 유지합니다.');
    }
  }, [showCadToast]);

  const handleCursorMove = useCallback((world: Point2D | null, snap: SnapPoint | null) => {
    setCursorWorld(world);
    setActiveSnap(snap);
  }, []);

  const persistLayerVisibilities = useCallback(async (nextLayers: CADLayer[]) => {
    setLayers(nextLayers);
    if (currentProjectId !== null) {
      await Promise.all(
        nextLayers.map(l => db.layers.where('id').equals(l.id).modify({ visible: l.visible }))
      );
    }
  }, [currentProjectId]);

  const executeLispOnSelection = useCallback(async (
    cmd: Exclude<LispCommandKind, 'an'>,
    ids: string[]
  ) => {
    const bundle = collectSelectedEntities(ids, { points, lines, polylines, polygons, texts });
    if (bundle.totalCount === 0) {
      const msg = `${cmd.toUpperCase()}: 선택된 객체가 없습니다.`;
      appendCadCmdLog(msg, 'error');
      showCadToast(msg);
      return;
    }

    if (cmd === 'en') {
      const nextLayers = computeIsolatedLayers(layers, bundle.layerIds);
      await persistLayerVisibilities(nextLayers);
      setSelectedEntityIds([]);
      const visibleCount = nextLayers.filter(l => l.visible).length;
      const msg = `EN 완료: 선택한 ${bundle.layerIds.size}개 레이어만 표시 (표시 ${visibleCount}/${nextLayers.length})`;
      appendCadCmdLog(msg, 'ok');
      showCadToast(msg);
      return;
    }

    if (cmd === 'ef') {
      const nextLayers = computeHiddenLayers(layers, bundle.layerIds);
      await persistLayerVisibilities(nextLayers);
      setSelectedEntityIds([]);
      const msg = `EF 완료: 선택한 ${bundle.layerIds.size}개 레이어를 숨겼습니다.`;
      appendCadCmdLog(msg, 'ok');
      showCadToast(msg);
      return;
    }

    if (cmd === 'odb') {
      setOdbBundle(bundle);
      appendCadCmdLog(`ODB: ${bundle.totalCount}개 객체 선택됨 · SHP(.zip) / DXF 형식 선택`, 'ok');
      return;
    }

    if (cmd === 'llp') {
      const summary = computeLinearTotalLength(ids, { points, lines, polylines, polygons, texts });
      if (summary.totalLinearCount === 0) {
        const msg = 'LLP: 선택된 선형 객체(직선·연속선·폴리곤)가 없습니다.';
        appendCadCmdLog(msg, 'error');
        showCadToast(msg);
        return;
      }
      setLlpResult(summary);
      const parts: string[] = [];
      if (summary.lineCount > 0) parts.push(`직선 ${summary.lineCount}`);
      if (summary.polylineCount > 0) parts.push(`연속선 ${summary.polylineCount}`);
      if (summary.polygonCount > 0) parts.push(`폴리곤 ${summary.polygonCount}`);
      const msg = `LLP 총 연장: ${summary.totalLength.toFixed(3)} m (${parts.join(', ')})`;
      appendCadCmdLog(msg, 'ok');
      showCadToast(msg);
    }
  }, [points, lines, polylines, polygons, texts, layers, persistLayerVisibilities, appendCadCmdLog, showCadToast]);

  const finishPendingLisp = useCallback(async () => {
    if (!pendingLispCmd) return;
    const cmd = pendingLispCmd;
    if (selectedEntityIds.length === 0) {
      const msg = `${cmd.toUpperCase()}: 객체를 먼저 선택하세요 (ESC 취소).`;
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
      return;
    }
    setPendingLispCmd(null);
    setMultiSelectMode(prevMultiSelectRef.current);
    await executeLispOnSelection(cmd, selectedEntityIds);
  }, [pendingLispCmd, selectedEntityIds, executeLispOnSelection, appendCadCmdLog, showCadToast]);

  executePendingLispRef.current = () => {
    void finishPendingLisp();
  };

  const cancelPendingLisp = useCallback(() => {
    if (pendingLispCmd) {
      appendCadCmdLog(`${pendingLispCmd.toUpperCase()} 취소`, 'info');
    }
    setPendingLispCmd(null);
    setMultiSelectMode(prevMultiSelectRef.current);
  }, [pendingLispCmd, appendCadCmdLog]);

  const startOrExecuteLisp = useCallback(async (cmd: LispCommandKind) => {
    setLlpResult(null);
    if (cmd === 'an') {
      const nextLayers = computeAllLayersVisible(layers);
      await persistLayerVisibilities(nextLayers);
      setPendingLispCmd(null);
      const msg = `AN 완료: 모든 레이어(${nextLayers.length}개)를 표시했습니다.`;
      appendCadCmdLog(msg, 'ok');
      showCadToast(msg);
      return;
    }

    // Noun-verb: if entities are already selected, execute right away
    if (selectedEntityIds.length > 0 && pendingLispCmd === null) {
      await executeLispOnSelection(cmd, selectedEntityIds);
      return;
    }

    // Verb-noun: switch to multi-select mode and wait for Enter
    prevMultiSelectRef.current = multiSelectMode;
    setPendingLispCmd(cmd);
    setTool('select');
    setMultiSelectMode(true);
    const labelMap: Record<Exclude<LispCommandKind, 'an'>, string> = {
      en: 'EN: 남길 레이어의 객체를 선택(다중 가능) 후 Enter를 누르세요.',
      ef: 'EF: 숨길 레이어의 객체를 선택(다중 가능) 후 Enter를 누르세요.',
      odb: 'ODB: 내보낼 객체를 선택(다중 가능) 후 Enter를 누르세요.',
      llp: 'LLP: 길이를 계산할 선형 객체를 선택(다중 가능) 후 Enter를 누르세요.'
    };
    appendCadCmdLog(labelMap[cmd], 'info');
    showCadToast(labelMap[cmd]);
  }, [layers, persistLayerVisibilities, selectedEntityIds, pendingLispCmd, multiSelectMode, executeLispOnSelection, appendCadCmdLog, showCadToast]);

  const findPreselectedEjLinear = useCallback((): CADLine | CADPolyline | null => {
    if (selectedEntityIds.length !== 1) return null;
    const id = selectedEntityIds[0];
    return lines.find(l => l.id === id) || polylines.find(pl => pl.id === id) || null;
  }, [selectedEntityIds, lines, polylines]);

  const hasPreselectedEjLinear = useMemo(() => findPreselectedEjLinear() !== null, [findPreselectedEjLinear]);

  const handleOpenEj = useCallback(() => {
    setLlpResult(null);
    if (pendingLispCmd !== null) {
      setPendingLispCmd(null);
      setMultiSelectMode(prevMultiSelectRef.current);
    }
    setEjWorkflow(null);
    setEjDepthCalcActive(false);
    setEjjWorkflow(null);
    setHspWorkflow(null);
    setHspModalOpen(false);
    setEjSettings(prev => ({ ...prev, simdo: '' }));
    setEjModalOpen(true);
  }, [pendingLispCmd]);

  const ejDepthCalcPreview = useMemo(() => {
    if (!ejDepthCalcActive) return { count: 0, values: [], averageStr: '' };
    return computeSelectedDepthAverage(selectedEntityIds, texts, points);
  }, [ejDepthCalcActive, selectedEntityIds, texts, points]);

  const handleRequestEjDepthCalc = useCallback((draftSettings: EjSettings) => {
    setEjSettings(draftSettings);
    ejDepthCalcPrevSelectionRef.current = selectedEntityIds;
    prevMultiSelectRef.current = multiSelectMode;
    setEjModalOpen(false);
    setEjDepthCalcActive(true);
    setTool('select');
    setMultiSelectMode(true);
    setSelectedEntityIds([]);
    const msg = 'EJ 심도계산: 심도 문자(TEXT)를 클릭 또는 영역 선택 후 평균 적용(Enter)을 누르세요.';
    appendCadCmdLog(msg, 'info');
    showCadToast(msg);
  }, [selectedEntityIds, multiSelectMode, appendCadCmdLog, showCadToast]);

  const handleFinishEjDepthCalc = useCallback(() => {
    if (!ejDepthCalcActive) return;
    const result = computeSelectedDepthAverage(selectedEntityIds, texts, points);
    if (result.count > 0) {
      setEjSettings(prev => ({ ...prev, simdo: result.averageStr }));
      const msg = `[EJ] 평균 심도 계산값: ${result.averageStr}m (${result.count}개)`;
      appendCadCmdLog(msg, 'ok');
      showCadToast(msg);
    } else {
      const msg = '[EJ] 선택된 텍스트 중 유효한 심도값이 없습니다.';
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
    }
    setEjDepthCalcActive(false);
    setMultiSelectMode(prevMultiSelectRef.current);
    setSelectedEntityIds(ejDepthCalcPrevSelectionRef.current);
    setEjModalOpen(true);
  }, [ejDepthCalcActive, selectedEntityIds, texts, points, appendCadCmdLog, showCadToast]);

  finishEjDepthCalcRef.current = handleFinishEjDepthCalc;

  const handleCancelEjDepthCalc = useCallback(() => {
    if (!ejDepthCalcActive) return;
    setEjDepthCalcActive(false);
    setMultiSelectMode(prevMultiSelectRef.current);
    setSelectedEntityIds(ejDepthCalcPrevSelectionRef.current);
    setEjModalOpen(true);
    appendCadCmdLog('EJ 심도계산 취소', 'info');
  }, [ejDepthCalcActive, appendCadCmdLog]);

  const handleOpenEjj = useCallback(() => {
    setLlpResult(null);
    if (pendingLispCmd !== null) {
      setPendingLispCmd(null);
      setMultiSelectMode(prevMultiSelectRef.current);
    }
    setEjWorkflow(null);
    setEjDepthCalcActive(false);
    setEjModalOpen(false);
    setHspWorkflow(null);
    setHspModalOpen(false);

    if (selectedEntityIds.length === 1) {
      const targetId = selectedEntityIds[0];
      const preText = texts.find(t => t.id === targetId);
      const prePt = preText ? undefined : points.find(p => p.id === targetId);
      const preStr = preText ? preText.text : prePt ? String(prePt.attributes?.TEXTSTRING ?? prePt.name ?? '') : '';
      const preLayerId = preText ? preText.layerId : prePt?.layerId || '';
      if (preStr.includes('/L') && preLayerId) {
        const layerName = layers.find(l => l.id === preLayerId)?.name || '';
        setEjjWorkflow({
          step: 'choosePrecision',
          textId: targetId,
          layerId: preLayerId,
          layerName,
          sampleText: preStr
        });
        const msg = `EJJ: [${layerName || '선택 레이어'}] 연장 표시 형식을 선택하세요 (기본: 소수점 1자리 / Enter)`;
        appendCadCmdLog(msg, 'info');
        showCadToast(msg);
        return;
      }
    }

    setEjjWorkflow({
      step: 'selectText',
      textId: null,
      layerId: null,
      layerName: '',
      sampleText: ''
    });
    setTool('select');
    setMultiSelectMode(false);
    setSelectedEntityIds([]);
    const msg = 'EJJ: 연장값(/L)이 포함된 제원 문자열(TEXT)을 클릭하세요.';
    appendCadCmdLog(msg, 'info');
    showCadToast(msg);
  }, [pendingLispCmd, selectedEntityIds, texts, points, layers, appendCadCmdLog, showCadToast]);

  useEffect(() => {
    if (!ejjWorkflow || ejjWorkflow.step !== 'selectText') return;
    if (selectedEntityIds.length === 0) return;
    const pickedId = selectedEntityIds[0];
    const txt = texts.find(t => t.id === pickedId);
    const pt = txt ? undefined : points.find(p => p.id === pickedId);
    const str = txt ? txt.text : pt ? String(pt.attributes?.TEXTSTRING ?? pt.name ?? '') : '';
    const pickedLayerId = txt ? txt.layerId : pt?.layerId || '';
    if (!str.includes('/L') || !pickedLayerId) {
      setSelectedEntityIds([]);
      showCadToast('EJJ: 연장값(/L)이 포함된 문자(TEXT)를 클릭하세요.');
      return;
    }
    const layerName = layers.find(l => l.id === pickedLayerId)?.name || '';
    setEjjWorkflow({
      step: 'choosePrecision',
      textId: pickedId,
      layerId: pickedLayerId,
      layerName,
      sampleText: str
    });
    const msg = `EJJ: [${layerName || '선택 레이어'}] 연장 표시 형식 선택 (소수점 1자리 / 정수)`;
    appendCadCmdLog(msg, 'info');
    showCadToast(msg);
  }, [ejjWorkflow, selectedEntityIds, texts, points, layers, appendCadCmdLog, showCadToast]);

  const handleApplyEjjPrecision = useCallback(async (precision: 0 | 1) => {
    if (!ejjWorkflow || !ejjWorkflow.textId) return;
    const result = applyEjjPrecisionBatch({
      selectedTextId: ejjWorkflow.textId,
      precision,
      texts,
      points,
      lines,
      polylines,
      layers,
      dxfMeta
    });

    setEjjWorkflow(null);
    setSelectedEntityIds([]);

    if (result.changedTextCount === 0) {
      const msg = 'EJJ: 변경할 연장(/L) 문자열이 없거나 이미 동일한 형식입니다.';
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
      return;
    }

    const txtMap = new Map(result.updatedTexts.map(t => [t.id, t]));
    const ptMap = new Map(result.updatedPoints.map(p => [p.id, p]));
    const lnMap = new Map(result.updatedLines.map(l => [l.id, l]));
    const plMap = new Map(result.updatedPolylines.map(p => [p.id, p]));

    if (txtMap.size > 0) {
      setTexts(prev => prev.map(t => txtMap.get(t.id) || t));
    }
    if (ptMap.size > 0) {
      setPoints(prev => prev.map(p => ptMap.get(p.id) || p));
    }
    if (lnMap.size > 0) {
      setLines(prev => prev.map(l => lnMap.get(l.id) || l));
    }
    if (plMap.size > 0) {
      setPolylines(prev => prev.map(p => plMap.get(p.id) || p));
    }

    if (currentProjectId !== null) {
      try {
        await Promise.all([
          result.updatedTexts.length > 0
            ? db.texts.bulkPut(result.updatedTexts.map(t => ({ ...t, projectId: currentProjectId })))
            : Promise.resolve(),
          result.updatedPoints.length > 0
            ? db.points.bulkPut(result.updatedPoints.map(p => ({ ...p, projectId: currentProjectId })))
            : Promise.resolve(),
          result.updatedLines.length > 0
            ? db.lines.bulkPut(result.updatedLines.map(l => ({ ...l, projectId: currentProjectId })))
            : Promise.resolve(),
          result.updatedPolylines.length > 0
            ? db.polylines.bulkPut(result.updatedPolylines.map(p => ({ ...p, projectId: currentProjectId })))
            : Promise.resolve()
        ]);
      } catch (err) {
        console.error('EJJ DB save failed:', err);
      }
    }

    pushHistory(precision === 1 ? 'EJJ 연장 소수점 1자리 일괄 변경' : 'EJJ 연장 정수 일괄 변경');
    const precisionLabel = precision === 1 ? '소수점 1자리' : '정수';
    const leaderSuffix = result.adjustedLeaderCount > 0 ? ` · 인출선 ${result.adjustedLeaderCount}개 보정` : '';
    const msg = `[EJJ] ${result.layerName || '선택 레이어'} 문자 ${result.changedTextCount}개 연장값 ${precisionLabel}로 변경 완료${leaderSuffix}`;
    appendCadCmdLog(msg, 'ok');
    showCadToast(msg);
  }, [ejjWorkflow, texts, points, lines, polylines, layers, dxfMeta, currentProjectId, pushHistory, appendCadCmdLog, showCadToast]);

  applyEjjPrecisionRef.current = handleApplyEjjPrecision;

  const handleEjModalConfirm = useCallback((settings: EjSettings, layout: EjLayoutResult) => {
    saveEjSettings(settings);
    setEjSettings(settings);
    setEjModalOpen(false);
    setActivePoints([]);
    setOffsetTarget(null);
    setPendingLeader(null);
    setPendingTextPlacement(null);
    setTool('select');

    const pre = findPreselectedEjLinear();
    if (pre) {
      const targetLength = computeEjTargetLength(pre);
      setEjWorkflow({
        step: 'leaderStart',
        settings,
        layout,
        targetId: pre.id,
        targetLength,
        pt1: null,
        pt2: null,
        leaderPlan: null,
        secPt: null
      });
      const msg = `EJ: 대상 관로(${targetLength.toFixed(1)}m) 선택됨 — 인출 시작점(pt1)을 클릭하세요.`;
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
    } else {
      setEjWorkflow({
        step: 'selectPipe',
        settings,
        layout,
        targetId: null,
        targetLength: 0,
        pt1: null,
        pt2: null,
        leaderPlan: null,
        secPt: null
      });
      const msg = 'EJ: 제원을 입력할 관로(선 또는 폴리라인)를 클릭하세요.';
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
    }
  }, [findPreselectedEjLinear, appendCadCmdLog, showCadToast]);

  const commitEjEntities = useCallback(async (
    wf: EjCanvasWorkflowState,
    secPlan: EjSectionPlan | null
  ) => {
    if (!wf.targetId || !wf.leaderPlan) {
      setEjWorkflow(null);
      return;
    }
    const targetLine = lines.find(l => l.id === wf.targetId);
    const targetPl = targetLine ? undefined : polylines.find(pl => pl.id === wf.targetId);
    const targetEntity = targetLine || targetPl;
    if (!targetEntity) {
      showCadToast('대상 관로를 찾을 수 없어 EJ 작도를 취소했습니다.');
      setEjWorkflow(null);
      return;
    }

    const built = buildEjEntities({
      layers,
      settings: wf.settings,
      layout: wf.layout,
      leaderPlan: wf.leaderPlan,
      sectionPlan: secPlan,
      targetEntity,
      targetLength: wf.targetLength
    });

    const updatedTargetLine = targetLine ? { ...targetLine, attributes: built.targetAttrs } : null;
    const updatedTargetPl = targetPl ? { ...targetPl, attributes: built.targetAttrs } : null;
    const newLinesToAdd = built.connectLine ? [built.connectLine] : [];
    const newPolylinesToAdd = [
      built.leaderPolyline,
      ...(built.sectionRect ? [built.sectionRect] : []),
      ...built.sectionCircles
    ];
    const newTextsToAdd = [
      built.mainText,
      ...(built.subText ? [built.subText] : [])
    ];

    if (built.newLayer) {
      setLayers(prev => [...prev, built.newLayer!]);
    }
    if (updatedTargetLine || newLinesToAdd.length > 0) {
      setLines(prev => [
        ...prev.map(l => (updatedTargetLine && l.id === updatedTargetLine.id ? updatedTargetLine : l)),
        ...newLinesToAdd
      ]);
    }
    setPolylines(prev => [
      ...prev.map(pl => (updatedTargetPl && pl.id === updatedTargetPl.id ? updatedTargetPl : pl)),
      ...newPolylinesToAdd
    ]);
    setTexts(prev => [...prev, ...newTextsToAdd]);
    setSelectedEntityIds([targetEntity.id]);
    setEjWorkflow(null);

    try {
      let pid = currentProjectId;
      if (pid === null) {
        pid = await db.projects.add({ name: '새 프로젝트', createdAt: Date.now(), updatedAt: Date.now() });
        const allLayers = built.newLayer ? [...layers, built.newLayer] : (layers.length > 0 ? layers : DEFAULT_LAYERS);
        await db.layers.bulkPut(allLayers.map(l => ({ ...l, projectId: pid! })));
        setCurrentProjectId(pid);
      } else if (built.newLayer) {
        await db.layers.put({ ...built.newLayer, projectId: pid });
      }
      const linesPut = [
        ...(updatedTargetLine ? [updatedTargetLine] : []),
        ...newLinesToAdd
      ];
      const plsPut = [
        ...(updatedTargetPl ? [updatedTargetPl] : []),
        ...newPolylinesToAdd
      ];
      await Promise.all([
        linesPut.length > 0 ? db.lines.bulkPut(linesPut.map(l => ({ ...l, projectId: pid! }))) : Promise.resolve(),
        plsPut.length > 0 ? db.polylines.bulkPut(plsPut.map(pl => ({ ...pl, projectId: pid! }))) : Promise.resolve(),
        newTextsToAdd.length > 0 ? db.texts.bulkPut(newTextsToAdd.map(t => ({ ...t, projectId: pid! }))) : Promise.resolve()
      ]);
    } catch (err) {
      console.error('EJ DB save failed:', err);
    }

    pushHistory('EJ 전기관로 제원·단면 작도');
    const secMsg = secPlan ? ` · 단면(${secPlan.circles.length}공)` : ' · 단면 건너뜀';
    const doneMsg = `EJ 완료: ${built.mainText.text}${secMsg} [${EJ_LAYER_NAME}]`;
    appendCadCmdLog(doneMsg, 'ok');
    showCadToast(doneMsg);
  }, [layers, lines, polylines, currentProjectId, pushHistory, appendCadCmdLog, showCadToast]);

  commitEjEntitiesRef.current = commitEjEntities;

  const handleEjCanvasClick = useCallback((world: Point2D, hitEntityId: string | null) => {
    if (!ejWorkflow) return;
    if (ejWorkflow.step === 'selectPipe') {
      if (!hitEntityId) {
        showCadToast('관로(선 또는 폴리라인) 위를 클릭하세요.');
        return;
      }
      const ent = lines.find(l => l.id === hitEntityId) || polylines.find(pl => pl.id === hitEntityId);
      if (!ent) {
        showCadToast('관로(선 또는 폴리라인) 위를 클릭하세요.');
        return;
      }
      const targetLength = computeEjTargetLength(ent);
      setSelectedEntityIds([ent.id]);
      setEjWorkflow({
        ...ejWorkflow,
        step: 'leaderStart',
        targetId: ent.id,
        targetLength
      });
      const msg = `EJ: 관로 선택(${targetLength.toFixed(1)}m) — 인출 시작점(pt1)을 클릭하세요.`;
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
      return;
    }

    if (ejWorkflow.step === 'leaderStart') {
      setEjWorkflow({
        ...ejWorkflow,
        step: 'leaderElbow',
        pt1: world
      });
      appendCadCmdLog('EJ: 인출 꺾임점(pt2)을 클릭하세요.', 'info');
      return;
    }

    if (ejWorkflow.step === 'leaderElbow') {
      if (!ejWorkflow.pt1) return;
      if (distance2D(ejWorkflow.pt1, world) < 1e-4) {
        showCadToast('인출 시작점과 다른 위치(꺾임점)를 클릭하세요.');
        return;
      }
      setEjWorkflow({
        ...ejWorkflow,
        step: 'textDir',
        pt2: world
      });
      appendCadCmdLog('EJ: 글자 방향(상·하·좌·우)을 클릭하세요.', 'info');
      return;
    }

    if (ejWorkflow.step === 'textDir') {
      if (!ejWorkflow.pt1 || !ejWorkflow.pt2) return;
      const leaderPlan = computeEjLeaderAndText(
        ejWorkflow.settings,
        ejWorkflow.layout,
        ejWorkflow.targetLength,
        ejWorkflow.pt1,
        ejWorkflow.pt2,
        world,
        dxfMeta
      );
      setEjWorkflow({
        ...ejWorkflow,
        step: 'sectionBase',
        leaderPlan
      });
      appendCadCmdLog('EJ: 단면도 좌하단 기준점 클릭 (생략: 단면 건너뛰기 / Enter)', 'info');
      return;
    }

    if (ejWorkflow.step === 'sectionBase') {
      setEjWorkflow({
        ...ejWorkflow,
        step: 'sectionDir',
        secPt: world
      });
      appendCadCmdLog('EJ: 단면도 회전 방향 클릭 (수평 0°: Enter)', 'info');
      return;
    }

    if (ejWorkflow.step === 'sectionDir') {
      if (!ejWorkflow.secPt) return;
      const secAngRad = snapEjCardinalAngleRad(ejWorkflow.secPt, world);
      const secPlan = computeEjSectionPlan(ejWorkflow.secPt, ejWorkflow.settings.grid, secAngRad);
      void commitEjEntities(ejWorkflow, secPlan);
    }
  }, [ejWorkflow, lines, polylines, dxfMeta, commitEjEntities, appendCadCmdLog, showCadToast]);

  const handleEjStepBack = useCallback(() => {
    if (!ejWorkflow) return;
    switch (ejWorkflow.step) {
      case 'leaderStart':
        setEjWorkflow({ ...ejWorkflow, step: 'selectPipe', targetId: null, targetLength: 0, pt1: null });
        break;
      case 'leaderElbow':
        setEjWorkflow({ ...ejWorkflow, step: 'leaderStart', pt1: null });
        break;
      case 'textDir':
        setEjWorkflow({ ...ejWorkflow, step: 'leaderElbow', pt2: null, leaderPlan: null });
        break;
      case 'sectionBase':
        setEjWorkflow({ ...ejWorkflow, step: 'textDir', leaderPlan: null, secPt: null });
        break;
      case 'sectionDir':
        setEjWorkflow({ ...ejWorkflow, step: 'sectionBase', secPt: null });
        break;
      default:
        setEjWorkflow(null);
        break;
    }
  }, [ejWorkflow]);

  const preselectedHspLinear = useMemo(() => findPreselectedEjLinear(), [findPreselectedEjLinear]);
  const preselectedHspLength = useMemo(
    () => (preselectedHspLinear ? computeHspTargetLength(preselectedHspLinear) : undefined),
    [preselectedHspLinear]
  );

  const handleOpenHsp = useCallback(() => {
    setLlpResult(null);
    if (pendingLispCmd !== null) {
      setPendingLispCmd(null);
      setMultiSelectMode(prevMultiSelectRef.current);
    }
    setEjWorkflow(null);
    setEjModalOpen(false);
    setHspWorkflow(null);
    setHspModalOpen(true);
  }, [pendingLispCmd]);

  const handleHspModalConfirm = useCallback((settings: HspSettings) => {
    saveHspSettings(settings);
    setHspSettings(settings);
    setHspModalOpen(false);
    setActivePoints([]);
    setOffsetTarget(null);
    setPendingLeader(null);
    setPendingTextPlacement(null);
    setTool('select');

    const pre = findPreselectedEjLinear();
    if (pre) {
      const targetLength = computeHspTargetLength(pre);
      setHspWorkflow({
        step: 'leaderStart',
        settings,
        targetId: pre.id,
        targetLength,
        pt1: null,
        pt2: null
      });
      const msg = `HSP: 대상 배관(${targetLength.toFixed(1)}m) 선택됨 — 인출 시작점(pt1)을 클릭하세요.`;
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
    } else {
      setHspWorkflow({
        step: 'selectPipe',
        settings,
        targetId: null,
        targetLength: 0,
        pt1: null,
        pt2: null
      });
      const msg = 'HSP: 제원을 입력할 배관(선 또는 폴리라인)을 클릭하세요.';
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
    }
  }, [findPreselectedEjLinear, appendCadCmdLog, showCadToast]);

  const commitHspEntities = useCallback(async (
    wf: HspCanvasWorkflowState,
    dirPt: Point2D
  ) => {
    if (!wf.targetId || !wf.pt1 || !wf.pt2) {
      setHspWorkflow(null);
      return;
    }
    const targetLine = lines.find(l => l.id === wf.targetId);
    const targetPl = targetLine ? undefined : polylines.find(pl => pl.id === wf.targetId);
    const targetEntity = targetLine || targetPl;
    if (!targetEntity) {
      showCadToast('대상 배관을 찾을 수 없어 HSP 작도를 취소했습니다.');
      setHspWorkflow(null);
      return;
    }

    const leaderPlan = computeHspLeaderAndText(
      wf.settings,
      wf.targetLength,
      wf.pt1,
      wf.pt2,
      dirPt,
      dxfMeta
    );

    const built = buildHspEntities({
      layers,
      settings: wf.settings,
      leaderPlan,
      targetEntity,
      targetLength: wf.targetLength
    });

    const updatedTargetLine = targetLine ? { ...targetLine, attributes: built.targetAttrs } : null;
    const updatedTargetPl = targetPl ? { ...targetPl, attributes: built.targetAttrs } : null;

    if (built.newLayer) {
      setLayers(prev => [...prev, built.newLayer!]);
    }
    if (updatedTargetLine) {
      setLines(prev => prev.map(l => (l.id === updatedTargetLine.id ? updatedTargetLine : l)));
    }
    setPolylines(prev => [
      ...prev.map(pl => (updatedTargetPl && pl.id === updatedTargetPl.id ? updatedTargetPl : pl)),
      built.leaderPolyline
    ]);
    setTexts(prev => [...prev, built.mainText]);
    setSelectedEntityIds([targetEntity.id]);
    setHspWorkflow(null);

    try {
      let pid = currentProjectId;
      if (pid === null) {
        pid = await db.projects.add({ name: '새 프로젝트', createdAt: Date.now(), updatedAt: Date.now() });
        const allLayers = built.newLayer ? [...layers, built.newLayer] : (layers.length > 0 ? layers : DEFAULT_LAYERS);
        await db.layers.bulkPut(allLayers.map(l => ({ ...l, projectId: pid! })));
        setCurrentProjectId(pid);
      } else if (built.newLayer) {
        await db.layers.put({ ...built.newLayer, projectId: pid });
      }
      const plsPut = [
        ...(updatedTargetPl ? [updatedTargetPl] : []),
        built.leaderPolyline
      ];
      await Promise.all([
        updatedTargetLine ? db.lines.put({ ...updatedTargetLine, projectId: pid! }) : Promise.resolve(),
        db.polylines.bulkPut(plsPut.map(pl => ({ ...pl, projectId: pid! }))),
        db.texts.put({ ...built.mainText, projectId: pid! })
      ]);
    } catch (err) {
      console.error('HSP DB save failed:', err);
    }

    pushHistory('HSP 하수배관 제원·라벨 작도');
    const doneMsg = `HSP 완료: ${built.mainText.text} [${HSP_LAYER_NAME}]`;
    appendCadCmdLog(doneMsg, 'ok');
    showCadToast(doneMsg);
  }, [layers, lines, polylines, dxfMeta, currentProjectId, pushHistory, appendCadCmdLog, showCadToast]);

  const handleHspCanvasClick = useCallback((world: Point2D, hitEntityId: string | null) => {
    if (!hspWorkflow) return;
    if (hspWorkflow.step === 'selectPipe') {
      if (!hitEntityId) {
        showCadToast('배관(선 또는 폴리라인) 위를 클릭하세요.');
        return;
      }
      const ent = lines.find(l => l.id === hitEntityId) || polylines.find(pl => pl.id === hitEntityId);
      if (!ent) {
        showCadToast('배관(선 또는 폴리라인) 위를 클릭하세요.');
        return;
      }
      const targetLength = computeHspTargetLength(ent);
      setSelectedEntityIds([ent.id]);
      setHspWorkflow({
        ...hspWorkflow,
        step: 'leaderStart',
        targetId: ent.id,
        targetLength
      });
      const msg = `HSP: 배관 선택(${targetLength.toFixed(1)}m) — 인출 시작점(pt1)을 클릭하세요.`;
      appendCadCmdLog(msg, 'info');
      showCadToast(msg);
      return;
    }

    if (hspWorkflow.step === 'leaderStart') {
      setHspWorkflow({
        ...hspWorkflow,
        step: 'leaderElbow',
        pt1: world
      });
      appendCadCmdLog('HSP: 인출 꺾임점(pt2)을 클릭하세요.', 'info');
      return;
    }

    if (hspWorkflow.step === 'leaderElbow') {
      if (!hspWorkflow.pt1) return;
      if (distance2D(hspWorkflow.pt1, world) < 1e-4) {
        showCadToast('인출 시작점과 다른 위치(꺾임점)를 클릭하세요.');
        return;
      }
      setHspWorkflow({
        ...hspWorkflow,
        step: 'textDir',
        pt2: world
      });
      appendCadCmdLog('HSP: 텍스트 각도 방향(0/90/180/270°)을 클릭하세요.', 'info');
      return;
    }

    if (hspWorkflow.step === 'textDir') {
      void commitHspEntities(hspWorkflow, world);
    }
  }, [hspWorkflow, lines, polylines, commitHspEntities, appendCadCmdLog, showCadToast]);

  const handleHspStepBack = useCallback(() => {
    if (!hspWorkflow) return;
    switch (hspWorkflow.step) {
      case 'leaderStart':
        setHspWorkflow({ ...hspWorkflow, step: 'selectPipe', targetId: null, targetLength: 0, pt1: null });
        break;
      case 'leaderElbow':
        setHspWorkflow({ ...hspWorkflow, step: 'leaderStart', pt1: null });
        break;
      case 'textDir':
        setHspWorkflow({ ...hspWorkflow, step: 'leaderElbow', pt2: null });
        break;
      default:
        setHspWorkflow(null);
        break;
    }
  }, [hspWorkflow]);

  const cadPromptHint = useMemo(() => {
    if (ejDepthCalcActive) {
      return `EJ 심도계산: 심도 텍스트 선택(${ejDepthCalcPreview.count}개${ejDepthCalcPreview.averageStr ? ` · 평균 ${ejDepthCalcPreview.averageStr}` : ''}) 후 Enter`;
    }
    if (ejjWorkflow) {
      return ejjWorkflow.step === 'selectText'
        ? 'EJJ: 연장값(/L)이 포함된 문자열(TEXT) 클릭'
        : `EJJ [${ejjWorkflow.layerName || '레이어'}]: 소수점 1자리(Enter) 또는 정수 선택`;
    }
    if (ejWorkflow) {
      switch (ejWorkflow.step) {
        case 'selectPipe': return 'EJ 1/6: 제원을 입력할 관로(선/폴리라인) 선택';
        case 'leaderStart': return 'EJ 2/6: 인출 시작점(pt1) 클릭';
        case 'leaderElbow': return 'EJ 3/6: 인출 꺾임점(pt2) 클릭';
        case 'textDir': return 'EJ 4/6: 글자 방향(상·하·좌·우) 클릭';
        case 'sectionBase': return 'EJ 5/6: 단면도 기준점 클릭 (생략: Enter)';
        case 'sectionDir': return 'EJ 6/6: 단면도 방향 클릭 (0°: Enter)';
      }
    }
    if (hspWorkflow) {
      switch (hspWorkflow.step) {
        case 'selectPipe': return 'HSP 1/4: 제원을 입력할 배관(선/폴리라인) 선택';
        case 'leaderStart': return 'HSP 2/4: 인출 시작점(pt1) 클릭';
        case 'leaderElbow': return 'HSP 3/4: 인출 꺾임점(pt2) 클릭';
        case 'textDir': return 'HSP 4/4: 글자 방향(0/90/180/270°) 클릭 → 완료';
      }
    }
    if (pendingLispCmd === 'en') {
      return `EN: 남길 레이어 객체 선택(${selectedEntityIds.length}개) 후 Enter`;
    }
    if (pendingLispCmd === 'ef') {
      return `EF: 숨길 레이어 객체 선택(${selectedEntityIds.length}개) 후 Enter`;
    }
    if (pendingLispCmd === 'odb') {
      return `ODB: 내보낼 객체 선택(${selectedEntityIds.length}개) 후 Enter`;
    }
    if (pendingLispCmd === 'llp') {
      return `LLP: 길이 계산할 선형 객체 선택(${selectedEntityIds.length}개) 후 Enter`;
    }
    if (tool === 'line') {
      return activePoints.length === 0 ? '시작점 클릭 또는 X,Y 좌표 입력' : '다음 점 클릭 또는 @dX,dY 입력';
    }
    if (tool === 'polyline' || tool === 'polygon') {
      return activePoints.length === 0 ? '시작점 클릭 또는 X,Y 좌표 입력' : '다음 점 클릭 (Enter 완료) 또는 @dX,dY';
    }
    if (tool === 'measure') {
      return activePoints.length === 0 ? '측정 시작점 클릭 또는 X,Y' : '다음 점 클릭 (Enter 완료)';
    }
    if (tool === 'offset') {
      return offsetTarget ? '띄울 방향(좌/우·안/밖) 클릭' : '간격(m) 입력(예: 2.5) 후 객체 클릭';
    }
    if (tool === 'extend') {
      return extendMode === 'distance' ? '연장 거리(m) 입력 후 끝점 클릭' : '연장할 객체 클릭';
    }
    if (tool === 'move') {
      return activePoints.length === 0 ? '기준점 클릭 또는 X,Y 좌표' : '목표점 클릭 또는 @dX,dY';
    }
    if (tool === 'rotate') {
      return activePoints.length === 0 ? '회전 기준점 클릭 또는 각도(°) 입력' : '회전 방향 클릭 또는 각도(°) 입력';
    }
    if (tool === 'point') {
      return '측점 위치 클릭 또는 X,Y 좌표 입력';
    }
    if (tool === 'text') {
      return '문자 위치 클릭 또는 X,Y 좌표 입력';
    }
    return '명령어 입력 (L, PL, REC, C, M, RO, O, TR, EX, T, ZE, EN, EF, AN, ODB, LLP, EJ, EJJ, HSP)';
  }, [ejDepthCalcActive, ejDepthCalcPreview, ejjWorkflow, ejWorkflow, hspWorkflow, pendingLispCmd, selectedEntityIds.length, tool, activePoints.length, offsetTarget, extendMode]);

  const handleCancelFromCommand = useCallback(() => {
    setActivePoints([]);
    setOffsetTarget(null);
    setPendingLeader(null);
    setPendingLeaderText('');
    setPendingTextPlacement(null);
    setPendingTextValue('');
    setSelectedEntityIds([]);
    if (ejDepthCalcActive) {
      handleCancelEjDepthCalc();
    }
    if (ejjWorkflow) {
      setEjjWorkflow(null);
    }
    if (ejWorkflow) {
      setEjWorkflow(null);
    }
    if (ejModalOpen) {
      setEjModalOpen(false);
    }
    if (hspWorkflow) {
      setHspWorkflow(null);
    }
    if (hspModalOpen) {
      setHspModalOpen(false);
    }
    if (pendingLispCmd !== null) {
      setPendingLispCmd(null);
      setMultiSelectMode(prevMultiSelectRef.current);
    }
    setLlpResult(null);
    appendCadCmdLog('취소됨', 'info');
  }, [appendCadCmdLog, pendingLispCmd, ejDepthCalcActive, handleCancelEjDepthCalc, ejjWorkflow, ejWorkflow, ejModalOpen, hspWorkflow, hspModalOpen]);

  const handleRunCadCommand = useCallback(async (rawInput: string) => {
    const trimmed = rawInput.trim();
    setCadCmdInput('');

    // Empty Enter / Space: finish pending EJ/HSP/LISP, active tool action, or repeat last command
    if (!trimmed) {
      if (ejDepthCalcActive) {
        handleFinishEjDepthCalc();
        return;
      }
      if (ejjWorkflow?.step === 'choosePrecision') {
        await handleApplyEjjPrecision(1);
        return;
      }
      if (ejWorkflow) {
        if (ejWorkflow.step === 'sectionBase') {
          await commitEjEntities(ejWorkflow, null);
          return;
        }
        if (ejWorkflow.step === 'sectionDir' && ejWorkflow.secPt) {
          const secPlan = computeEjSectionPlan(ejWorkflow.secPt, ejWorkflow.settings.grid, 0);
          await commitEjEntities(ejWorkflow, secPlan);
          return;
        }
        return;
      }
      if (hspWorkflow) {
        return;
      }
      if (pendingLispCmd !== null) {
        await finishPendingLisp();
        return;
      }
      if (tool === 'join') {
        await handleExecuteJoin();
        return;
      }
      if (tool === 'move' && activePoints.length === 0 && (parseFloat(moveDxInput) !== 0 || parseFloat(moveDyInput) !== 0)) {
        await handleExecuteNumericMove();
        return;
      }
      if (tool === 'rotate' && selectedEntityIds.length > 0) {
        await handleExecuteNumericRotate();
        return;
      }
      if (tool === 'rectangle' && activePoints.length === 1 && rectDimSpec) {
        await handleCreateRectangleByDimension();
        return;
      }
      if (tool === 'circle' && activePoints.length === 1 && circleDimSpec) {
        await handleCreateCircleByDimension();
        return;
      }
      if (tool === 'ellipse' && activePoints.length === 1 && ellipseDimSpec) {
        await handleCreateEllipseByDimension();
        return;
      }
      if (activePoints.length >= 2 && (tool === 'polyline' || tool === 'polygon' || tool === 'measure')) {
        await handleFinishDrawing();
        return;
      }
      if (lastCadCommand) {
        await handleRunCadCommand(lastCadCommand);
      }
      return;
    }

    appendCadCmdLog(trimmed, 'cmd');
    const { action, error } = parseCadCommand(trimmed);
    if (!action) {
      const msg = error || `알 수 없는 명령어: "${trimmed}"`;
      appendCadCmdLog(msg, 'error');
      showCadToast(msg);
      return;
    }

    if (action.type !== 'clearHistory' && action.type !== 'cancel' && action.type !== 'param' && action.type !== 'coord' && action.type !== 'toggleHelp') {
      setLastCadCommand(trimmed);
    }

    switch (action.type) {
      case 'tool': {
        handleSelectTool(action.tool);
        if (action.tool === 'offset' && action.numericArg !== undefined && action.numericArg > 0) {
          setOffsetDistanceInput(String(action.numericArg));
        } else if (action.tool === 'extend' && action.numericArg !== undefined && action.numericArg > 0) {
          setExtendMode('distance');
          setExtendDistanceInput(String(action.numericArg));
        } else if (action.tool === 'rotate' && action.numericArg !== undefined) {
          setRotateAngleInput(String(action.numericArg));
          if (selectedEntityIds.length > 0) {
            await handleExecuteNumericRotate(action.numericArg);
            break;
          }
        }
        appendCadCmdLog(`${action.label} 실행`, 'ok');
        break;
      }
      case 'erase': {
        if (selectedEntityIds.length > 0) {
          const count = selectedEntityIds.length;
          await handleDeleteSelected();
          appendCadCmdLog(`선택 객체 ${count}개 삭제`, 'ok');
        } else {
          handleSelectTool('erase');
          appendCadCmdLog('ERASE: 삭제할 객체를 클릭하세요.', 'ok');
        }
        break;
      }
      case 'lisp': {
        await startOrExecuteLisp(action.cmd);
        break;
      }
      case 'ej': {
        handleOpenEj();
        appendCadCmdLog('EJ (전기관로 제원·단면 작도) 실행', 'ok');
        break;
      }
      case 'ejj': {
        handleOpenEjj();
        appendCadCmdLog('EJJ (EJ 연장 표기 일괄 변경) 실행', 'ok');
        break;
      }
      case 'hsp': {
        handleOpenHsp();
        appendCadCmdLog('HSP (하수배관 제원·라벨링) 실행', 'ok');
        break;
      }
      case 'zoomExtents': {
        handleZoomExtents();
        appendCadCmdLog('전체 맞춤 (ZOOM Extents)', 'ok');
        break;
      }
      case 'undo': {
        handleUndo();
        appendCadCmdLog('실행 취소 (UNDO)', 'ok');
        break;
      }
      case 'redo': {
        handleRedo();
        appendCadCmdLog('다시 실행 (REDO)', 'ok');
        break;
      }
      case 'cancel': {
        handleCancelFromCommand();
        break;
      }
      case 'toggleLayer': {
        setFontPanelOpen(false);
        setShowLayerPanel(prev => !prev);
        appendCadCmdLog('레이어 패널 전환', 'ok');
        break;
      }
      case 'toggleFont': {
        setShowLayerPanel(false);
        setFontPanelOpen(prev => !prev);
        appendCadCmdLog('폰트 패널 전환', 'ok');
        break;
      }
      case 'toggleSnap': {
        setSnapEnabled(prev => {
          const next = !prev;
          showCadToast(`자석 스냅(OSNAP): ${next ? '켜짐' : '꺼짐'}`);
          appendCadCmdLog(`OSNAP: ${next ? 'ON' : 'OFF'}`, 'ok');
          return next;
        });
        break;
      }
      case 'openAttributes': {
        setAttributeTargetIds(undefined);
        setShowAttributeModal(true);
        appendCadCmdLog('속성 편집기 열기', 'ok');
        break;
      }
      case 'openTable': {
        setShowTableModal(true);
        appendCadCmdLog('측점 표 열기', 'ok');
        break;
      }
      case 'openImport': {
        setShowImportModal(true);
        appendCadCmdLog('파일 불러오기 열기', 'ok');
        break;
      }
      case 'openExport': {
        setShowExportModal(true);
        appendCadCmdLog('파일 내보내기 열기', 'ok');
        break;
      }
      case 'setViewMode': {
        setViewMode(action.mode);
        appendCadCmdLog(`${action.mode.toUpperCase()} 모드 전환`, 'ok');
        showCadToast(
          action.mode === 'cad'
            ? 'CAD 모드: 마커 숨김 · 원본 글자 높이·각도·정렬·색상 반영'
            : 'GIS 모드: 측점 마커 및 라벨 겹침 회피 표시'
        );
        break;
      }
      case 'toggleHelp': {
        const list = CAD_COMMANDS.map(c => c.aliases[0]).join(', ');
        appendCadCmdLog(`단축어: ${list} / 좌표: X,Y 또는 @dX,dY`, 'info');
        showCadToast('주요 단축어: L, PL, REC, C, EL, T, LE, PO, M, O, TR, EX, BR, J, E, DI, ZE, LA, OS');
        break;
      }
      case 'clearHistory': {
        setCadCmdHistory([]);
        break;
      }
      case 'param': {
        if (tool === 'offset' && action.value > 0) {
          setOffsetDistanceInput(String(action.value));
          appendCadCmdLog(`간격띄우기 거리: ${action.value}m`, 'ok');
          showCadToast(`간격띄우기 간격을 ${action.value}m로 설정했습니다.`);
        } else if (tool === 'extend' && action.value > 0) {
          setExtendMode('distance');
          setExtendDistanceInput(String(action.value));
          appendCadCmdLog(`연장 거리: ${action.value}m`, 'ok');
          showCadToast(`연장 거리를 ${action.value}m로 설정했습니다.`);
        } else if (tool === 'circle' && action.value > 0) {
          setCircleDimInput(String(action.value));
          appendCadCmdLog(`원 치수: ${action.value}m`, 'ok');
          showCadToast(`원 치수를 ${action.value}m로 설정했습니다.`);
        } else if (tool === 'rotate') {
          setRotateAngleInput(String(action.value));
          if (selectedEntityIds.length > 0) {
            await handleExecuteNumericRotate(action.value);
          } else {
            appendCadCmdLog(`회전 각도: ${action.value}°`, 'ok');
            showCadToast(`회전 각도를 ${action.value}°로 설정했습니다. 객체를 먼저 선택하세요.`);
          }
        } else {
          const msg = '수치 입력은 RO(회전)·O(간격띄우기)·EX(연장)·C(원) 도구에서 사용하세요.';
          appendCadCmdLog(msg, 'info');
          showCadToast(msg);
        }
        break;
      }
      case 'coord': {
        let targetPt: Point2D;
        if (action.relative) {
          if (activePoints.length === 0) {
            const msg = '상대좌표(@dX,dY)는 먼저 기준점이 필요합니다.';
            appendCadCmdLog(msg, 'error');
            showCadToast(msg);
            break;
          }
          const prev = activePoints[activePoints.length - 1];
          targetPt = { x: prev.x + action.point.x, y: prev.y + action.point.y };
        } else {
          targetPt = action.point;
        }

        if (tool === 'point') {
          await handleAddPoint({
            id: `pt-${Date.now()}`,
            name: `P${points.length + 1}`,
            x: targetPt.x,
            y: targetPt.y,
            layerId: activeLayerId,
            isSurveyNode: true
          });
          appendCadCmdLog(`측점 추가 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
        } else if (tool === 'text') {
          const rawH = parseFloat(textHeightInput);
          const height = !textAutoSize && isFinite(rawH) && rawH > 1e-3 ? rawH : 1.5;
          const rawRot = parseFloat(textRotationInput);
          const rotation = isFinite(rawRot) ? rawRot : 0;
          setPendingTextPlacement({ point: targetPt, height, rotation });
          setPendingTextValue('');
          appendCadCmdLog(`문자 위치 지정 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
        } else if (tool === 'line') {
          if (activePoints.length === 0) {
            setActivePoints([targetPt]);
            appendCadCmdLog(`시작점 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
          } else {
            await handleAddLine({
              id: `ln-${Date.now()}`,
              start: activePoints[0],
              end: targetPt,
              layerId: activeLayerId
            });
            setActivePoints([]);
            appendCadCmdLog(`직선 생성 → (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
          }
        } else if (tool === 'polyline' || tool === 'polygon' || tool === 'measure') {
          setActivePoints(prev => [...prev, targetPt]);
          appendCadCmdLog(`점 추가 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
        } else if (tool === 'rectangle' || tool === 'circle' || tool === 'ellipse') {
          setActivePoints([targetPt]);
          appendCadCmdLog(`기준점 지정 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
        } else if (tool === 'move') {
          if (activePoints.length === 0) {
            setActivePoints([targetPt]);
            appendCadCmdLog(`이동 기준점 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
          } else {
            const base = activePoints[0];
            const { mutation, error: moveErr } = moveEntitiesByDelta(
              selectedEntityIds,
              targetPt.x - base.x,
              targetPt.y - base.y,
              { points, lines, polylines, polygons, texts, layers }
            );
            if (moveErr || !mutation) {
              const m = moveErr || '객체를 이동할 수 없습니다.';
              appendCadCmdLog(m, 'error');
              showCadToast(m);
            } else {
              await applyGeometryMutation('객체 이동 (Move)', mutation);
              setActivePoints([]);
              appendCadCmdLog(`이동 완료 → (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
            }
          }
        } else if (tool === 'rotate') {
          if (activePoints.length === 0) {
            setActivePoints([targetPt]);
            appendCadCmdLog(`회전 기준점 (${targetPt.x.toFixed(3)}, ${targetPt.y.toFixed(3)})`, 'ok');
          } else {
            const base = activePoints[0];
            const dx = targetPt.x - base.x;
            const dy = targetPt.y - base.y;
            if (Math.hypot(dx, dy) < 1e-6) {
              appendCadCmdLog('기준점에서 떨어진 좌표를 입력하세요.', 'error');
            } else {
              const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
              await handleExecuteNumericRotate(angleDeg, false);
            }
          }
        } else {
          const msg = '좌표 입력은 L/PL/POL/PO/T/M/RO 도구에서 사용할 수 있습니다.';
          appendCadCmdLog(msg, 'info');
          showCadToast(msg);
        }
        break;
      }
    }
  }, [
    tool,
    activePoints,
    moveDxInput,
    moveDyInput,
    rectDimSpec,
    circleDimSpec,
    ellipseDimSpec,
    lastCadCommand,
    selectedEntityIds,
    points,
    lines,
    polylines,
    polygons,
    texts,
    layers,
    activeLayerId,
    textHeightInput,
    textAutoSize,
    textRotationInput,
    appendCadCmdLog,
    showCadToast,
    handleSelectTool,
    handleZoomExtents,
    handleUndo,
    handleRedo,
    handleCancelFromCommand,
    ejDepthCalcActive,
    handleFinishEjDepthCalc,
    ejjWorkflow,
    handleOpenEjj,
    handleApplyEjjPrecision,
    ejWorkflow,
    commitEjEntities,
    handleOpenEj,
    hspWorkflow,
    handleOpenHsp,
    handleFinishDrawing,
    handleExecuteJoin,
    handleExecuteNumericMove,
    handleExecuteNumericRotate,
    handleCreateRectangleByDimension,
    handleCreateCircleByDimension,
    handleCreateEllipseByDimension,
    handleDeleteSelected,
    handleAddPoint,
    handleAddLine,
    applyGeometryMutation,
    pendingLispCmd,
    finishPendingLisp,
    startOrExecuteLisp
  ]);

  return (
    <div className="relative w-screen h-screen overflow-hidden flex flex-col bg-slate-950 font-sans">
      <OfflineIndicator />
      
      <CoordinateBar
        theme={theme}
        setTheme={setTheme}
        viewMode={viewMode}
        setViewMode={(nextMode) => {
          setViewMode(nextMode);
          showCadToast(
            nextMode === 'cad'
              ? 'CAD 모드: 마커 숨김 · 원본 글자 높이·각도·정렬·색상 반영'
              : 'GIS 모드: 측점 마커 및 라벨 겹침 회피 표시'
          );
        }}
        cursorWorld={cursorWorld}
        activeSnap={activeSnap}
        pointsCount={points.length}
        liveMeasurement={liveMeasurement}
        onOpenImport={() => setShowImportModal(true)}
        onOpenExport={() => setShowExportModal(true)}
        onOpenTable={() => setShowTableModal(true)}
        onOpenAttributeEditor={() => { setAttributeTargetIds(undefined); setShowAttributeModal(true); }}
        onOpenCodeGuide={() => setShowCodeGuideModal(true)}
        onOpenHelp={() => setShowHelpModal(true)}
        onRefreshApp={handleRefreshApp}
      />

      <main className="relative flex-1 w-full h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
        <CADCanvas
          theme={theme}
          viewMode={viewMode}
          tool={tool}
          breakMode={breakMode}
          extendMode={extendMode}
          extendDistance={parsedExtendDistance}
          offsetDistance={parsedOffsetDistance}
          offsetTarget={offsetTarget}
          onChangeOffsetTarget={setOffsetTarget}
          rectDimSpec={rectDimSpec}
          circleDimSpec={circleDimSpec}
          ellipseDimSpec={ellipseDimSpec}
          leaderSpec={leaderSpec}
          pendingLeader={pendingLeader}
          onRequestLeaderText={(draft) => {
            setPendingLeader(draft);
            setPendingLeaderText('');
          }}
          textSpec={textDraftSpec}
          pendingText={pendingTextPreview}
          onRequestTextPlacement={(draft) => {
            setPendingTextPlacement(draft);
            setPendingTextValue('');
          }}
          snapEnabled={snapEnabled}
          layers={layers} points={points} lines={lines} polylines={polylines} polygons={polygons} texts={texts}
          activeLayerId={activeLayerId} 
          selectedEntityId={selectedEntityId}
          selectedEntityIds={selectedEntityIds}
          multiSelectMode={multiSelectMode}
          onSelectEntities={setSelectedEntityIds}
          onAddPoint={handleAddPoint}
          onAddLine={handleAddLine} onAddPolyline={handleAddPolyline}
          onApplyGeometryMutation={applyGeometryMutation}
          onCursorMove={handleCursorMove}
          onLiveMeasurementChange={setLiveMeasurement}
          activePoints={activePoints} setActivePoints={setActivePoints}
          zoomExtentsTrigger={zoomExtentsTrigger}
          mapConfig={mapConfig}
          onChangeMapConfig={setMapConfig}
          labelFont={labelFont}
          dxfMeta={dxfMeta}
          onOpenFontPanel={() => {
            setShowLayerPanel(false);
            setFontPanelOpen(true);
          }}
          ejWorkflow={ejWorkflow}
          onEjCanvasClick={handleEjCanvasClick}
          hspWorkflow={hspWorkflow}
          onHspCanvasClick={handleHspCanvasClick}
          pickTextOnly={ejDepthCalcActive || ejjWorkflow?.step === 'selectText'}
        />

        {/* CAD Toast Feedback */}
        {cadToast && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-lg bg-slate-900/95 text-white border border-sky-400/70 shadow-xl text-[11px] font-semibold animate-in fade-in slide-in-from-top-2 duration-150 pointer-events-none max-w-[92vw] text-center">
            {cadToast}
          </div>
        )}

        {/* Interactive EJ Depth Average Calculation Banner */}
        {ejDepthCalcActive && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/95 text-white border border-sky-400/90 px-3 py-1.5 rounded-xl shadow-2xl max-w-[96vw]">
            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 shrink-0">
              <Calculator className="w-3 h-3" />
              심도계산
            </span>
            <span className="text-[11px] text-slate-200">
              도면의 심도 텍스트(TEXT)를 클릭 또는 영역 선택하세요
            </span>
            <span className="text-[11px] font-mono font-bold text-amber-300 whitespace-nowrap">
              {ejDepthCalcPreview.count > 0
                ? `${ejDepthCalcPreview.count}개 (${ejDepthCalcPreview.values.map(v => v.toFixed(1)).join(', ')}) → 평균 ${ejDepthCalcPreview.averageStr}m`
                : '선택 0개'}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleFinishEjDepthCalc}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap transition"
              >
                <Check className="w-3 h-3" />
                평균 적용 (Enter)
              </button>
              <button
                type="button"
                onClick={handleCancelEjDepthCalc}
                className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-medium whitespace-nowrap transition"
              >
                돌아가기
              </button>
            </div>
          </div>
        )}

        {/* Interactive EJJ Batch Length Precision Banner */}
        {ejjWorkflow && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/95 text-white border border-sky-400/90 px-3 py-1.5 rounded-xl shadow-2xl max-w-[96vw]">
            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 shrink-0">
              <Zap className="w-3 h-3" />
              EJJ
            </span>
            {ejjWorkflow.step === 'selectText' ? (
              <span className="text-[11px] text-slate-200">
                연장값(/L)이 포함된 제원 문자열(TEXT)을 클릭하세요
              </span>
            ) : (
              <>
                <span className="text-[11px] font-semibold text-cyan-200 whitespace-nowrap">
                  레이어 {ejjWorkflow.layerName || '선택'} · 연장 표기 일괄 변경
                </span>
                <button
                  type="button"
                  onClick={() => void handleApplyEjjPrecision(1)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap transition"
                >
                  소수점 1자리 (L50.0 · Enter)
                </button>
                <button
                  type="button"
                  onClick={() => void handleApplyEjjPrecision(0)}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold whitespace-nowrap transition"
                >
                  정수 (L50)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEjjWorkflow({ step: 'selectText', textId: null, layerId: null, layerName: '', sampleText: '' });
                    setSelectedEntityIds([]);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-medium whitespace-nowrap transition"
                >
                  다시 선택
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setEjjWorkflow(null);
                setSelectedEntityIds([]);
                appendCadCmdLog('EJJ 취소', 'info');
              }}
              className="px-2 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-medium whitespace-nowrap transition"
            >
              취소
            </button>
          </div>
        )}

        {/* Interactive EJ Conduit Workflow Banner */}
        {ejWorkflow && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/95 text-white border border-cyan-400/90 px-3 py-1.5 rounded-xl shadow-2xl max-w-[96vw]">
            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 shrink-0">
              <Zap className="w-3 h-3" />
              EJ
            </span>
            <span className="text-[11px] font-semibold text-cyan-200 whitespace-nowrap">
              {ejWorkflow.layout.mainPipe}
              {ejWorkflow.layout.corrStr ? ` (${ejWorkflow.layout.corrStr})` : ''}
            </span>
            <span className="text-[11px] text-slate-200 whitespace-nowrap">
              {ejWorkflow.step === 'selectPipe' && '· 1/6 관로 선택'}
              {ejWorkflow.step === 'leaderStart' && '· 2/6 인출 시작점(pt1)'}
              {ejWorkflow.step === 'leaderElbow' && '· 3/6 인출 꺾임점(pt2)'}
              {ejWorkflow.step === 'textDir' && '· 4/6 글자 방향(상·하·좌·우)'}
              {ejWorkflow.step === 'sectionBase' && '· 5/6 단면도 기준점'}
              {ejWorkflow.step === 'sectionDir' && '· 6/6 단면도 방향'}
            </span>
            <div className="flex items-center gap-1">
              {ejWorkflow.step !== 'selectPipe' && (
                <button
                  type="button"
                  onClick={handleEjStepBack}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-medium whitespace-nowrap transition"
                >
                  <ArrowLeft className="w-3 h-3" />
                  뒤로
                </button>
              )}
              {(ejWorkflow.step === 'sectionBase' || ejWorkflow.step === 'sectionDir') && (
                <button
                  type="button"
                  onClick={() => void commitEjEntities(ejWorkflow, null)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap transition"
                >
                  단면 건너뛰기
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEjWorkflow(null);
                  appendCadCmdLog('EJ 취소', 'info');
                }}
                className="px-2 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-medium whitespace-nowrap transition"
              >
                취소
              </button>
            </div>
          </div>
        )}

        {/* Interactive HSP Sewer Pipe Workflow Banner */}
        {hspWorkflow && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/95 text-white border border-cyan-400/90 px-3 py-1.5 rounded-xl shadow-2xl max-w-[96vw]">
            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 shrink-0">
              <Droplets className="w-3 h-3" />
              HSP
            </span>
            <span className="text-[11px] font-semibold text-cyan-200 whitespace-nowrap font-mono">
              {hspWorkflow.settings.gandan2 && hspWorkflow.settings.gandan2 !== '0'
                ? `${hspWorkflow.settings.gandan1}*${hspWorkflow.settings.gandan2}`
                : `Ø${hspWorkflow.settings.gandan1}`}
            </span>
            <span className="text-[11px] text-slate-200 whitespace-nowrap">
              {hspWorkflow.step === 'selectPipe' && '· 1/4 배관 선택'}
              {hspWorkflow.step === 'leaderStart' && '· 2/4 인출 시작점(pt1)'}
              {hspWorkflow.step === 'leaderElbow' && '· 3/4 인출 꺾임점(pt2)'}
              {hspWorkflow.step === 'textDir' && '· 4/4 글자 방향(0/90/180/270°)'}
            </span>
            <div className="flex items-center gap-1">
              {hspWorkflow.step !== 'selectPipe' && (
                <button
                  type="button"
                  onClick={handleHspStepBack}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-[11px] font-medium whitespace-nowrap transition"
                >
                  <ArrowLeft className="w-3 h-3" />
                  뒤로
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setHspWorkflow(null);
                  appendCadCmdLog('HSP 취소', 'info');
                }}
                className="px-2 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-medium whitespace-nowrap transition"
              >
                취소
              </button>
            </div>
          </div>
        )}

        {/* Interactive LISP Command Bar (EN / EF / ODB / LLP) */}
        {pendingLispCmd && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-slate-900/95 text-white border border-amber-400/90 px-3 py-1.5 rounded-xl shadow-2xl max-w-[96vw]">
            <span className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 shrink-0">
              {pendingLispCmd.toUpperCase()}
            </span>
            <span className="text-[11px] font-medium truncate">
              {pendingLispCmd === 'en' && `남길 레이어 객체 선택 (${selectedEntityIds.length})`}
              {pendingLispCmd === 'ef' && `숨길 레이어 객체 선택 (${selectedEntityIds.length})`}
              {pendingLispCmd === 'odb' && `내보낼 객체 선택 (${selectedEntityIds.length})`}
              {pendingLispCmd === 'llp' && `길이 계산할 선형 선택 (${selectedEntityIds.length})`}
            </span>
            <button
              type="button"
              onClick={() => void finishPendingLisp()}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 transition"
            >
              완료 (Enter)
            </button>
            <button
              type="button"
              onClick={cancelPendingLisp}
              className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px] font-medium whitespace-nowrap shrink-0 transition"
            >
              취소
            </button>
          </div>
        )}

        {/* LLP Total Length Result Banner */}
        {llpResult && !pendingLispCmd && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 bg-slate-900/95 text-white border border-emerald-400/80 px-3.5 py-1.5 rounded-xl shadow-2xl max-w-[96vw]">
            <Ruler className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-[11px] leading-tight">
              <span className="font-mono font-bold text-emerald-300 text-xs">
                총 연장: {llpResult.totalLength.toFixed(3)} m
              </span>
              <span className="ml-2 text-slate-300">
                {[
                  llpResult.lineCount > 0 ? `직선 ${llpResult.lineCount}` : '',
                  llpResult.polylineCount > 0 ? `연속선 ${llpResult.polylineCount}` : '',
                  llpResult.polygonCount > 0 ? `폴리곤 ${llpResult.polygonCount}` : ''
                ].filter(Boolean).join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLlpResult(null)}
              className="p-0.5 rounded text-slate-400 hover:text-white transition"
              title="닫기"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Rectangle Dimension Floating Bar */}
        {tool === 'rectangle' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-sky-400 dark:border-sky-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <Square className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">W</span>
              <input
                type="number"
                step="any"
                value={rectWidthInput}
                onChange={e => setRectWidthInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateRectangleByDimension();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                    setActivePoints([]);
                  }
                }}
                placeholder="가로(m)"
                className="w-18 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-0.5">H</span>
              <input
                type="number"
                step="any"
                value={rectHeightInput}
                onChange={e => setRectHeightInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateRectangleByDimension();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                    setActivePoints([]);
                  }
                }}
                placeholder="세로(m)"
                className="w-18 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                onClick={() => setRectAnchor('corner')}
                title="클릭 지점을 시작 모서리로 사용"
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  rectAnchor === 'corner' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                모서리
              </button>
              <button
                onClick={() => setRectAnchor('center')}
                title="클릭 지점을 사각형 중심으로 사용"
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  rectAnchor === 'center' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                중심
              </button>
            </div>
            <button
              onClick={() => setRectDimLocked(prev => !prev)}
              title="켜면 입력한 가로×세로 치수로 도면 클릭 한 번에 바로 배치합니다"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                rectDimLocked
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>고정</span>
            </button>
            <button
              onClick={handleCreateRectangleByDimension}
              disabled={activePoints.length === 0 || !rectDimSpec}
              title="시작점 클릭 후 입력한 치수로 사각형 생성 (Enter)"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                activePoints.length > 0 && rectDimSpec
                  ? 'bg-sky-500 hover:bg-sky-400 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="w-3 h-3" />
              <span>생성</span>
            </button>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Circle Dimension Floating Bar */}
        {tool === 'circle' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-sky-400 dark:border-sky-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <Circle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                onClick={() => setCircleDimMode('radius')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  circleDimMode === 'radius' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                반지름(R)
              </button>
              <button
                onClick={() => setCircleDimMode('diameter')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  circleDimMode === 'diameter' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                지름(D)
              </button>
            </div>
            <div className="flex items-center gap-1">
              <input
                type="number"
                step="any"
                min="0"
                value={circleDimInput}
                onChange={e => setCircleDimInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateCircleByDimension();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                    setActivePoints([]);
                  }
                }}
                placeholder={circleDimMode === 'radius' ? 'R(m)' : 'D(m)'}
                className="w-20 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">m</span>
            </div>
            <button
              onClick={() => setCircleDimLocked(prev => !prev)}
              title="켜면 입력한 치수의 원을 중심점 클릭 한 번으로 바로 배치합니다"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                circleDimLocked
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>고정</span>
            </button>
            <button
              onClick={handleCreateCircleByDimension}
              disabled={activePoints.length === 0 || !circleDimSpec}
              title="중심점 클릭 후 입력한 치수로 원 생성 (Enter)"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                activePoints.length > 0 && circleDimSpec
                  ? 'bg-sky-500 hover:bg-sky-400 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="w-3 h-3" />
              <span>생성</span>
            </button>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Ellipse Dimension Floating Bar */}
        {tool === 'ellipse' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-sky-400 dark:border-sky-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0">
              <ellipse cx="12" cy="12" rx="9" ry="5.5" />
            </svg>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">W</span>
              <input
                type="number"
                step="any"
                value={ellipseWidthInput}
                onChange={e => setEllipseWidthInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateEllipseByDimension();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                    setActivePoints([]);
                  }
                }}
                placeholder="가로폭(m)"
                className="w-18 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-0.5">H</span>
              <input
                type="number"
                step="any"
                value={ellipseHeightInput}
                onChange={e => setEllipseHeightInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateEllipseByDimension();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                    setActivePoints([]);
                  }
                }}
                placeholder="세로폭(m)"
                className="w-18 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                onClick={() => setEllipseAnchor('center')}
                title="클릭 지점을 타원 중심으로 사용"
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  ellipseAnchor === 'center' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                중심
              </button>
              <button
                onClick={() => setEllipseAnchor('corner')}
                title="클릭 지점을 바운딩 모서리로 사용"
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  ellipseAnchor === 'corner' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                모서리
              </button>
            </div>
            <button
              onClick={() => setEllipseDimLocked(prev => !prev)}
              title="켜면 입력한 가로×세로 치수의 타원을 도면 클릭 한 번으로 바로 배치합니다"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                ellipseDimLocked
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>고정</span>
            </button>
            <button
              onClick={handleCreateEllipseByDimension}
              disabled={activePoints.length === 0 || !ellipseDimSpec}
              title="기준점 클릭 후 입력한 치수로 타원 생성 (Enter)"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                activePoints.length > 0 && ellipseDimSpec
                  ? 'bg-sky-500 hover:bg-sky-400 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="w-3 h-3" />
              <span>생성</span>
            </button>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Leader Floating Bar (Pure Line-based, Zero Markers) */}
        {tool === 'leader' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-sky-400 dark:border-sky-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0">
              <path d="M4 18L11 9H21" />
            </svg>
            <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">인출선</span>
            <input
              type="text"
              value={leaderTextInput}
              onChange={e => setLeaderTextInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Escape') {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              placeholder="글자 (비우면 선 그린 후 입력)"
              className="w-40 sm:w-48 px-2 py-1 rounded-lg text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            <div className="flex items-center gap-1">
              <button
                onClick={() => setLeaderAutoSize(prev => !prev)}
                title="켜면 현재 화면 줌 배율에 맞춘 글자 크기로 자동 배치됩니다"
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                  leaderAutoSize
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                크기 자동
              </button>
              {!leaderAutoSize && (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="any"
                    min="0.05"
                    value={leaderHeightInput}
                    onChange={e => setLeaderHeightInput(e.target.value)}
                    placeholder="m"
                    className="w-14 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">m</span>
                </div>
              )}
            </div>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Post-Draw Leader Text Input Prompt */}
        {pendingLeader && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-2 border-sky-500 px-3 py-2 rounded-xl shadow-2xl max-w-[94vw] animate-in fade-in slide-in-from-top-2 duration-150">
            <input
              type="text"
              autoFocus
              value={pendingLeaderText}
              onChange={e => setPendingLeaderText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirmPendingLeader();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setPendingLeader(null);
                  setPendingLeaderText('');
                }
              }}
              placeholder="인출선에 표시할 글자를 입력하세요..."
              className="w-48 sm:w-60 px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            <button
              onClick={handleConfirmPendingLeader}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold whitespace-nowrap transition"
            >
              <Check className="w-3.5 h-3.5" />
              <span>입력</span>
            </button>
            <button
              onClick={() => {
                setPendingLeader(null);
                setPendingLeaderText('');
              }}
              className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium whitespace-nowrap transition"
            >
              취소
            </button>
          </div>
        )}

        {/* Standalone CAD Text Floating Bar (Pick Location First -> Enter Text) */}
        {tool === 'text' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-sky-400 dark:border-sky-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <TextCursorInput className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">문자</span>
            {!pendingTextPlacement && (
              <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                위치 클릭 후 입력
              </span>
            )}
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setTextAutoSize(prev => {
                    const next = !prev;
                    if (!next) {
                      const layerH = layers.find(l => l.id === activeLayerId)?.defaultTextHeight || dxfMeta?.defaultTextHeight;
                      if (layerH && Number.isFinite(layerH) && layerH > 0) {
                        setTextHeightInput(String(layerH));
                      }
                    }
                    return next;
                  });
                }}
                title="켜면 현재 화면 줌 배율에 맞춘 글자 크기로 자동 배치됩니다"
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                  textAutoSize
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                크기 자동
              </button>
              {!textAutoSize && (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="any"
                    min="0.05"
                    value={textHeightInput}
                    onChange={e => setTextHeightInput(e.target.value)}
                    placeholder="m"
                    className="w-14 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">m</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">각도</span>
              <input
                type="number"
                step="any"
                value={textRotationInput}
                onChange={e => setTextRotationInput(e.target.value)}
                className="w-12 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 text-right"
              />
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">°</span>
            </div>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Post-Pick Standalone Text Input Prompt */}
        {pendingTextPlacement && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 flex flex-col gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-2 border-sky-500 px-3 py-2 rounded-xl shadow-2xl max-w-[94vw] animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-slate-500 dark:text-slate-400">
              <span>
                배치 위치: X {pendingTextPlacement.point.x.toFixed(3)} · Y {pendingTextPlacement.point.y.toFixed(3)}
              </span>
              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                높이 {(pendingTextPreview?.height ?? pendingTextPlacement.height).toFixed(2)}m
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={pendingTextValue}
                onChange={e => setPendingTextValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirmPendingText();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setPendingTextPlacement(null);
                    setPendingTextValue('');
                  }
                }}
                placeholder="도면에 입력할 문자를 작성하세요..."
                className="w-48 sm:w-64 px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={handleConfirmPendingText}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold whitespace-nowrap transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>입력</span>
              </button>
              <button
                onClick={() => {
                  setPendingTextPlacement(null);
                  setPendingTextValue('');
                }}
                className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium whitespace-nowrap transition"
              >
                취소
              </button>
            </div>
          </div>
        )}

        {/* CAD Break Mode Floating Bar */}
        {tool === 'break' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-rose-400 dark:border-rose-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <Unlink className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">끊기</span>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                onClick={() => setBreakMode('split')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  breakMode === 'split'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                1점
              </button>
              <button
                onClick={() => setBreakMode('gap')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  breakMode === 'gap'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                2점 구간
              </button>
            </div>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Trim Floating Bar */}
        {tool === 'trim' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-rose-400 dark:border-rose-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <Scissors className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">자르기</span>
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Extend Floating Bar */}
        {tool === 'extend' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-emerald-400 dark:border-emerald-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                onClick={() => setExtendMode('distance')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  extendMode === 'distance'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                치수
              </button>
              <button
                onClick={() => setExtendMode('boundary')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                  extendMode === 'boundary'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                경계선
              </button>
            </div>
            {extendMode === 'distance' && (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={extendDistanceInput}
                  onChange={e => setExtendDistanceInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape') {
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  placeholder="길이(m)"
                  className="w-18 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">m</span>
              </div>
            )}
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Join Floating Bar */}
        {tool === 'join' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-amber-400 dark:border-amber-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <Link2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
              {selLinesCount}개
            </span>
            <button
              onClick={handleExecuteJoin}
              disabled={selLinesCount < 2}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                selLinesCount >= 2
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="w-3 h-3" />
              <span>결합</span>
            </button>
            {selectedEntityIds.length > 0 && (
              <button
                onClick={() => setSelectedEntityIds([])}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-medium whitespace-nowrap transition"
              >
                해제
              </button>
            )}
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Move Floating Bar */}
        {tool === 'move' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-amber-400 dark:border-amber-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <Move className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
              {selectedEntityIds.length}개
            </span>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">ΔX</span>
              <input
                type="number"
                step="any"
                value={moveDxInput}
                onChange={e => setMoveDxInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleExecuteNumericMove();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="w-16 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-0.5">ΔY</span>
              <input
                type="number"
                step="any"
                value={moveDyInput}
                onChange={e => setMoveDyInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleExecuteNumericMove();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="w-16 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">m</span>
            </div>
            <button
              onClick={handleExecuteNumericMove}
              disabled={selectedEntityIds.length === 0}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                selectedEntityIds.length > 0
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="w-3 h-3" />
              <span>이동</span>
            </button>
            {activePoints.length > 0 && (
              <button
                onClick={() => setActivePoints([])}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-medium whitespace-nowrap transition"
              >
                기준점 취소
              </button>
            )}
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Rotate Floating Bar */}
        {tool === 'rotate' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-amber-400 dark:border-amber-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <RotateCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
              {selectedEntityIds.length}개
            </span>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">각도</span>
              <input
                type="number"
                step="any"
                value={rotateAngleInput}
                onChange={e => setRotateAngleInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleExecuteNumericRotate();
                  } else if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="w-16 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">°</span>
            </div>
            <div className="flex items-center gap-1">
              {([-90, 90, 180] as const).map(deg => (
                <button
                  key={deg}
                  type="button"
                  disabled={selectedEntityIds.length === 0}
                  onClick={() => {
                    setRotateAngleInput(String(deg));
                    handleExecuteNumericRotate(deg);
                  }}
                  title={`${deg > 0 ? `+${deg}` : deg}° 회전`}
                  className={`px-1.5 py-1 rounded-lg text-[10.5px] font-mono font-semibold whitespace-nowrap transition ${
                    selectedEntityIds.length > 0
                      ? 'bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-slate-700 dark:text-slate-200'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {deg > 0 ? `+${deg}°` : `${deg}°`}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRotateInPlace(prev => !prev)}
              title="각 문자·도형의 제자리를 기준으로 개별 회전"
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition ${
                rotateInPlace
                  ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
              }`}
            >
              제자리
            </button>
            <button
              onClick={() => handleExecuteNumericRotate()}
              disabled={selectedEntityIds.length === 0}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                selectedEntityIds.length > 0
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Check className="w-3 h-3" />
              <span>회전</span>
            </button>
            {activePoints.length > 0 && (
              <button
                onClick={() => setActivePoints([])}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-medium whitespace-nowrap transition"
              >
                기준점 취소
              </button>
            )}
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* CAD Offset Floating Bar */}
        {tool === 'offset' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-emerald-400 dark:border-emerald-500/80 px-2.5 py-1.5 rounded-xl shadow-xl max-w-[96vw]">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">간격</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                step="any"
                min="0"
                value={offsetDistanceInput}
                onChange={e => setOffsetDistanceInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    (e.target as HTMLInputElement).blur();
                    setOffsetTarget(null);
                  }
                }}
                placeholder="거리(m)"
                className="w-16 px-1.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">m</span>
            </div>
            <div className="flex items-center gap-1">
              {['0.5', '1', '2', '3'].map(preset => (
                <button
                  key={preset}
                  onClick={() => setOffsetDistanceInput(preset)}
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold whitespace-nowrap transition ${
                    offsetDistanceInput === preset
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>
            {offsetTarget && (
              <button
                onClick={() => setOffsetTarget(null)}
                className="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 text-[11px] font-semibold whitespace-nowrap transition"
              >
                재선택
              </button>
            )}
            <button
              onClick={() => handleSelectTool('pan')}
              title="종료"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Floating Multi-Select Action Bar (레이어 일괄 변경 & 일괄 삭제) */}
        {selectedEntityIds.length > 0 && tool !== 'join' && tool !== 'move' && tool !== 'rotate' && !ejDepthCalcActive && !ejjWorkflow && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-amber-400 dark:border-amber-500/80 px-2.5 py-1.5 rounded-xl shadow-xl animate-in fade-in slide-in-from-top-3 duration-150 max-w-[96vw]">
            <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-bold shrink-0 px-0.5 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
              {selectedSinglePoint ? (
                <div
                  title={`X: ${selectedSinglePoint.x.toFixed(3)}m, Y: ${selectedSinglePoint.y.toFixed(3)}m${selectedSinglePoint.z !== undefined && Number.isFinite(selectedSinglePoint.z) ? `, Z: ${selectedSinglePoint.z.toFixed(3)}m` : ''}`}
                  className="flex items-center gap-1.5"
                >
                  <span className="max-w-[110px] truncate text-slate-900 dark:text-white">{selectedSinglePoint.name || '측점'}</span>
                  <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                    selectedSinglePoint.z !== undefined && Number.isFinite(selectedSinglePoint.z)
                      ? 'bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}>
                    {selectedSinglePoint.z !== undefined && Number.isFinite(selectedSinglePoint.z)
                      ? `Z: ${selectedSinglePoint.z.toFixed(3)}m`
                      : 'Z: 없음'}
                  </span>
                </div>
              ) : (
                <span>{selectedEntityIds.length}개</span>
              )}
            </div>

            {/* Mobile / Desktop Multi-Select Append Mode Toggle */}
            <button
              onClick={() => setMultiSelectMode(prev => !prev)}
              title="누적 선택 모드"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition ${
                multiSelectMode
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{multiSelectMode ? '누적ON' : '+추가'}</span>
            </button>

            {/* Quick Move button */}
            <button
              onClick={() => handleSelectTool('move')}
              title="선택 객체 이동 (Move)"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/80 hover:bg-amber-100 dark:hover:bg-amber-900 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold whitespace-nowrap transition"
            >
              <Move className="w-3.5 h-3.5" />
              <span>이동</span>
            </button>

            {/* Quick Rotate button */}
            <button
              onClick={() => handleSelectTool('rotate')}
              title="선택 객체 회전 (Rotate / RO)"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/80 hover:bg-amber-100 dark:hover:bg-amber-900 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold whitespace-nowrap transition"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>회전</span>
            </button>

            {/* Generic Attribute Editor button */}
            <button
              onClick={() => {
                setAttributeTargetIds(selectedEntityIds);
                setShowAttributeModal(true);
              }}
              title="객체 속성(OD) 편집"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/80 hover:bg-sky-100 dark:hover:bg-sky-900 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold whitespace-nowrap transition"
            >
              <Database className="w-3.5 h-3.5 text-sky-500" />
              <span>속성</span>
            </button>

            {/* Layer batch change selector (Custom Mobile-friendly UI) */}
            <div className="relative">
              <button
                onClick={() => setShowBatchLayerMenu(!showBatchLayerMenu)}
                className={`flex items-center gap-1 border rounded-lg px-2 py-1 transition shadow-sm ${
                  showBatchLayerMenu 
                    ? 'bg-purple-100 dark:bg-purple-900/40 border-purple-300 dark:border-purple-600' 
                    : 'bg-slate-50 dark:bg-slate-950/80 border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <Layers className={`w-3.5 h-3.5 shrink-0 ${showBatchLayerMenu ? 'text-purple-600 dark:text-purple-300' : 'text-purple-400'}`} />
                <span className={`text-[11px] font-semibold whitespace-nowrap ${showBatchLayerMenu ? 'text-purple-700 dark:text-purple-200' : 'text-sky-600 dark:text-sky-400'}`}>레이어</span>
              </button>
              
              {showBatchLayerMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowBatchLayerMenu(false)} />
                  <div className="absolute top-full left-0 mt-1.5 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-in slide-in-from-top-2">
                    <div className="p-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                      {layers.map(l => (
                        <button
                          key={l.id}
                          onClick={() => {
                            handleBatchChangeLayer(l.id);
                            setShowBatchLayerMenu(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-900/40 hover:text-sky-600 dark:hover:text-sky-400 transition flex items-center gap-2"
                        >
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                          <span className="truncate">{l.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Quick Join button when 2+ lines/polylines selected */}
            {selLinesCount >= 2 && (
              <button
                onClick={handleExecuteJoin}
                title="선택된 선 결합 (Join)"
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold whitespace-nowrap transition"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>결합</span>
              </button>
            )}

            {/* Delete button */}
            <button
              onClick={handleDeleteSelected}
              title="일괄 삭제"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/80 hover:bg-red-100 dark:hover:bg-red-900 text-red-600 dark:text-red-300 border border-red-200 dark:border-red-800 text-[11px] font-medium whitespace-nowrap transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>삭제</span>
            </button>

            {/* Select all button */}
            <button
              onClick={() => {
                const allIds = [
                  ...points.map(p => p.id),
                  ...lines.map(l => l.id),
                  ...polylines.map(pl => pl.id),
                  ...polygons.map(pg => pg.id),
                  ...texts.map(t => t.id)
                ];
                setSelectedEntityIds(allIds);
              }}
              title="전체 선택 (Ctrl+A)"
              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-medium whitespace-nowrap transition"
            >
              전체
            </button>

            {/* Deselect button */}
            <button
              onClick={() => setSelectedEntityIds([])}
              title="선택 해제 (Esc)"
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Cumulative Distance Measurement Bar */}
        {tool === 'measure' && activePoints.length >= 1 && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-cyan-400 dark:border-cyan-500/80 rounded-xl shadow-xl px-2.5 py-1.5 max-w-[96vw] animate-in fade-in slide-in-from-top-2 duration-150">
            <Ruler className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">누계</span>
              <span className="text-sm font-bold font-mono text-cyan-600 dark:text-cyan-400 tabular-nums">
                {measureCumulative.toFixed(3)}m
              </span>
              {liveMeasurement.currentSegment > 0 && (
                <span className="text-[11px] font-mono text-cyan-600/80 dark:text-cyan-300/80 tabular-nums">
                  (+{liveMeasurement.currentSegment.toFixed(3)})
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 pl-1 border-l border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setActivePoints(prev => prev.slice(0, -1))}
                disabled={activePoints.length === 0}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium whitespace-nowrap transition"
              >
                뒤로
              </button>
              <button
                onClick={() => setActivePoints([])}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 text-[11px] font-medium whitespace-nowrap transition"
              >
                초기화
              </button>
            </div>
          </div>
        )}

        <Toolbar
          tool={tool} setTool={handleSelectTool}
          snapEnabled={snapEnabled} setSnapEnabled={setSnapEnabled}
          canUndo={historyIndex > 0} canRedo={historyIndex < history.length - 1}
          onUndo={handleUndo} onRedo={handleRedo}
          activePointsCount={activePoints.length}
          onFinishDrawing={handleFinishDrawing}
          onCancelDrawing={() => setActivePoints([])}
          onOpenManualPoint={() => setShowManualPointModal(true)}
          showLayerPanel={showLayerPanel}
          onToggleLayerPanel={() => {
            setFontPanelOpen(false);
            setShowLayerPanel(prev => !prev);
          }}
          onCloseLayerPanel={() => setShowLayerPanel(false)}
          labelFont={labelFont}
          onChangeLabelFont={handleChangeLabelFont}
          fontPanelOpen={fontPanelOpen}
          setFontPanelOpen={setFontPanelOpen}
          onOpenEj={handleOpenEj}
          onOpenEjj={handleOpenEjj}
          onOpenHsp={handleOpenHsp}
        />

        <div className="absolute left-4 bottom-18">
          <PWAInstallButton />
        </div>

        {showLayerPanel && (
          <LayerPanel
            layers={layers} activeLayerId={activeLayerId}
            onSetActiveLayerId={setActiveLayerId}
            onToggleVisible={handleToggleLayerVisible}
            onToggleLock={handleToggleLayerLock}
            onChangeColor={handleChangeLayerColor}
            onRenameLayer={handleRenameLayer}
            onAddLayer={handleAddLayer}
            onDeleteLayer={handleDeleteLayer}
            onClose={() => setShowLayerPanel(false)}
          />
        )}
      </main>

      {viewMode === 'cad' && (
        <CadCommandBar
          inputRef={cadCmdInputRef}
          value={cadCmdInput}
          onChange={setCadCmdInput}
          onSubmit={handleRunCadCommand}
          onEscapeEmpty={handleCancelFromCommand}
          history={cadCmdHistory}
          activeTool={tool}
          activePointsCount={activePoints.length}
          promptHint={cadPromptHint}
        />
      )}

      {showImportModal && (
        <ImportModal
          existingLayers={layers}
          existingPoints={points}
          activeLayerId={activeLayerId}
          onImportCSVPoints={handleImportCSVPoints}
          onImportSHP={handleImportSHP}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {showExportModal && (
        <ExportModal
          layers={layers} points={points} lines={lines} polylines={polylines} polygons={polygons} texts={texts}
          dxfMeta={dxfMeta}
          defaultSourceCrs={mapConfig.sourceCrs}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {odbBundle && (
        <OdbExportModal
          bundle={odbBundle}
          layers={layers}
          dxfMeta={dxfMeta}
          defaultSourceCrs={mapConfig.sourceCrs}
          onExported={msg => {
            appendCadCmdLog(msg, 'ok');
            showCadToast(msg);
          }}
          onClose={() => setOdbBundle(null)}
        />
      )}

      {ejModalOpen && (
        <EjModal
          initialSettings={ejSettings}
          hasPreselectedLinear={hasPreselectedEjLinear}
          onRequestDepthCalc={handleRequestEjDepthCalc}
          onConfirm={handleEjModalConfirm}
          onClose={() => setEjModalOpen(false)}
        />
      )}

      {hspModalOpen && (
        <HspModal
          initialSettings={hspSettings}
          hasPreselectedLinear={hasPreselectedEjLinear}
          preselectedLength={preselectedHspLength}
          onConfirm={handleHspModalConfirm}
          onClose={() => setHspModalOpen(false)}
        />
      )}

      {showTableModal && (
        <PointTableModal
          points={points} onDeletePoint={handleDeletePoint}
          onUpdatePoint={handleUpdatePoint}
          onClearAllPoints={handleClearAllPoints}
          onFocusPoint={(pt) => setSelectedEntityId(pt.id)}
          onClose={() => setShowTableModal(false)}
        />
      )}

      {showHelpModal && <HelpModal onClose={() => setShowHelpModal(false)} onCreateSampleData={handleCreateSampleData} />}

      {showCodeGuideModal && <SurveyCodeGuideModal onClose={() => setShowCodeGuideModal(false)} />}
      
      {showManualPointModal && (
        <ManualPointModal
          onAdd={async (pt) => {
            const targetLayer = layers.find(l => l.id === pt.layerId);
            if (targetLayer && !targetLayer.visible) {
              setLayers(prev => prev.map(l => (l.id === targetLayer.id ? { ...l, visible: true } : l)));
              if (currentProjectId !== null) {
                await db.layers.where('id').equals(targetLayer.id).modify({ visible: true });
              }
            }
            if (pt.layerId) setActiveLayerId(pt.layerId);
            await handleAddPoint(pt);
            setSelectedEntityId(pt.id);
            handleZoomExtents([{ x: pt.x, y: pt.y }]);
            showCadToast(
              targetLayer && !targetLayer.visible
                ? `'${pt.name}' 측점을 추가하고 숨겨진 '${targetLayer.name}' 레이어를 표시했습니다.`
                : `'${pt.name}' 측점을 추가했습니다.`
            );
          }}
          onClose={() => setShowManualPointModal(false)}
          activeLayerId={activeLayerId}
          layers={layers}
          dxfMeta={dxfMeta}
          nextPointNumber={points.length + 1}
        />
      )}

      {showAttributeModal && (
        <AttributeEditorModal
          layers={layers}
          points={points}
          lines={lines}
          polylines={polylines}
          polygons={polygons}
          texts={texts}
          targetIds={attributeTargetIds}
          onUpdateAttributes={handleUpdateEntityAttributes}
          onFocusEntity={(pts) => handleZoomExtents(pts)}
          onClose={() => setShowAttributeModal(false)}
        />
      )}
    </div>
  );

  async function handleToggleLayerVisible(id: string) {
    const layer = layers.find(l => l.id === id);
    if (!layer) return;
    const nextVisible = !layer.visible;
    setLayers(prev => prev.map(l => l.id === id ? { ...l, visible: nextVisible } : l));
    if (currentProjectId !== null) {
      await db.layers.where('id').equals(id).modify({ visible: nextVisible });
    }
  }
  async function handleToggleLayerLock(id: string) {
    const layer = layers.find(l => l.id === id);
    if (!layer) return;
    const nextLocked = !layer.locked;
    setLayers(prev => prev.map(l => l.id === id ? { ...l, locked: nextLocked } : l));
    if (currentProjectId !== null) {
      await db.layers.where('id').equals(id).modify({ locked: nextLocked });
    }
  }
  async function handleChangeLayerColor(id: string, color: string) {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, color, dxfAci: undefined } : l));
    if (currentProjectId !== null) {
      await db.layers.where('id').equals(id).modify({ color, dxfAci: undefined });
    }
  }
  async function handleAddLayer(name: string, color: string) {
    const newL: CADLayer = { id: `layer-${Date.now()}`, name, color, visible: true, locked: false, lineWidth: 2 };
    setLayers(prev => [...prev, newL]);
    setActiveLayerId(newL.id);
    if (currentProjectId !== null) {
      await db.layers.add({ ...newL, projectId: currentProjectId });
    }
  }
  async function handleDeleteLayer(id: string) {
    if (layers.length <= 1) return;
    const targetLayer = layers.find(l => l.id === id);
    const remainingLayers = layers.filter(l => l.id !== id);
    const fallbackId = remainingLayers[0].id;

    if (activeLayerId === id) {
      setActiveLayerId(fallbackId);
    }

    // Safely reassign entities on the deleted layer to the fallback layer
    setPoints(prev => prev.map(p => p.layerId === id ? { ...p, layerId: fallbackId } : p));
    setLines(prev => prev.map(l => l.layerId === id ? { ...l, layerId: fallbackId } : l));
    setPolylines(prev => prev.map(pl => pl.layerId === id ? { ...pl, layerId: fallbackId } : pl));
    setPolygons(prev => prev.map(pg => pg.layerId === id ? { ...pg, layerId: fallbackId } : pg));
    setTexts(prev => prev.map(t => t.layerId === id ? { ...t, layerId: fallbackId } : t));

    setLayers(remainingLayers);

    // Persist to IndexedDB
    try {
      await db.layers.where('id').equals(id).delete();
      if (currentProjectId !== null) {
        await Promise.all([
          db.points.where('layerId').equals(id).modify({ layerId: fallbackId }),
          db.lines.where('layerId').equals(id).modify({ layerId: fallbackId }),
          db.polylines.where('layerId').equals(id).modify({ layerId: fallbackId }),
          db.polygons.where('layerId').equals(id).modify({ layerId: fallbackId }),
          db.texts.where('layerId').equals(id).modify({ layerId: fallbackId }),
        ]);
      }
    } catch (err) {
      console.warn('DB layer delete sync:', err);
    }

    pushHistory(`레이어 삭제: ${targetLayer?.name || id}`);
  }

  async function handleRenameLayer(id: string, newName: string) {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, name: newName } : l));
    if (currentProjectId !== null) {
      await db.layers.where('id').equals(id).modify({ name: newName });
    }
  }

  async function handleUpdatePoint(id: string, updates: Partial<CADPoint>) {
    const existing = points.find(p => p.id === id);
    const nextAttributes = updates.name !== undefined
      ? { ...(existing?.attributes || {}), ...(updates.attributes || {}), TEXTSTRING: updates.name }
      : updates.attributes;
    const mergedUpdates: Partial<CADPoint> = nextAttributes !== undefined
      ? { ...updates, attributes: nextAttributes }
      : updates;
    setPoints(prev => prev.map(p => p.id === id ? { ...p, ...mergedUpdates } : p));
    if (currentProjectId !== null) {
      await db.points.where('id').equals(id).modify(mergedUpdates);
    }
  }
}
