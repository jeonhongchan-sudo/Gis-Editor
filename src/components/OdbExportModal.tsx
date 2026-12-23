/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Archive, PenTool, X } from 'lucide-react';
import { CADLayer, DxfDrawingMeta } from '../types/cad';
import { SelectedEntityBundle } from '../utils/lispOperations';
import { downloadBlob, downloadTextFile, exportToShapefileZip } from '../utils/shpExporter';
import { exportToDxf } from '../utils/dxfExporter';

interface OdbExportModalProps {
  bundle: SelectedEntityBundle;
  layers: CADLayer[];
  dxfMeta?: DxfDrawingMeta;
  onExported: (message: string) => void;
  onClose: () => void;
}

export const OdbExportModal: React.FC<OdbExportModalProps> = ({
  bundle,
  layers,
  dxfMeta,
  onExported,
  onClose
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [fileName, setFileName] = useState(`선택내보내기_${todayStr}`);
  const [busyFormat, setBusyFormat] = useState<'shp' | 'dxf' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const scopedLayers = layers.filter(l => bundle.layerIds.has(l.id));
  const exportLayers = scopedLayers.length > 0 ? scopedLayers : layers;

  const handleExportShp = async () => {
    if (busyFormat) return;
    setBusyFormat('shp');
    setErrorMsg(null);
    try {
      const blob = await exportToShapefileZip({
        points: bundle.points,
        lines: bundle.lines,
        polylines: bundle.polylines,
        polygons: bundle.polygons,
        texts: bundle.texts,
        layers: exportLayers,
        encoding: 'euc-kr'
      });
      const cleanName = (fileName.trim() || `선택내보내기_${todayStr}`).replace(/\.(zip|shp)$/i, '');
      const fullName = `${cleanName}.zip`;
      await downloadBlob(blob, fullName);
      onExported(`ODB → SHP ZIP 저장 완료 (${fullName}, ${bundle.totalCount}개 객체)`);
      onClose();
    } catch (err: any) {
      setErrorMsg('SHP ZIP 생성 실패: ' + (err?.message || String(err)));
    } finally {
      setBusyFormat(null);
    }
  };

  const handleExportDxf = async () => {
    if (busyFormat) return;
    setBusyFormat('dxf');
    setErrorMsg(null);
    try {
      const dxfContent = exportToDxf({
        points: bundle.points,
        lines: bundle.lines,
        polylines: bundle.polylines,
        polygons: bundle.polygons,
        texts: bundle.texts,
        layers: exportLayers,
        dxfMeta
      });
      const cleanName = (fileName.trim() || `선택내보내기_${todayStr}`).replace(/\.dxf$/i, '');
      const fullName = `${cleanName}.dxf`;
      await downloadTextFile(dxfContent, fullName, 'euc-kr', 'application/dxf');
      onExported(`ODB → DXF 저장 완료 (${fullName}, ${bundle.totalCount}개 객체)`);
      onClose();
    } catch (err: any) {
      setErrorMsg('DXF 생성 실패: ' + (err?.message || String(err)));
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              ODB · 선택 객체 내보내기
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              선택한 {bundle.totalCount}개 객체만 SHP(.zip) 또는 DXF로 저장합니다.
            </p>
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

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
            <div className="rounded-lg bg-slate-100 dark:bg-slate-800/80 py-1.5">
              <div className="text-slate-500 dark:text-slate-400 text-[10px]">측점</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white">{bundle.points.length}</div>
            </div>
            <div className="rounded-lg bg-slate-100 dark:bg-slate-800/80 py-1.5">
              <div className="text-slate-500 dark:text-slate-400 text-[10px]">직선</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white">{bundle.lines.length}</div>
            </div>
            <div className="rounded-lg bg-slate-100 dark:bg-slate-800/80 py-1.5">
              <div className="text-slate-500 dark:text-slate-400 text-[10px]">연속선</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white">{bundle.polylines.length}</div>
            </div>
            <div className="rounded-lg bg-slate-100 dark:bg-slate-800/80 py-1.5">
              <div className="text-slate-500 dark:text-slate-400 text-[10px]">폴리곤</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white">{bundle.polygons.length}</div>
            </div>
            <div className="rounded-lg bg-slate-100 dark:bg-slate-800/80 py-1.5">
              <div className="text-slate-500 dark:text-slate-400 text-[10px]">문자</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white">{bundle.texts.length}</div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              파일 이름
            </label>
            <input
              type="text"
              value={fileName}
              onChange={e => setFileName(e.target.value)}
              placeholder="선택내보내기"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white outline-none focus:border-sky-500"
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyFormat !== null}
              onClick={handleExportShp}
              className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition active:scale-[0.98]"
            >
              <Archive className="w-5 h-5" />
              <span>{busyFormat === 'shp' ? '압축 생성 중...' : 'SHP (.zip)'}</span>
            </button>
            <button
              type="button"
              disabled={busyFormat !== null}
              onClick={handleExportDxf}
              className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-bold text-xs shadow-lg shadow-sky-600/20 transition active:scale-[0.98]"
            >
              <PenTool className="w-5 h-5" />
              <span>{busyFormat === 'dxf' ? '생성 중...' : 'DXF (.dxf)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
