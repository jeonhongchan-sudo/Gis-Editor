/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Table2, 
  Upload, 
  Download, 
  HelpCircle,
  Menu,
  X,
  Sun,
  Moon,
  Database,
  ArrowDown,
  RefreshCw,
  BookOpen
} from 'lucide-react';
import { Point2D, SnapPoint, ViewMode } from '../types/cad';

interface CoordinateBarProps {
  cursorWorld: Point2D | null;
  activeSnap: SnapPoint | null;
  pointsCount: number;
  liveMeasurement?: {
    currentSegment: number;
    totalLength: number;
    area?: number;
    pointCount: number;
  };
  onOpenImport: () => void;
  onOpenExport: () => void;
  onOpenTable: () => void;
  onOpenAttributeEditor: () => void;
  onOpenCodeGuide: () => void;
  onOpenHelp: () => void;
  onRefreshApp?: () => Promise<void>;
  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
}

export const CoordinateBar: React.FC<CoordinateBarProps> = ({
  cursorWorld,
  activeSnap,
  pointsCount,
  liveMeasurement,
  onOpenImport,
  onOpenExport,
  onOpenTable,
  onOpenAttributeEditor,
  onOpenCodeGuide,
  onOpenHelp,
  onRefreshApp,
  theme,
  setTheme,
  viewMode,
  setViewMode
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const pullStateRef = React.useRef<{
    active: boolean;
    captured: boolean;
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);

  const PULL_THRESHOLD = 52;
  const MAX_PULL = 80;

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (isRefreshing || !onRefreshApp || settingsOpen) return;
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;

    pullStateRef.current = {
      active: true,
      captured: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const st = pullStateRef.current;
    if (!st || !st.active || st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (dy <= 6) {
      if (pullDistance !== 0) setPullDistance(0);
      return;
    }

    if (Math.abs(dx) > dy * 1.15 && pullDistance === 0) {
      pullStateRef.current = null;
      return;
    }

    if (!st.captured) {
      st.captured = true;
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
    }

    const damped = Math.min(MAX_PULL, Math.max(0, (dy - 6) * 0.6));
    setPullDistance(damped);
  };

  const handleHeaderPointerEnd = async (e: React.PointerEvent<HTMLElement>) => {
    const st = pullStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    pullStateRef.current = null;

    if (pullDistance >= PULL_THRESHOLD && onRefreshApp && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(PULL_THRESHOLD);
      try {
        await onRefreshApp();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  const readyToRefresh = pullDistance >= PULL_THRESHOLD;
  const pullHeightClass =
    pullDistance <= 0 && !isRefreshing
      ? 'h-0 opacity-0'
      : pullDistance < 20
        ? 'h-6 opacity-85'
        : pullDistance < 38
          ? 'h-9 opacity-95'
          : pullDistance < PULL_THRESHOLD && !isRefreshing
            ? 'h-11 opacity-100'
            : 'h-12 opacity-100';

  return (
    <header
      onPointerDown={handleHeaderPointerDown}
      onPointerMove={handleHeaderPointerMove}
      onPointerUp={handleHeaderPointerEnd}
      onPointerCancel={handleHeaderPointerEnd}
      className="relative z-30 flex flex-col border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md touch-none"
    >
      {/* Pull-to-Refresh Drawer Bar */}
      <div
        className={`w-full overflow-hidden transition-all duration-150 flex items-center justify-center gap-2 text-xs font-semibold ${pullHeightClass} ${
          isRefreshing
            ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-b border-sky-500/30'
            : readyToRefresh
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-b border-emerald-500/30'
              : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
        }`}
      >
        {isRefreshing ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-500" />
            <span>최신 배포 버전 확인 및 새로고침 중...</span>
          </>
        ) : (
          <>
            <ArrowDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                readyToRefresh ? 'rotate-180 text-emerald-500' : 'text-sky-500'
              }`}
            />
            <span>
              {readyToRefresh ? '놓으면 최신 버전으로 새로고침' : '아래로 당겨서 새로고침'}
            </span>
          </>
        )}
      </div>

      {/* Top Main Navigation Bar */}
      <div className="flex items-center justify-between px-2.5 py-1.5 md:px-4 md:py-2">
        {/* Left: Brand Logo & Title */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="px-2 h-7 sm:h-8 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-500 flex items-center justify-center font-bold text-white text-[10px] sm:text-xs shadow-md shadow-sky-500/20 shrink-0 min-w-[40px] sm:min-w-[48px]">
            Asin
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-semibold text-xs sm:text-base text-slate-900 dark:text-slate-100 tracking-tight whitespace-nowrap truncate">
                {viewMode === 'cad' ? 'Web CAD Editor' : 'Web GIS Editor'}
              </h1>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden lg:block">
              {viewMode === 'cad'
                ? '마커 숨김 · 실척 글자 높이 · 각도 · 정렬 · 객체 색상 반영 (오프라인 지원)'
                : '좌표 CSV · 현장 스냅 드로잉 · GIS SHP 변환 (오프라인 지원)'}
            </p>
          </div>
        </div>

        {/* Right: GIS / CAD Mode Toggle + Hamburger Menu Trigger */}
        <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            role="group"
            aria-label="보기 모드 선택"
            className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setViewMode('gis')}
              aria-pressed={viewMode === 'gis'}
              title="GIS 모드 (측점 마커 및 라벨 겹침 회피 표시)"
              className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-[9px] text-[10.5px] sm:text-[11px] font-bold tracking-tight transition whitespace-nowrap ${
                viewMode === 'gis'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              GIS
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cad')}
              aria-pressed={viewMode === 'cad'}
              title="CAD 모드 (마커 숨김 · 글자 높이/각도/정렬/색상 원본 반영)"
              className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-[9px] text-[10.5px] sm:text-[11px] font-bold tracking-tight transition whitespace-nowrap ${
                viewMode === 'cad'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              CAD
            </button>
          </div>

          <button
            onClick={() => setSettingsOpen(prev => !prev)}
            title="메뉴 (불러오기 · 내보내기 · 측점표 · 속성 · 코드가이드 · 테마 · 도움말)"
            aria-label="메뉴"
            className={`p-2 rounded-xl border transition ${
              settingsOpen
                ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            {settingsOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {settingsOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setSettingsOpen(false)} />
              <div className="fixed sm:absolute right-2 sm:right-0 top-13 sm:top-full sm:mt-2 w-72 max-w-[calc(100vw-16px)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-3 z-50 space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <Menu className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">메뉴</span>
                  </div>
                  <button
                    onClick={() => setSettingsOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    title="닫기"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* File Import / Export */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenImport();
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition"
                  >
                    <Upload className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                    <span>불러오기</span>
                  </button>

                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenExport();
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/20 transition"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>내보내기</span>
                  </button>
                </div>

                {/* Data Management */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenTable();
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                  >
                    <Table2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>측점표</span>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {pointsCount}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenAttributeEditor();
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                  >
                    <Database className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>속성(OD)</span>
                  </button>
                </div>

                {/* UIS Survey & Inspection Code Guide */}
                <button
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenCodeGuide();
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-50/90 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 text-xs font-semibold border border-sky-200 dark:border-sky-800/80 transition"
                >
                  <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>UIS 측량·조사 코드 가이드</span>
                </button>

                {/* Theme & Help */}
                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      setTheme(theme === 'dark' ? 'light' : 'dark');
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>라이트 모드</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span>다크 모드</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenHelp();
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>도움말</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Coordinate & Measurement Bar */}
      <div className="flex flex-wrap items-center justify-between gap-y-1 gap-x-2 px-2.5 py-1 bg-slate-50/90 dark:bg-slate-950/90 border-t border-slate-200 dark:border-slate-800 text-[10px] sm:text-[11px] font-mono">
        {/* Live Drawing Measurement summary if active */}
        {liveMeasurement && liveMeasurement.pointCount > 0 && (
          <div className="flex items-center gap-2 sm:gap-3 text-sky-600 dark:text-sky-400 font-sans">
            <div>
              구간: <strong className="font-mono text-slate-900 dark:text-slate-200">{liveMeasurement.currentSegment.toFixed(3)}m</strong>
            </div>
            <div>
              총 연장: <strong className="font-mono text-slate-900 dark:text-white">{liveMeasurement.totalLength.toFixed(3)}m</strong>
            </div>
            {liveMeasurement.area !== undefined && liveMeasurement.area > 0 && (
              <div>
                면적: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{liveMeasurement.area.toFixed(3)}㎡</strong>
                <span className="text-slate-500 dark:text-slate-400 ml-0.5">
                  ({(liveMeasurement.area / 3.305785).toFixed(3)}평)
                </span>
              </div>
            )}
          </div>
        )}

        {/* Real-time Cursor Coordinates */}
        <div className="flex items-center gap-2 sm:gap-3 ml-auto text-slate-700 dark:text-slate-300">
          {cursorWorld ? (
            <>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 dark:text-slate-500 font-sans">X:</span>
                <span className="text-sky-600 dark:text-sky-300 font-semibold">{cursorWorld.x.toLocaleString('ko-KR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}m</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 dark:text-slate-500 font-sans">Y:</span>
                <span className="text-sky-600 dark:text-sky-300 font-semibold">{cursorWorld.y.toLocaleString('ko-KR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}m</span>
              </div>
            </>
          ) : (
            <span className="text-slate-400 dark:text-slate-500 text-[10px]">화면 터치/이동</span>
          )}

          {activeSnap && (
            <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 text-[9px] sm:text-[10px] font-sans truncate max-w-[160px] sm:max-w-none">
              {activeSnap.label}
              {activeSnap.point.z !== undefined && Number.isFinite(activeSnap.point.z)
                ? ` · Z:${activeSnap.point.z.toFixed(3)}`
                : ''}
            </span>
          )}
        </div>
      </div>
    </header>
  );
};
