/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  MousePointer,
  Hand,
  Spline,
  Minus,
  Square,
  Circle,
  Pentagon,
  MapPin,
  Ruler,
  Magnet,
  RotateCcw,
  RotateCw,
  Check,
  X,
  ChevronRight,
  ChevronUp,
  CheckSquare,
  Unlink,
  Scissors,
  ArrowUpRight,
  Link2,
  Move,
  Pencil,
  Wrench,
  Layers,
  Type,
  TextCursorInput,
  Zap,
  Droplets
} from 'lucide-react';
import { ToolMode } from '../types/cad';
import {
  DEFAULT_LABEL_FONT,
  LABEL_FONT_PRESETS,
  LabelFontConfig,
  LabelFontStyleMode,
  getFontFamilyCss
} from '../utils/labelFont';

const OffsetIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 17C5 10.5 10.5 5 17 5" />
    <path d="M10 19C10 14 14 10 19 10" />
    <path d="M14 14L17 17" />
  </svg>
);

const EllipseIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <ellipse cx="12" cy="12" rx="9" ry="5.5" />
  </svg>
);

const LeaderIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 18L11 9H21" />
  </svg>
);

const ManualPointIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <div className="relative inline-flex items-center justify-center">
    <MapPin className={className} />
    <span className="absolute -bottom-1 -right-1 bg-white dark:bg-slate-900 rounded-full p-[1px] border border-current">
      <CheckSquare className="w-2 h-2" />
    </span>
  </div>
);

type CategoryKey = 'draw' | 'edit' | 'coord';
type AccentVariant = 'sky' | 'amber' | 'rose' | 'emerald' | 'purple';

interface SubToolDef {
  id: string;
  label: string;
  title: string;
  icon: React.ReactNode;
  variant: AccentVariant;
  isTool?: ToolMode;
  onSelect: () => void;
}

interface ToolbarProps {
  tool: ToolMode;
  setTool: (tool: ToolMode) => void;
  snapEnabled: boolean;
  setSnapEnabled: (val: boolean | ((prev: boolean) => boolean)) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  activePointsCount: number;
  onFinishDrawing: () => void;
  onCancelDrawing: () => void;
  onOpenManualPoint: () => void;
  showLayerPanel: boolean;
  onToggleLayerPanel: () => void;
  onCloseLayerPanel?: () => void;
  onOpenEj?: () => void;
  onOpenEjj?: () => void;
  onOpenHsp?: () => void;
  labelFont: LabelFontConfig;
  onChangeLabelFont: (next: LabelFontConfig) => void;
  fontPanelOpen: boolean;
  setFontPanelOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  tool,
  setTool,
  snapEnabled,
  setSnapEnabled,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  activePointsCount,
  onFinishDrawing,
  onCancelDrawing,
  onOpenManualPoint,
  showLayerPanel,
  onToggleLayerPanel,
  onCloseLayerPanel,
  onOpenEj,
  onOpenEjj,
  onOpenHsp,
  labelFont,
  onChangeLabelFont,
  fontPanelOpen,
  setFontPanelOpen
}) => {
  const [openMenu, setOpenMenu] = useState<CategoryKey | null>(null);

  const activeVariantClass = (active: boolean, variant: AccentVariant = 'sky') => {
    if (!active) {
      return 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white';
    }
    switch (variant) {
      case 'amber':
        return 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/25';
      case 'rose':
        return 'bg-rose-500 text-white font-semibold shadow-md shadow-rose-500/25';
      case 'emerald':
        return 'bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-600/25';
      case 'purple':
        return 'bg-purple-600 text-white font-semibold shadow-md shadow-purple-600/25';
      default:
        return 'bg-sky-500 text-white font-semibold shadow-md shadow-sky-500/25';
    }
  };

  const selectSubTool = (targetTool: ToolMode) => {
    setTool(targetTool);
    setOpenMenu(null);
  };

  const drawTools: SubToolDef[] = [
    {
      id: 'polyline',
      label: '연속선',
      title: '연속선 / 측점 연결 (Polyline)',
      icon: <Spline className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'polyline',
      onSelect: () => selectSubTool('polyline')
    },
    {
      id: 'line',
      label: '직선',
      title: '단일선 (Line)',
      icon: <Minus className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'line',
      onSelect: () => selectSubTool('line')
    },
    {
      id: 'rectangle',
      label: '사각형',
      title: '사각형 그리기 (Rectangle)',
      icon: <Square className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'rectangle',
      onSelect: () => selectSubTool('rectangle')
    },
    {
      id: 'circle',
      label: '원',
      title: '원 그리기 (Circle)',
      icon: <Circle className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'circle',
      onSelect: () => selectSubTool('circle')
    },
    {
      id: 'ellipse',
      label: '타원',
      title: '타원 그리기 (Ellipse)',
      icon: <EllipseIcon className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'ellipse',
      onSelect: () => selectSubTool('ellipse')
    },
    {
      id: 'polygon',
      label: '다각형선',
      title: '다각형 선 그리기 (폐합 Line)',
      icon: <Pentagon className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'polygon',
      onSelect: () => selectSubTool('polygon')
    },
    {
      id: 'leader',
      label: '인출선',
      title: '인출선 (마커 없는 선형 글자 표시)',
      icon: <LeaderIcon className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'leader',
      onSelect: () => selectSubTool('leader')
    },
    {
      id: 'text',
      label: '문자',
      title: '문자 입력 (위치 선택 후 글자 입력)',
      icon: <TextCursorInput className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'text',
      onSelect: () => selectSubTool('text')
    },
    ...(onOpenEj
      ? [
          {
            id: 'ej',
            label: '전기관로',
            title: '전기관로 제원 입력 및 단면 작도 (EJ)',
            icon: <Zap className="w-4 h-4 shrink-0" />,
            variant: 'amber' as AccentVariant,
            onSelect: () => {
              setOpenMenu(null);
              setFontPanelOpen(false);
              onOpenEj();
            }
          }
        ]
      : []),
    ...(onOpenHsp
      ? [
          {
            id: 'hsp',
            label: '하수관로',
            title: '하수배관 제원 입력 및 라벨링 (HSP)',
            icon: <Droplets className="w-4 h-4 shrink-0" />,
            variant: 'sky' as AccentVariant,
            onSelect: () => {
              setOpenMenu(null);
              setFontPanelOpen(false);
              onOpenHsp();
            }
          }
        ]
      : [])
  ];

  const editTools: SubToolDef[] = [
    {
      id: 'move',
      label: '객체이동',
      title: '객체 이동 (Move)',
      icon: <Move className="w-4 h-4 shrink-0" />,
      variant: 'amber',
      isTool: 'move',
      onSelect: () => selectSubTool('move')
    },
    {
      id: 'rotate',
      label: '객체회전',
      title: '객체 회전 (Rotate / RO)',
      icon: <RotateCw className="w-4 h-4 shrink-0" />,
      variant: 'amber',
      isTool: 'rotate',
      onSelect: () => selectSubTool('rotate')
    },
    {
      id: 'offset',
      label: '옵셋',
      title: '간격띄우기 (Offset - 평행선/도형)',
      icon: <OffsetIcon className="w-4 h-4 shrink-0" />,
      variant: 'emerald',
      isTool: 'offset',
      onSelect: () => selectSubTool('offset')
    },
    {
      id: 'break',
      label: '끊기',
      title: '선 끊기 (Break)',
      icon: <Unlink className="w-4 h-4 shrink-0" />,
      variant: 'rose',
      isTool: 'break',
      onSelect: () => selectSubTool('break')
    },
    {
      id: 'trim',
      label: '자르기',
      title: '선 자르기 (Trim)',
      icon: <Scissors className="w-4 h-4 shrink-0" />,
      variant: 'rose',
      isTool: 'trim',
      onSelect: () => selectSubTool('trim')
    },
    {
      id: 'extend',
      label: '연장',
      title: '선 연장 (Extend)',
      icon: <ArrowUpRight className="w-4 h-4 shrink-0" />,
      variant: 'emerald',
      isTool: 'extend',
      onSelect: () => selectSubTool('extend')
    },
    {
      id: 'join',
      label: '결합',
      title: '선 결합 (Join)',
      icon: <Link2 className="w-4 h-4 shrink-0" />,
      variant: 'amber',
      isTool: 'join',
      onSelect: () => selectSubTool('join')
    },
    ...(onOpenEjj
      ? [
          {
            id: 'ejj',
            label: '연장변경',
            title: 'EJ 연장 표기 일괄 변경 (정수/소수점 1자리) · EJJ',
            icon: <Zap className="w-4 h-4 shrink-0" />,
            variant: 'sky' as AccentVariant,
            onSelect: () => {
              setOpenMenu(null);
              setFontPanelOpen(false);
              onOpenEjj();
            }
          }
        ]
      : [])
  ];

  const coordTools: SubToolDef[] = [
    {
      id: 'manual-point',
      label: '좌표입력',
      title: '좌표 직접 입력하여 측점 생성',
      icon: <ManualPointIcon className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      onSelect: () => {
        setOpenMenu(null);
        onOpenManualPoint();
      }
    },
    {
      id: 'point',
      label: '측점추가',
      title: '화면 클릭으로 측점 추가',
      icon: <MapPin className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'point',
      onSelect: () => selectSubTool('point')
    },
    {
      id: 'measure',
      label: '거리측정',
      title: '거리/구간 측정 (Measure)',
      icon: <Ruler className="w-4 h-4 shrink-0" />,
      variant: 'sky',
      isTool: 'measure',
      onSelect: () => selectSubTool('measure')
    }
  ];

  const activeDrawTool = drawTools.find(t => t.isTool === tool) || null;
  const activeEditTool = editTools.find(t => t.isTool === tool) || null;
  const activeCoordTool = coordTools.find(t => t.isTool === tool) || null;

  const toggleCategory = (key: CategoryKey) => {
    onCloseLayerPanel?.();
    setFontPanelOpen(false);
    setOpenMenu(prev => (prev === key ? null : key));
  };

  const handleToggleLayer = () => {
    setOpenMenu(null);
    setFontPanelOpen(false);
    onToggleLayerPanel();
  };

  const handleToggleFont = () => {
    setOpenMenu(null);
    onCloseLayerPanel?.();
    setFontPanelOpen(prev => !prev);
  };

  const handleDirectTool = (target: ToolMode) => {
    setOpenMenu(null);
    setFontPanelOpen(false);
    setTool(target);
  };

  const openMenuMeta: { key: CategoryKey; title: string; items: SubToolDef[] } | null =
    openMenu === 'draw'
      ? { key: 'draw', title: '그리기 도구', items: drawTools }
      : openMenu === 'edit'
        ? { key: 'edit', title: '편집 도구', items: editTools }
        : openMenu === 'coord'
          ? { key: 'coord', title: '좌표 · 측정', items: coordTools }
          : null;

  const dockButtonBase =
    'relative rounded-xl transition flex flex-col items-center justify-center gap-0.5 select-none whitespace-nowrap';

  return (
    <>
      {/* Backdrop to dismiss open submenu or font panel when tapping canvas */}
      {(openMenu || fontPanelOpen) && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => {
            setOpenMenu(null);
            setFontPanelOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* 1. Desktop, Tablet & Landscape Phone Dock (Left Vertical Center, Single Compact Column) */}
      <div className="hidden sm:flex flex-col gap-0.5 [@media(max-height:540px)]:gap-[1px] absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-[54px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 p-1 rounded-2xl shadow-2xl max-h-[calc(100%-12px)] overflow-y-auto">
        {/* Select */}
        <button
          onClick={() => handleDirectTool('select')}
          title="영역 / 객체 선택"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${activeVariantClass(tool === 'select', 'sky')}`}
        >
          <MousePointer className="w-4 h-4 shrink-0" />
          <span className="text-[9px] leading-tight">선택</span>
        </button>

        {/* Pan */}
        <button
          onClick={() => handleDirectTool('pan')}
          title="화면 이동"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${activeVariantClass(tool === 'pan', 'sky')}`}
        >
          <Hand className="w-4 h-4 shrink-0" />
          <span className="text-[9px] leading-tight">이동</span>
        </button>

        {/* Snap */}
        <button
          onClick={() => {
            setOpenMenu(null);
            setSnapEnabled(prev => !prev);
          }}
          title={`자석 스냅 (${snapEnabled ? '켜짐' : '꺼짐'})`}
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${activeVariantClass(snapEnabled, 'emerald')}`}
        >
          <Magnet className="w-4 h-4 shrink-0" />
          <span className="text-[9px] leading-tight">스냅</span>
        </button>

        <div className="h-px bg-slate-200 dark:bg-slate-700/70 my-0.5 mx-1" />

        {/* Draw Category */}
        <button
          onClick={() => toggleCategory('draw')}
          title="그리기 (연속선·직선·사각형·원·타원·다각형선·인출선·문자)"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${
            activeDrawTool
              ? activeVariantClass(true, activeDrawTool.variant)
              : openMenu === 'draw'
                ? 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 font-semibold'
                : activeVariantClass(false)
          }`}
        >
          {activeDrawTool ? activeDrawTool.icon : <Pencil className="w-4 h-4 shrink-0" />}
          <span className="text-[9px] leading-tight truncate max-w-full">
            {activeDrawTool ? activeDrawTool.label : '그리기'}
          </span>
          <ChevronRight className={`w-2.5 h-2.5 absolute right-0.5 top-1 opacity-70 transition-transform ${openMenu === 'draw' ? 'rotate-90' : ''}`} />
        </button>

        {/* Edit Category */}
        <button
          onClick={() => toggleCategory('edit')}
          title="편집 (객체이동·옵셋·끊기·자르기·연장·결합)"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${
            activeEditTool
              ? activeVariantClass(true, activeEditTool.variant)
              : openMenu === 'edit'
                ? 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 font-semibold'
                : activeVariantClass(false)
          }`}
        >
          {activeEditTool ? activeEditTool.icon : <Wrench className="w-4 h-4 shrink-0" />}
          <span className="text-[9px] leading-tight truncate max-w-full">
            {activeEditTool ? activeEditTool.label : '편집'}
          </span>
          <ChevronRight className={`w-2.5 h-2.5 absolute right-0.5 top-1 opacity-70 transition-transform ${openMenu === 'edit' ? 'rotate-90' : ''}`} />
        </button>

        {/* Coordinate & Measure Category */}
        <button
          onClick={() => toggleCategory('coord')}
          title="좌표 · 측정 (좌표입력·측점추가·거리측정)"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${
            activeCoordTool
              ? activeVariantClass(true, activeCoordTool.variant)
              : openMenu === 'coord'
                ? 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 font-semibold'
                : activeVariantClass(false)
          }`}
        >
          {activeCoordTool ? activeCoordTool.icon : <MapPin className="w-4 h-4 shrink-0" />}
          <span className="text-[9px] leading-tight truncate max-w-full">
            {activeCoordTool ? activeCoordTool.label : '좌표'}
          </span>
          <ChevronRight className={`w-2.5 h-2.5 absolute right-0.5 top-1 opacity-70 transition-transform ${openMenu === 'coord' ? 'rotate-90' : ''}`} />
        </button>

        {/* Layer Panel Trigger */}
        <button
          onClick={handleToggleLayer}
          title="도면 레이어 관리"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${activeVariantClass(showLayerPanel, 'purple')}`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span className="text-[9px] leading-tight">레이어</span>
        </button>

        {/* Label Font Settings Trigger */}
        <button
          onClick={handleToggleFont}
          title="지도·도면 라벨 폰트 설정"
          className={`${dockButtonBase} py-1.5 [@media(max-height:540px)]:py-1 px-1 ${activeVariantClass(fontPanelOpen, 'sky')}`}
        >
          <Type className="w-4 h-4 shrink-0" />
          <span className="text-[9px] leading-tight">폰트</span>
        </button>
      </div>

      {/* Desktop / Tablet / Landscape Submenu Flyout (Right next to Left Dock) */}
      {openMenuMeta && (
        <div className="hidden sm:flex flex-col absolute left-[68px] sm:left-[72px] top-1/2 -translate-y-1/2 z-30 w-56 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/90 rounded-2xl shadow-2xl p-2.5 gap-2 max-h-[calc(100%-16px)] overflow-y-auto animate-in fade-in slide-in-from-left-2 duration-150">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 px-1">
              {openMenuMeta.title}
            </span>
            <button
              onClick={() => setOpenMenu(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="닫기"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {openMenuMeta.items.map(item => {
              const isItemActive = item.isTool !== undefined && tool === item.isTool;
              return (
                <button
                  key={item.id}
                  onClick={item.onSelect}
                  title={item.title}
                  className={`min-h-[42px] px-2.5 py-2 rounded-xl text-[11px] font-medium transition flex items-center gap-2 whitespace-nowrap border ${
                    isItemActive
                      ? `${activeVariantClass(true, item.variant)} border-transparent`
                      : 'bg-slate-50/90 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Label Font Settings Popover (Anchored to Left Dock on sm+, Above Bottom Dock on Mobile) */}
      {fontPanelOpen && (
        <div className="absolute bottom-20 left-2 right-2 mx-auto max-w-sm max-h-[calc(100%-92px)] sm:mx-0 sm:right-auto sm:bottom-auto sm:left-[72px] sm:top-1/2 sm:-translate-y-1/2 sm:w-76 sm:max-w-[calc(100vw-88px)] sm:max-h-[calc(100%-24px)] overflow-y-auto z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/90 rounded-2xl shadow-2xl p-3.5 space-y-3 animate-in fade-in zoom-in-95 duration-150">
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
                title="닫기"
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
              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">{labelFont.sizePx}px</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onChangeLabelFont({ ...labelFont, sizePx: Math.max(9, labelFont.sizePx - 1) })}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center"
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
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center"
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
      )}

      {/* 2. Mobile Portrait Bottom Dock (< sm) */}
      <div className="sm:hidden absolute bottom-2.5 left-2 right-2 z-20 flex flex-col items-center">
        {/* Submenu Drawer Above Bottom Dock */}
        {openMenuMeta && (
          <div className="mb-2 w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/90 p-2.5 rounded-2xl shadow-2xl space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                {openMenuMeta.title}
              </span>
              <button
                onClick={() => setOpenMenu(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
                title="닫기"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className={`grid gap-1.5 ${openMenuMeta.items.length <= 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>
              {openMenuMeta.items.map(item => {
                const isItemActive = item.isTool !== undefined && tool === item.isTool;
                return (
                  <button
                    key={item.id}
                    onClick={item.onSelect}
                    className={`min-h-[48px] p-2 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap border transition ${
                      isItemActive
                        ? `${activeVariantClass(true, item.variant)} border-transparent`
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700/70'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary 8-Item Bottom Dock */}
        <div className="w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700/90 px-1 py-1 rounded-2xl shadow-2xl grid grid-cols-8 gap-0.5">
          <button
            onClick={() => handleDirectTool('select')}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${activeVariantClass(tool === 'select', 'sky')}`}
          >
            <MousePointer className="w-4 h-4 shrink-0" />
            <span className="text-[8.5px] leading-tight">선택</span>
          </button>

          <button
            onClick={() => handleDirectTool('pan')}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${activeVariantClass(tool === 'pan', 'sky')}`}
          >
            <Hand className="w-4 h-4 shrink-0" />
            <span className="text-[8.5px] leading-tight">이동</span>
          </button>

          <button
            onClick={() => {
              setOpenMenu(null);
              setFontPanelOpen(false);
              setSnapEnabled(prev => !prev);
            }}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${activeVariantClass(snapEnabled, 'emerald')}`}
          >
            <Magnet className="w-4 h-4 shrink-0" />
            <span className="text-[8.5px] leading-tight">스냅</span>
          </button>

          <button
            onClick={() => toggleCategory('draw')}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${
              activeDrawTool
                ? activeVariantClass(true, activeDrawTool.variant)
                : openMenu === 'draw'
                  ? 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 font-semibold'
                  : activeVariantClass(false)
            }`}
          >
            {activeDrawTool ? activeDrawTool.icon : <Pencil className="w-4 h-4 shrink-0" />}
            <span className="text-[8.5px] leading-tight truncate max-w-full">
              {activeDrawTool ? activeDrawTool.label : '그리기'}
            </span>
            <ChevronUp className={`w-2 h-2 absolute right-0.5 top-0.5 opacity-65 transition-transform ${openMenu === 'draw' ? 'rotate-180' : ''}`} />
          </button>

          <button
            onClick={() => toggleCategory('edit')}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${
              activeEditTool
                ? activeVariantClass(true, activeEditTool.variant)
                : openMenu === 'edit'
                  ? 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 font-semibold'
                  : activeVariantClass(false)
            }`}
          >
            {activeEditTool ? activeEditTool.icon : <Wrench className="w-4 h-4 shrink-0" />}
            <span className="text-[8.5px] leading-tight truncate max-w-full">
              {activeEditTool ? activeEditTool.label : '편집'}
            </span>
            <ChevronUp className={`w-2 h-2 absolute right-0.5 top-0.5 opacity-65 transition-transform ${openMenu === 'edit' ? 'rotate-180' : ''}`} />
          </button>

          <button
            onClick={() => toggleCategory('coord')}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${
              activeCoordTool
                ? activeVariantClass(true, activeCoordTool.variant)
                : openMenu === 'coord'
                  ? 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 font-semibold'
                  : activeVariantClass(false)
            }`}
          >
            {activeCoordTool ? activeCoordTool.icon : <MapPin className="w-4 h-4 shrink-0" />}
            <span className="text-[8.5px] leading-tight truncate max-w-full">
              {activeCoordTool ? activeCoordTool.label : '좌표'}
            </span>
            <ChevronUp className={`w-2 h-2 absolute right-0.5 top-0.5 opacity-65 transition-transform ${openMenu === 'coord' ? 'rotate-180' : ''}`} />
          </button>

          <button
            onClick={handleToggleLayer}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${activeVariantClass(showLayerPanel, 'purple')}`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="text-[8.5px] leading-tight">레이어</span>
          </button>

          <button
            onClick={handleToggleFont}
            className={`${dockButtonBase} min-h-[44px] py-1 px-0.5 ${activeVariantClass(fontPanelOpen, 'sky')}`}
          >
            <Type className="w-4 h-4 shrink-0" />
            <span className="text-[8.5px] leading-tight">폰트</span>
          </button>
        </div>
      </div>

      {/* 3. Floating Action Controls for Active Drawing (Responsive) */}
      {activePointsCount > 0 && (
        <div className="absolute bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-400 dark:border-sky-500/70 px-2.5 py-1.5 rounded-xl shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-150 w-max max-w-[96vw]">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1 whitespace-nowrap shrink-0 tabular-nums">
            <strong className="text-sky-600 dark:text-sky-400 font-semibold">{activePointsCount}</strong>점
          </span>

          {(tool === 'polyline' || tool === 'polygon' || tool === 'measure') && (
            <button
              onClick={onFinishDrawing}
              disabled={activePointsCount < 2}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold text-[11px] whitespace-nowrap shrink-0 transition ${
                activePointsCount >= 2
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>완료</span>
            </button>
          )}

          <button
            onClick={onCancelDrawing}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium text-[11px] whitespace-nowrap shrink-0 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>취소</span>
          </button>
        </div>
      )}

      {/* 4. Top Right Quick Undo / Redo (Vertical Stack) */}
      <div className="absolute top-14 right-2 sm:top-4 sm:right-3 z-20 flex flex-col items-center gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 p-1 rounded-xl shadow-lg">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          title="실행 취소 (Ctrl+Z)"
          className={`p-1.5 sm:p-2 rounded-lg transition ${
            canUndo ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800' : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          title="다시 실행 (Ctrl+Y)"
          className={`p-1.5 sm:p-2 rounded-lg transition ${
            canRedo ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800' : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
          }`}
        >
          <RotateCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>
    </>
  );
};
