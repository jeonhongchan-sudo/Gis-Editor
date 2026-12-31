/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Trash2, X, Zap, RotateCcw, Check, Calculator } from 'lucide-react';
import {
  CAD_STYLE_QUICK_PRESETS,
  getCadStylePreset
} from '../utils/cadStylePresets';
import {
  EJ_COLS,
  EJ_MATERIALS,
  EJ_QUICK_DIAS,
  EjGrid,
  EjLayoutResult,
  EjMaterial,
  EjSettings,
  calcEjLayout,
  computeEjSectionPlan,
  formatEjDepth,
  makeEmptyEjGrid
} from '../utils/ejOperations';

interface EjModalProps {
  initialSettings: EjSettings;
  hasPreselectedLinear: boolean;
  onRequestDepthCalc?: (draftSettings: EjSettings) => void;
  onConfirm: (settings: EjSettings, layout: EjLayoutResult) => void;
  onClose: () => void;
}

const ROW_LABELS = ['1단(하)', '2단(중)', '3단(상)'];
const QUICK_GAPS = [0.1, 0.2, 0.3, 0.5, 0.8, 1.0, 1.5, 2.0];

export const EjModal: React.FC<EjModalProps> = ({
  initialSettings,
  hasPreselectedLinear,
  onRequestDepthCalc,
  onConfirm,
  onClose
}) => {
  const [sulchi, setSulchi] = useState(initialSettings.sulchi);
  const [mat, setMat] = useState<EjMaterial>(initialSettings.mat);
  const [simdo, setSimdo] = useState(initialSettings.simdo);
  const [txtHt, setTxtHt] = useState(initialSettings.txtHt);
  const [txtSt, setTxtSt] = useState(initialSettings.txtSt ?? 'ghs');
  const [grid, setGrid] = useState<EjGrid>(() =>
    initialSettings.grid.map(row => row.map(c => ({ ...c })))
  );

  const [editing, setEditing] = useState<{ r: number; c: number } | null>(null);
  const [cellMode, setCellMode] = useState<'pipe' | 'gap'>('pipe');
  const [cellValInput, setCellValInput] = useState('');
  const [cellHatch, setCellHatch] = useState(false);

  const layout = useMemo(() => calcEjLayout(grid, mat), [grid, mat]);
  const sectionPreview = useMemo(
    () => computeEjSectionPlan({ x: 0, y: 0 }, grid, 0),
    [grid]
  );

  const openCellEditor = (r: number, c: number) => {
    const cell = grid[r][c];
    setEditing({ r, c });
    if (cell.dia < 0) {
      setCellMode('gap');
      setCellValInput(Math.abs(cell.dia).toFixed(2).replace(/\.?0+$/, ''));
      setCellHatch(false);
    } else {
      setCellMode('pipe');
      setCellValInput(cell.dia > 0 ? String(cell.dia) : '');
      setCellHatch(cell.hatch);
    }
  };

  const applyCell = (
    overrideVal?: number,
    overrideHatch?: boolean,
    overrideMode?: 'pipe' | 'gap'
  ) => {
    if (!editing) return;
    const activeMode = overrideMode ?? cellMode;
    const rawNum =
      overrideVal !== undefined ? overrideVal : parseFloat(cellValInput);

    let nextDia = 0;
    let nextHatch = false;
    if (Number.isFinite(rawNum) && rawNum > 0) {
      if (activeMode === 'gap') {
        nextDia = -Number(rawNum.toFixed(4));
        nextHatch = false;
      } else {
        nextDia = Math.round(rawNum);
        nextHatch = overrideHatch !== undefined ? overrideHatch : cellHatch;
      }
    }

    setGrid(prev =>
      prev.map((row, ri) =>
        ri === editing.r
          ? row.map((cell, ci) =>
              ci === editing.c ? { dia: nextDia, hatch: nextHatch } : cell
            )
          : row
      )
    );
    setEditing(null);
  };

  const clearCell = () => {
    if (!editing) return;
    setGrid(prev =>
      prev.map((row, ri) =>
        ri === editing.r
          ? row.map((cell, ci) =>
              ci === editing.c ? { dia: 0, hatch: false } : cell
            )
          : row
      )
    );
    setEditing(null);
  };

  const buildDraftSettings = (): EjSettings => ({
    sulchi: sulchi.trim() || String(new Date().getFullYear()),
    mat,
    simdo: simdo.trim(),
    txtHt: txtHt.trim() || '1.0',
    txtSt: txtSt.trim(),
    grid
  });

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (layout.totW <= 0) return;
    const draft = buildDraftSettings();
    const settings: EjSettings = {
      ...draft,
      simdo: formatEjDepth(draft.simdo)
    };
    onConfirm(settings, layout);
  };

  // Build SVG preview viewport metrics
  const svgPreview = useMemo(() => {
    const vbW = 420;
    const vbH = 128;
    if (!sectionPreview) return { vbW, vbH, scale: 1, ox: 0, oy: 0 };
    const { drawW, drawH } = sectionPreview;
    const scale = Math.min((vbW * 0.86) / drawW, (vbH * 0.78) / drawH);
    const ox = (vbW - drawW * scale) / 2;
    const oy = (vbH + drawH * scale) / 2;
    return { vbW, vbH, scale, ox, oy };
  }, [sectionPreview]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                전기관로 제원 입력 및 단면 작도 (EJ)
              </h2>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                3단×10열 칸을 탭해 실제 관(mm) 또는 공백 간격(m)을 지정하세요
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 space-y-3">
          {/* Top metadata row */}
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                매설년도
              </label>
              <input
                type="text"
                value={sulchi}
                onChange={e => setSulchi(e.target.value)}
                placeholder="2026"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                관종
              </label>
              <select
                value={mat}
                onChange={e => setMat(e.target.value as EjMaterial)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              >
                {EJ_MATERIALS.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                심도 (m)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="decimal"
                  value={simdo}
                  onChange={e => setSimdo(e.target.value)}
                  placeholder="예: 0.7"
                  className="w-full min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
                {onRequestDepthCalc && (
                  <button
                    type="button"
                    onClick={() => onRequestDepthCalc(buildDraftSettings())}
                    title="도면의 심도 텍스트를 선택하여 산술평균 계산"
                    className="shrink-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10.5px] font-bold transition shadow-sm"
                  >
                    <Calculator className="w-3 h-3" />
                    심도계산
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 3x10 Conduit Arrangement Grid (top=3단(상), bottom=1단(하)) */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                관로 배열 (관 밀착 · * = 공수 해치 · G = 공백)
              </span>
              <button
                type="button"
                onClick={() => {
                  setGrid(makeEmptyEjGrid());
                  setEditing(null);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/70 transition"
              >
                <RotateCcw className="w-3 h-3" />
                전체초기화
              </button>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[490px] space-y-1.5">
                {[2, 1, 0].map(r => (
                  <div
                    key={r}
                    className="grid grid-cols-[54px_repeat(10,minmax(0,1fr))] gap-1 items-center"
                  >
                    <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {ROW_LABELS[r]}
                    </span>
                    {Array.from({ length: EJ_COLS }, (_, c) => {
                      const cell = grid[r][c];
                      const isEditing = editing?.r === r && editing?.c === c;
                      const isPipe = cell.dia > 0;
                      const isGap = cell.dia < 0;
                      const gapLabel = isGap
                        ? `G${Math.abs(cell.dia).toFixed(2)}`
                        : '';
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => openCellEditor(r, c)}
                          className={`h-9 rounded-lg font-mono text-[10.5px] font-bold border flex flex-col items-center justify-center leading-none transition active:scale-95 ${
                            isEditing
                              ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                              : isPipe
                                ? cell.hatch
                                  ? 'bg-slate-800 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400 shadow-sm'
                                  : 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700'
                                : isGap
                                  ? 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-dashed border-violet-400 dark:border-violet-600'
                                  : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-700/80 hover:border-amber-400'
                          }`}
                          title={
                            isGap
                              ? `${ROW_LABELS[r]} ${c + 1}열 공백 ${Math.abs(cell.dia).toFixed(2)}m`
                              : `${ROW_LABELS[r]} ${c + 1}열`
                          }
                        >
                          <span>
                            {isPipe ? `${cell.dia}${cell.hatch ? '*' : ''}` : isGap ? gapLabel : '.'}
                          </span>
                          {isPipe && cell.hatch && (
                            <span className="text-[8px] opacity-90 mt-0.5">●해치</span>
                          )}
                          {isGap && (
                            <span className="text-[8px] opacity-80 mt-0.5 font-sans">공백</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Inline cell editor (Pipe mm OR Spacer Gap m) */}
            {editing && (
              <div className="mt-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-400 dark:border-amber-500/80 shadow-md space-y-2 animate-in fade-in duration-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    {ROW_LABELS[editing.r]} · {editing.c + 1}열 유형 선택
                  </span>

                  {/* Pipe vs Gap selector */}
                  <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setCellMode('pipe')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                        cellMode === 'pipe'
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      관(원) mm
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCellMode('gap');
                        setCellHatch(false);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                        cellMode === 'gap'
                          ? 'bg-violet-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      공백(간격) m
                    </button>
                  </div>

                  {cellMode === 'pipe' && (
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={cellHatch}
                        onChange={e => setCellHatch(e.target.checked)}
                        className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                      />
                      공수 (채움/해치)
                    </label>
                  )}
                </div>

                {cellMode === 'pipe' ? (
                  <div className="flex flex-wrap gap-1">
                    {EJ_QUICK_DIAS.map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setCellValInput(String(d));
                          applyCell(d, cellHatch, 'pipe');
                        }}
                        className={`px-2 py-1 rounded-md text-[10.5px] font-mono font-bold border transition ${
                          Number(cellValInput) === d
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {QUICK_GAPS.map(g => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setCellValInput(String(g));
                          applyCell(g, false, 'gap');
                        }}
                        className={`px-2 py-1 rounded-md text-[10.5px] font-mono font-bold border transition ${
                          Number(cellValInput) === g
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-violet-400'
                        }`}
                      >
                        {g}m
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0.01"
                    step={cellMode === 'pipe' ? '1' : '0.05'}
                    autoFocus
                    value={cellValInput}
                    onChange={e => setCellValInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyCell();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        setEditing(null);
                      }
                    }}
                    placeholder={
                      cellMode === 'pipe' ? '관경 직접 입력 (mm)' : '공백 간격 입력 (m, 예: 0.5)'
                    }
                    className="flex-1 min-w-[100px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => applyCell()}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    적용
                  </button>
                  <button
                    type="button"
                    onClick={clearCell}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-[11px] font-semibold flex items-center gap-1 border border-rose-200 dark:border-rose-800/70 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    비우기
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  >
                    닫기
                  </button>
                </div>
              </div>
            )}

            {/* Live summary */}
            <div className="pt-1.5 px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-[11px] font-mono">
              {layout.totW > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-800 dark:text-slate-100">
                  <span className="font-bold text-sky-700 dark:text-sky-400">
                    {layout.mainPipe}
                    {layout.subPipe ? `  +  ${layout.subPipe}` : ''}
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 font-bold">
                    보정: {layout.corrStr}m
                  </span>
                </div>
              ) : (
                <span className="text-slate-400 font-sans">
                  각 칸을 클릭하여 관경(mm) 또는 공백(m)을 입력하세요.
                </span>
              )}
            </div>

            {/* Real-time Section Preview (matching EJ_KR `sec_preview`) */}
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-2 space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
                <span className="font-semibold text-slate-300">단면 실시간 미리보기</span>
                {sectionPreview ? (
                  <span className="font-mono text-amber-400">
                    단면 외곽 {sectionPreview.drawW.toFixed(2)} × {sectionPreview.drawH.toFixed(2)}m · {sectionPreview.circles.length}공
                  </span>
                ) : (
                  <span>배열 입력 시 미리보기 표시</span>
                )}
              </div>
              <svg
                viewBox={`0 0 ${svgPreview.vbW} ${svgPreview.vbH}`}
                className="w-full h-24 block rounded bg-black/90"
              >
                {sectionPreview ? (
                  <>
                    {/* Outer section rectangle */}
                    <rect
                      x={svgPreview.ox}
                      y={svgPreview.oy - sectionPreview.drawH * svgPreview.scale}
                      width={sectionPreview.drawW * svgPreview.scale}
                      height={sectionPreview.drawH * svgPreview.scale}
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="1.4"
                    />
                    {/* Circles + Hatch fill */}
                    {sectionPreview.circles.map((cir, idx) => {
                      const cx = svgPreview.ox + cir.center.x * svgPreview.scale;
                      const cy = svgPreview.oy - cir.center.y * svgPreview.scale;
                      const r = Math.max(1.5, cir.radius * svgPreview.scale);
                      return (
                        <g key={idx}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill={cir.hatch ? 'rgba(250, 204, 21, 0.38)' : 'none'}
                            stroke={cir.hatch ? '#facc15' : '#e2e8f0'}
                            strokeWidth="1.3"
                          />
                          {cir.hatch && (
                            <>
                              <line
                                x1={cx - r * 0.58}
                                y1={cy - r * 0.58}
                                x2={cx + r * 0.58}
                                y2={cy + r * 0.58}
                                stroke="#facc15"
                                strokeWidth="1.2"
                              />
                              <line
                                x1={cx - r * 0.58}
                                y1={cy + r * 0.58}
                                x2={cx + r * 0.58}
                                y2={cy - r * 0.58}
                                stroke="#facc15"
                                strokeWidth="1.2"
                              />
                            </>
                          )}
                        </g>
                      );
                    })}
                  </>
                ) : (
                  <text
                    x={svgPreview.vbW / 2}
                    y={svgPreview.vbH / 2 + 3}
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="11"
                  >
                    칸을 눌러 관경 또는 공백을 추가하세요
                  </text>
                )}
              </svg>
            </div>
          </div>

          {/* Text height & Text style row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  글자 높이 (m)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.05"
                  value={txtHt}
                  onChange={e => setTxtHt(e.target.value)}
                  className="w-18 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  텍스트 스타일
                </label>
                <input
                  type="text"
                  value={txtSt}
                  onChange={e => setTxtSt(e.target.value)}
                  placeholder="ghs"
                  className="w-20 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                />
                <div className="flex items-center gap-1">
                  {CAD_STYLE_QUICK_PRESETS.map(p => {
                    const active = txtSt.trim().toUpperCase() === p.name.toUpperCase();
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setTxtSt(p.name)}
                        title={p.description}
                        className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold border transition ${
                          active
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const matched = getCadStylePreset(txtSt);
                  if (!matched) return null;
                  return (
                    <span className="text-[9.5px] font-mono text-slate-400">
                      ({matched.fontFile}{matched.bigFontFile ? ` + ${matched.bigFontFile}` : ''})
                    </span>
                  );
                })()}
              </div>
            </div>
            <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
              레이어 <strong className="font-mono text-sky-600 dark:text-sky-400">SC992</strong> 자동 생성
            </span>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={layout.totW <= 0}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                layout.totW > 0
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {hasPreselectedLinear ? '확인 → 지시선 시작점 지정' : '확인 → 대상 선형 선택'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
