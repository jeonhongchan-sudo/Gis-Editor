/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Layers, 
  Table2, 
  Upload, 
  Download, 
  HelpCircle,
  Menu,
  X,
  Sun,
  Moon,
  MapPin,
  Database,
  ArrowDown,
  RefreshCw,
  Type,
  RotateCcw
} from 'lucide-react';
import { Point2D, SnapPoint } from '../types/cad';
import { PWAInstallButton } from './PWAInstallButton';
import {
  DEFAULT_LABEL_FONT,
  LABEL_FONT_PRESETS,
  LabelFontConfig,
  LabelFontStyleMode,
  getFontFamilyCss
} from '../utils/labelFont';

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
  onToggleLayerPanel: () => void;
  onOpenHelp: () => void;
  onOpenManualPoint: () => void;
  onRefreshApp?: () => Promise<void>;
  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;
  labelFont: LabelFontConfig;
  onChangeLabelFont: (next: LabelFontConfig) => void;
  fontPanelOpen: boolean;
  setFontPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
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
  onToggleLayerPanel,
  onOpenHelp,
  onOpenManualPoint,
  onRefreshApp,
  theme,
  setTheme,
  labelFont,
  onChangeLabelFont,
  fontPanelOpen,
  setFontPanelOpen
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
    if (isRefreshing || !onRefreshApp || mobileMenuOpen) return;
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
        <div className="flex items-center gap-2">
          <div className="px-2 h-7 sm:h-8 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-500 flex items-center justify-center font-bold text-white text-[10px] sm:text-xs shadow-md shadow-sky-500/20 shrink-0 min-w-[40px] sm:min-w-[48px]">
            Asin
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-semibold text-xs sm:text-base text-slate-900 dark:text-slate-100 tracking-tight whitespace-nowrap">
                Web GIS Editor
              </h1>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden lg:block">
              좌표 CSV · 현장 스냅 드로잉 · GIS SHP 변환 (오프라인 지원)
            </p>
          </div>
        </div>

        {/* Right: Actions & PWA Install Button */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Theme Toggle */}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            title={theme === 'dark' ? '라이트 모드' : '다크 모드'}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Label Font Settings Button & Popover */}
          <div className="relative">
            <button
              onClick={() => setFontPanelOpen(prev => !prev)}
              title="지도·도면 라벨 폰트 설정"
              className={`flex items-center gap-1 px-2 py-2 sm:py-1.5 rounded-xl border text-xs font-medium transition ${
                fontPanelOpen
                  ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">폰트</span>
            </button>

            {fontPanelOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setFontPanelOpen(false)} />
                <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full sm:mt-2 w-72 max-w-[calc(100vw-16px)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-3.5 z-50 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Type className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">라벨 폰트 설정</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onChangeLabelFont(DEFAULT_LABEL_FONT)}
                        title="기본 심플 설정으로 초기화"
                        className="flex items-center gap-1 px-1.5 py-1 rounded-lg text-[10px] font-semibold text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>초기화</span>
                      </button>
                      <button
                        onClick={() => setFontPanelOpen(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Font Family Presets */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">서체</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LABEL_FONT_PRESETS.map(preset => {
                        const active = labelFont.family === preset.id;
                        return (
                          <button
                            key={preset.id}
                            onClick={() => onChangeLabelFont({ ...labelFont, family: preset.id })}
                            style={{ fontFamily: preset.css }}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] border text-left transition flex items-center justify-between ${
                              active
                                ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                                : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="truncate">{preset.label}</span>
                            <span className={`text-[9px] font-mono ${active ? 'text-sky-100' : 'text-slate-400'}`}>Aa</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Style Mode */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">표현 스타일</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'simple', label: '심플(기본)' },
                          { id: 'layer', label: '레이어색' },
                          { id: 'bold-halo', label: '굵게 강조' }
                        ] as { id: LabelFontStyleMode; label: string }[]
                      ).map(opt => (
                        <button
                          key={opt.id}
                          onClick={() => onChangeLabelFont({ ...labelFont, styleMode: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition ${
                            labelFont.styleMode === opt.id
                              ? 'bg-sky-600 text-white border-sky-500 shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Size & Zoom Scaling */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">글자 크기</span>
                      <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{labelFont.sizePx}px</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onChangeLabelFont({ ...labelFont, sizePx: Math.max(9, labelFont.sizePx - 1) })}
                        className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center"
                      >
                        -
                      </button>
                      <input
                        type="range"
                        min={9}
                        max={20}
                        step={1}
                        value={labelFont.sizePx}
                        onChange={e => onChangeLabelFont({ ...labelFont, sizePx: Number(e.target.value) })}
                        className="flex-1 accent-sky-500 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg"
                      />
                      <button
                        onClick={() => onChangeLabelFont({ ...labelFont, sizePx: Math.min(20, labelFont.sizePx + 1) })}
                        className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>

                    <label className="flex items-center justify-between pt-1 cursor-pointer select-none">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">확대/축소 시 글자 크기 비례</span>
                      <input
                        type="checkbox"
                        checked={labelFont.scaleWithZoom}
                        onChange={e => onChangeLabelFont({ ...labelFont, scaleWithZoom: e.target.checked })}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                      />
                    </label>
                  </div>

                  {/* Live Preview Swatch */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden grid grid-cols-2 text-center">
                    <div className="px-2 py-2 bg-[#f4efd8] flex items-center justify-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600 border border-white shrink-0" />
                      <span
                        style={{
                          fontFamily: getFontFamilyCss(labelFont.family),
                          fontSize: `${Math.min(16, labelFont.sizePx)}px`,
                          fontWeight: labelFont.styleMode === 'bold-halo' ? 600 : labelFont.styleMode === 'layer' ? 500 : 400,
                          color: labelFont.styleMode === 'simple' ? '#1e293b' : '#0284c7',
                          textShadow: labelFont.styleMode === 'bold-halo'
                            ? '0 0 2px #fff, 0 0 2px #fff'
                            : '0 0 1.5px rgba(255,255,255,0.85)'
                        }}
                      >
                        261112-05
                      </span>
                    </div>
                    <div className="px-2 py-2 bg-[#0f172a] flex items-center justify-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 border border-slate-900 shrink-0" />
                      <span
                        style={{
                          fontFamily: getFontFamilyCss(labelFont.family),
                          fontSize: `${Math.min(16, labelFont.sizePx)}px`,
                          fontWeight: labelFont.styleMode === 'bold-halo' ? 600 : labelFont.styleMode === 'layer' ? 500 : 400,
                          color: labelFont.styleMode === 'simple' ? '#f1f5f9' : '#38bdf8',
                          textShadow: labelFont.styleMode === 'bold-halo'
                            ? '0 0 2px #090d16, 0 0 2px #090d16'
                            : '0 0 1.5px rgba(9,13,22,0.75)'
                        }}
                      >
                        261112-05
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* PWA Install Button */}
          <PWAInstallButton />

          {/* Import Button */}
          <button
            onClick={onOpenImport}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
          >
            <Upload className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
            <span className="hidden md:inline">불러오기</span>
          </button>

          {/* Export Button */}
          <button
            onClick={onOpenExport}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-medium shadow-md shadow-emerald-600/30 transition whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">내보내기 (SHP/CSV)</span>
            <span className="sm:hidden">내보내기</span>
          </button>

          {/* Points Table Button (Hidden on small mobile, accessible via menu) */}
          <button
            onClick={onOpenTable}
            title="측점 좌표 목록 표"
            className="hidden sm:flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
          >
            <Table2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden md:inline">측점표</span>
            <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1 rounded-full font-mono">
              {pointsCount}
            </span>
          </button>

          {/* Attribute Editor Button */}
          <button
            onClick={onOpenAttributeEditor}
            title="객체 속성 및 오토캐드 맵(OD) 데이터 관리"
            className="hidden sm:flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
          >
            <Database className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden md:inline">속성(OD)</span>
          </button>

          {/* Layers Button */}
          <button
            onClick={onToggleLayerPanel}
            title="도면 레이어 관리"
            className="hidden sm:flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium border border-slate-200 dark:border-slate-700 transition"
          >
            <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span className="hidden md:inline">레이어</span>
          </button>

          {/* Help Modal */}
          <button
            onClick={onOpenHelp}
            title="사용 방법 및 도움말"
            className="hidden sm:block p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {/* Mobile Menu Toggle Button (< 640px) */}
          <button
            onClick={() => setMobileMenuOpen(prev => !prev)}
            className="sm:hidden p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition"
            title="메뉴"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Dropdown Menu (on < 640px) */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 flex flex-col gap-1.5 animate-in slide-in-from-top-2 duration-150">
          {/* Mobile Buttons Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTable();
              }}
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium shadow-sm"
            >
              <Table2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>측점표 ({pointsCount})</span>
            </button>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAttributeEditor();
              }}
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 text-xs font-medium shadow-sm"
            >
              <Database className="w-3.5 h-3.5" />
              <span>속성/OD</span>
            </button>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onToggleLayerPanel();
              }}
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium shadow-sm"
            >
              <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>레이어</span>
            </button>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenManualPoint();
              }}
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 text-xs font-medium shadow-sm"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>좌표입력</span>
            </button>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenHelp();
              }}
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium"
            >
              <HelpCircle className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>도움말</span>
            </button>
          </div>
        </div>
      )}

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
