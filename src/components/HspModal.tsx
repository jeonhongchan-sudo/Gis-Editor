/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Droplets, X } from 'lucide-react';
import {
  CAD_STYLE_QUICK_PRESETS,
  getCadStylePreset
} from '../utils/cadStylePresets';
import {
  HSP_COLORS,
  HSP_LAYER_NAME,
  HSP_MATERIALS,
  HSP_PURPOSES,
  HspPurposeIndex,
  HspSettings,
  buildHspJewonString
} from '../utils/hspOperations';

interface HspModalProps {
  initialSettings: HspSettings;
  hasPreselectedLinear: boolean;
  preselectedLength?: number;
  onConfirm: (settings: HspSettings) => void;
  onClose: () => void;
}

export const HspModal: React.FC<HspModalProps> = ({
  initialSettings,
  hasPreselectedLinear,
  preselectedLength,
  onConfirm,
  onClose
}) => {
  const [sulchi, setSulchi] = useState(initialSettings.sulchi);
  const [yongdo, setYongdo] = useState<HspPurposeIndex>(initialSettings.yongdo);
  const [jilsel, setJilsel] = useState(initialSettings.jilsel);
  const [gandan1, setGandan1] = useState(initialSettings.gandan1);
  const [gandan2, setGandan2] = useState(initialSettings.gandan2);
  const [minsim, setMinsim] = useState(initialSettings.minsim);
  const [maxsim, setMaxsim] = useState(initialSettings.maxsim);
  const [lcolor, setLcolor] = useState(initialSettings.lcolor);
  const [tcolor, setTcolor] = useState(initialSettings.tcolor);
  const [txtHt, setTxtHt] = useState(initialSettings.txtHt);
  const [txtSt, setTxtSt] = useState(initialSettings.txtSt);

  const previewSettings = useMemo<HspSettings>(
    () => ({
      sulchi: sulchi.trim() || String(new Date().getFullYear()),
      yongdo,
      jilsel,
      gandan1: gandan1.trim(),
      gandan2: gandan2.trim() || '0',
      minsim: minsim.trim() || '0.0',
      maxsim: maxsim.trim() || '0.0',
      lcolor,
      tcolor,
      txtHt: txtHt.trim() || '1.0',
      txtSt: txtSt.trim()
    }),
    [sulchi, yongdo, jilsel, gandan1, gandan2, minsim, maxsim, lcolor, tcolor, txtHt, txtSt]
  );

  const previewText = useMemo(
    () => buildHspJewonString(previewSettings, preselectedLength ?? 12.3),
    [previewSettings, preselectedLength]
  );

  const lColorObj = HSP_COLORS.find(c => c.index === lcolor) || HSP_COLORS[0];
  const tColorObj = HSP_COLORS.find(c => c.index === tcolor) || HSP_COLORS[0];
  const canSubmit = previewSettings.gandan1.length > 0;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSubmit) return;
    onConfirm(previewSettings);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Droplets className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                하수배관 제원 입력 (HSP)
              </h2>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                제원 속성을 입력하고 대상 배관에 인출선 라벨을 배치합니다 (0/90/180/270° 스냅)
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 space-y-3">
          {/* Installation Year */}
          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
              설치연도
            </label>
            <input
              type="text"
              value={sulchi}
              onChange={e => setSulchi(e.target.value)}
              placeholder="2026"
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Purpose */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5">
            <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
              용도 선택
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {HSP_PURPOSES.map(p => {
                const active = yongdo === p.index;
                return (
                  <button
                    key={p.index}
                    type="button"
                    onClick={() => setYongdo(p.index)}
                    className={`py-1.5 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pipe Material (18 options matching HSP_KR) */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5">
            <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
              관재질 선택
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {HSP_MATERIALS.map(m => {
                const active = jilsel === m.index;
                return (
                  <button
                    key={m.index}
                    type="button"
                    onClick={() => setJilsel(m.index)}
                    title={m.code ? `${m.label} → ${m.code}` : '빈 문자열'}
                    className={`px-1.5 py-1.5 rounded-lg text-[11px] font-semibold border transition leading-tight truncate ${
                      active
                        ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Diameter & Depth */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                관경1 (mm)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={gandan1}
                onChange={e => setGandan1(e.target.value)}
                placeholder="200"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                관경2 (0=원형)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={gandan2}
                onChange={e => setGandan2(e.target.value)}
                placeholder="0"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                최소심도 (m)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={minsim}
                onChange={e => setMinsim(e.target.value)}
                placeholder="0.0"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                최대심도 (m)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={maxsim}
                onChange={e => setMaxsim(e.target.value)}
                placeholder="0.0"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Leader / Text Colors */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span>지시선 색상</span>
                <span
                  className="inline-block w-3 h-3 rounded-sm border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: lColorObj.hex || '#38bdf8' }}
                />
              </label>
              <select
                value={lcolor}
                onChange={e => setLcolor(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              >
                {HSP_COLORS.map(c => (
                  <option key={c.index} value={c.index}>
                    {c.label} {c.aci === 256 ? '' : `(ACI ${c.aci})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span>문자 색상</span>
                <span
                  className="inline-block w-3 h-3 rounded-sm border border-slate-300 dark:border-slate-600"
                  style={{ backgroundColor: tColorObj.hex || '#38bdf8' }}
                />
              </label>
              <select
                value={tcolor}
                onChange={e => setTcolor(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              >
                {HSP_COLORS.map(c => (
                  <option key={c.index} value={c.index}>
                    {c.label} {c.aci === 256 ? '' : `(ACI ${c.aci})`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Text Height & Style */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block">
                글자 높이 (m)
              </label>
              <input
                type="number"
                step="any"
                min="0.05"
                value={txtHt}
                onChange={e => setTxtHt(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                  텍스트 스타일
                </label>
                {(() => {
                  const matched = getCadStylePreset(txtSt);
                  if (!matched) return null;
                  return (
                    <span className="text-[9.5px] font-mono text-slate-400 truncate">
                      {matched.fontFile}{matched.bigFontFile ? `+${matched.bigFontFile}` : ''}
                    </span>
                  );
                })()}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={txtSt}
                  onChange={e => setTxtSt(e.target.value)}
                  placeholder="ghs"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                />
                {CAD_STYLE_QUICK_PRESETS.map(p => {
                  const active = txtSt.trim().toUpperCase() === p.name.toUpperCase();
                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setTxtSt(p.name)}
                      title={p.description}
                      className={`px-1.5 py-1.5 rounded-lg text-[10px] font-mono font-bold border transition shrink-0 ${
                        active
                          ? 'bg-cyan-600 text-white border-cyan-500'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Spec Preview */}
          <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold">
                제원 미리보기 ({preselectedLength !== undefined ? '선택 배관 실측 연장' : '예시 연장 12.3m'})
              </span>
              <span>
                레이어 <strong className="font-mono text-cyan-600 dark:text-cyan-400">{HSP_LAYER_NAME}</strong>
              </span>
            </div>
            <div className="font-mono text-xs font-bold text-cyan-700 dark:text-cyan-300 break-all">
              {previewText}
            </div>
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
              disabled={!canSubmit}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                canSubmit
                  ? 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {hasPreselectedLinear ? '확인 → 지시선 시작점 지정' : '확인 → 대상 배관 선택'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
