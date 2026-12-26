/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Download, 
  Archive, 
  FileSpreadsheet, 
  Check, 
  Globe2,
  Info,
  FileText,
  PenTool
} from 'lucide-react';
import { CADLayer, CADLine, CADPoint, CADPolygon, CADPolyline, CADText, DxfDrawingMeta } from '../types/cad';
import { downloadBlob, downloadTextFile, exportToShapefileZip } from '../utils/shpExporter';
import { exportToGeoJson } from '../utils/geoJsonExporter';
import { exportToDxf } from '../utils/dxfExporter';
import {
  COORDINATE_SYSTEMS,
  isGeographicCrs,
  reprojectCadDataset,
  shouldReprojectCrs,
  transformCoords
} from '../utils/projections';

interface ExportModalProps {
  layers: CADLayer[];
  points: CADPoint[];
  lines: CADLine[];
  polylines: CADPolyline[];
  polygons: CADPolygon[];
  texts: CADText[];
  dxfMeta?: DxfDrawingMeta;
  defaultSourceCrs?: string;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  layers,
  points,
  lines,
  polylines,
  polygons,
  texts,
  dxfMeta,
  defaultSourceCrs,
  onClose
}) => {
  const [isExportingShp, setIsExportingShp] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);

  // Encoding states
  const shpEncoding = 'euc-kr' as const;
  const [csvEncoding, setCsvEncoding] = useState<'utf-8' | 'euc-kr' | 'utf-8-bom'>('euc-kr');

  // Custom User Filename States
  const todayStr = new Date().toISOString().slice(0, 10);
  const [baseProjectName, setBaseProjectName] = useState<string>(() => `현장성과_${todayStr}`);
  
  // Specific filenames derived from base or editable
  const [dxfFileName, setDxfFileName] = useState<string>(() => `현장성과_${todayStr}`);
  const [shpFileName, setShpFileName] = useState<string>(() => `현장성과_${todayStr}`);
  const [csvFileName, setCsvFileName] = useState<string>(() => `현장성과_${todayStr}`);
  const [geoJsonFileName, setGeoJsonFileName] = useState<string>(() => `현장성과_${todayStr}`);

  const totalLinesCount = lines.length + polylines.length + polygons.length;
  const isProcessingRef = useRef(false);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const showSuccess = (msg: string) => {
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    setExportSuccessMsg(msg);
    successTimerRef.current = setTimeout(() => setExportSuccessMsg(null), 3000);
  };

  // Coordinate System (Reprojection on Export)
  const [sourceCrs, setSourceCrs] = useState<string>(() => {
    const candidate = defaultSourceCrs || 'EPSG:5186';
    return COORDINATE_SYSTEMS[candidate] ? candidate : 'EPSG:5186';
  });
  const [targetCrs, setTargetCrs] = useState<string>(() => {
    const candidate = defaultSourceCrs || 'EPSG:5186';
    return COORDINATE_SYSTEMS[candidate] ? candidate : 'EPSG:5186';
  });

  const isReprojecting = shouldReprojectCrs(sourceCrs, targetCrs);
  const targetIsGeo = isGeographicCrs(targetCrs);
  const sampleCoord = (() => {
    if (points.length > 0 && Number.isFinite(points[0].x) && Number.isFinite(points[0].y)) {
      return { x: points[0].x, y: points[0].y };
    }
    if (lines.length > 0 && Number.isFinite(lines[0].start?.x) && Number.isFinite(lines[0].start?.y)) {
      return { x: lines[0].start.x, y: lines[0].start.y };
    }
    if (polylines.length > 0 && polylines[0].points?.length > 0) {
      return { x: polylines[0].points[0].x, y: polylines[0].points[0].y };
    }
    if (polygons.length > 0 && polygons[0].points?.length > 0) {
      return { x: polygons[0].points[0].x, y: polygons[0].points[0].y };
    }
    return null;
  })();
  const previewTransformed = sampleCoord
    ? transformCoords(sampleCoord.x, sampleCoord.y, sourceCrs, targetCrs)
    : null;
  const formatPreviewNum = (val: number, geo: boolean) =>
    geo ? val.toFixed(6) : val.toFixed(2);

  // GeoJSON Export state
  const [geoJsonMode, setGeoJsonMode] = useState<'backup' | 'wgs84'>('backup');

  // 0. Export GeoJSON (Backup or Single Map WGS84)
  const handleExportGeoJson = async () => {
    if (isProcessingRef.current) return;
    try {
      isProcessingRef.current = true;

      const isWgs84 = geoJsonMode === 'wgs84';
      const effectiveTargetCrs = isWgs84
        ? 'EPSG:4326'
        : shouldReprojectCrs(sourceCrs, targetCrs)
          ? targetCrs
          : targetCrs !== 'LOCAL'
            ? targetCrs
            : undefined;
      const geojson = exportToGeoJson({
        points,
        lines,
        polylines,
        polygons,
        texts,
        layers,
        dxfMeta,
        targetCrs: effectiveTargetCrs,
        sourceCrs: sourceCrs !== 'LOCAL' ? sourceCrs : undefined,
        applyLinearZ: false
      });

      const jsonStr = JSON.stringify(geojson, null, 2);
      const cleanName = (geoJsonFileName.trim() || `field_data_${todayStr}`).replace(/\.geojson$/i, '');
      const suffix = isWgs84 ? '_wgs84' : isReprojecting ? `_${targetCrs.replace(':', '')}` : '_backup';
      const filename = `${cleanName}${suffix}.geojson`;

      await downloadTextFile(jsonStr, filename, 'utf-8', 'application/geo+json');
      const crsNote = isWgs84
        ? 'WGS84 지도용'
        : isReprojecting
          ? `백업 (${targetCrs})`
          : '기기 통합 백업';
      showSuccess(`${crsNote} 파일(${filename})이 저장되었습니다.`);
    } catch (err: any) {
      alert('GeoJSON 생성 중 오류가 발생했습니다: ' + err.message);
    } finally {
      isProcessingRef.current = false;
    }
  };

  // 0.5. Export CAD DXF (.dxf - AutoCAD R12 EUC-KR)
  const handleExportDXF = async () => {
    if (isProcessingRef.current) return;
    try {
      isProcessingRef.current = true;
      const reprojected = reprojectCadDataset(
        { points, lines, polylines, polygons, texts },
        sourceCrs,
        targetCrs
      );
      const dxfContent = exportToDxf({
        points: reprojected.points,
        lines: reprojected.lines,
        polylines: reprojected.polylines,
        polygons: reprojected.polygons,
        texts: reprojected.texts,
        layers,
        dxfMeta
      });
      const cleanName = (dxfFileName.trim() || `cad_drawing_${todayStr}`).replace(/\.dxf$/i, '');
      const filename = `${cleanName}.dxf`;
      await downloadTextFile(dxfContent, filename, 'euc-kr', 'application/dxf');
      showSuccess(
        reprojected.reprojected
          ? `CAD 도면(${filename}, ${sourceCrs} → ${targetCrs})이 저장되었습니다.`
          : `CAD 도면 파일(${filename})이 저장되었습니다.`
      );
    } catch (err: any) {
      alert('DXF 생성 중 오류가 발생했습니다: ' + err.message);
    } finally {
      isProcessingRef.current = false;
    }
  };

  // 1. Export Shapefile ZIP
  const handleExportSHP = async () => {
    if (isProcessingRef.current || isExportingShp) return;
    try {
      isProcessingRef.current = true;
      setIsExportingShp(true);
      const blob = await exportToShapefileZip({
        points,
        lines,
        polylines,
        polygons,
        texts,
        layers,
        encoding: shpEncoding,
        sourceCrs,
        targetCrs
      });
      const cleanName = (shpFileName.trim() || `gis_shapefiles_${todayStr}`).replace(/\.zip$/i, '');
      const filename = `${cleanName}.zip`;
      await downloadBlob(blob, filename);
      showSuccess(
        isReprojecting
          ? `SHP 압축 파일(${filename}, ${sourceCrs} → ${targetCrs}, .prj 포함)이 생성되었습니다.`
          : targetCrs !== 'LOCAL'
            ? `SHP 압축 파일(${filename}, ${targetCrs} .prj 포함)이 생성되었습니다.`
            : `SHP 압축 파일(${filename})이 정상 생성되었습니다.`
      );
    } catch (err: any) {
      alert('Shapefile 생성 중 오류가 발생했습니다: ' + err.message);
    } finally {
      setIsExportingShp(false);
      isProcessingRef.current = false;
    }
  };

  // 2. Export Points CSV
  const handleExportCSV = async () => {
    if (isProcessingRef.current) return;
    try {
      isProcessingRef.current = true;
      
      const HIDDEN_DXF_CSV_KEYS = new Set([
        'dxf_type', 'origin', 'handle', 'blockname', 'textstyle',
        'rotation', 'txt_halign', 'txt_valign', 'txt_xscale',
        'txt_oblique', 'txt_gen', 'txt_dx', 'txt_dy',
        'mtext_w', 'mtext_att', 'mtext_dir',
        'blk_sx', 'blk_sy',
        'line_type', 'lt_scale', 'lineweight', 'dxf_aci',
        'pl_width', 'pl_bulges', 'elevation', 'is_closed',
        'cir_cx', 'cir_cy', 'cir_r', 'arc_sang', 'arc_eang'
      ]);

      // Collect all dynamic attribute keys from points
      const customPtKeysSet = new Set<string>();
      points.forEach(p => {
        if (p.attributes) {
          Object.keys(p.attributes).forEach(k => {
            const trimmed = k.trim();
            if (trimmed && !HIDDEN_DXF_CSV_KEYS.has(trimmed.toLowerCase())) {
              customPtKeysSet.add(trimmed);
            }
          });
        }
      });
      const customPtKeys = Array.from(customPtKeysSet);
      
      const reprojected = reprojectCadDataset(
        { points, lines: [], polylines: [], polygons: [], texts: [] },
        sourceCrs,
        targetCrs
      );
      const decimals = targetIsGeo ? 7 : 3;

      // Build CSV Header
      const headers = [
        '번호',
        '측점명',
        targetIsGeo ? '경도(Lon)' : 'X(Easting)',
        targetIsGeo ? '위도(Lat)' : 'Y(Northing)',
        '고도(Z)',
        '레이어',
        ...customPtKeys
      ];
      const csvLines = [headers.join(',')];
      
      reprojected.points.forEach((p, idx) => {
        const getLayerName = (id: string): string => {
          const l = layers.find(lay => lay.id === id);
          if (l) return l.name;
          if (id.startsWith('layer-')) return id.replace(/^layer-/, '');
          return id || '0';
        };

        const row: (string | number)[] = [
          idx + 1,
          `"${p.name || ''}"`,
          p.x.toFixed(decimals),
          p.y.toFixed(decimals),
          p.z !== undefined && Number.isFinite(p.z) ? p.z.toFixed(3) : '',
          `"${getLayerName(p.layerId)}"`
        ];
        
        // Add dynamic attributes
        customPtKeys.forEach(k => {
          const val = p.attributes?.[k];
          row.push(val !== undefined ? `"${val}"` : '""');
        });
        
        csvLines.push(row.join(','));
      });
      
      const cleanName = (csvFileName.trim() || `survey_points_${todayStr}`).replace(/\.csv$/i, '');
      const filename = `${cleanName}.csv`;
      await downloadTextFile(csvLines.join('\n'), filename, csvEncoding, 'text/csv');
      showSuccess(
        reprojected.reprojected
          ? `${filename} 측점 CSV(${sourceCrs} → ${targetCrs})가 저장되었습니다.`
          : `${filename} 측점 CSV가 저장되었습니다.`
      );
    } finally {
      isProcessingRef.current = false;
    }
  };



  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Download className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>통합 데이터 내보내기</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              CAD 도면 <strong>DXF</strong>, 기기 간 <strong>GeoJSON 백업</strong> 또는 GIS 표준 데이터를 생성합니다.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Master Project / Base Filename Input & Summary */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950/80 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 flex-1">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 shrink-0 font-semibold">
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>기준 파일명:</span>
            </div>
            <div className="flex items-center flex-1 max-w-xs sm:max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 focus-within:ring-1 focus-within:ring-emerald-500">
              <input
                type="text"
                value={baseProjectName}
                onChange={(e) => {
                  const val = e.target.value;
                  setBaseProjectName(val);
                  const sanitized = val.trim() || `현장성과_${todayStr}`;
                  setDxfFileName(sanitized);
                  setShpFileName(sanitized);
                  setCsvFileName(sanitized);
                  setGeoJsonFileName(sanitized);
                }}
                placeholder="파일명 입력..."
                className="bg-transparent text-slate-900 dark:text-white font-bold outline-none w-full text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-[11px] shrink-0">
            <span>측점: <strong className="text-sky-600 dark:text-sky-400">{points.length}</strong></span>
            <span>선: <strong className="text-amber-600 dark:text-amber-400">{totalLinesCount}</strong></span>
          </div>
        </div>

        {/* Unified Export Coordinate System Bar */}
        <div className="px-3.5 py-2.5 bg-indigo-50/70 dark:bg-indigo-950/40 border-b border-indigo-200/80 dark:border-indigo-800/60 space-y-1.5 text-[11px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Globe2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                현재 도면 좌표계 (원본)
              </span>
              <select
                value={sourceCrs}
                onChange={e => setSourceCrs(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-indigo-200 rounded-xl px-2.5 py-1.5 outline-none font-semibold"
              >
                {Object.values(COORDINATE_SYSTEMS).map(cs => (
                  <option key={cs.code} value={cs.code}>
                    {cs.code} · {cs.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-bold text-indigo-700 dark:text-indigo-300">
                내보낼 좌표계 (납품용 대상)
              </span>
              <select
                value={targetCrs}
                onChange={e => setTargetCrs(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-600/80 text-indigo-700 dark:text-indigo-300 rounded-xl px-2.5 py-1.5 outline-none font-bold"
              >
                {Object.values(COORDINATE_SYSTEMS).map(cs => (
                  <option key={cs.code} value={cs.code}>
                    {cs.code} · {cs.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {sampleCoord && previewTransformed && (
            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-600 dark:text-slate-300 pt-0.5">
              <span>
                샘플 ({sourceCrs}): {formatPreviewNum(sampleCoord.x, isGeographicCrs(sourceCrs))}, {formatPreviewNum(sampleCoord.y, isGeographicCrs(sourceCrs))}
                {' → '}
                <strong className="text-indigo-700 dark:text-indigo-300">
                  ({targetCrs}): {formatPreviewNum(previewTransformed.x, targetIsGeo)}, {formatPreviewNum(previewTransformed.y, targetIsGeo)}
                </strong>
              </span>
              <span className="font-sans font-semibold text-indigo-600 dark:text-indigo-400">
                {isReprojecting ? '자동 좌표변환 적용' : '원본 좌표 유지'}
              </span>
            </div>
          )}
        </div>

        {/* Success Alert */}
        {exportSuccessMsg && (
          <div className="mx-4 mt-3 p-3 bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-700 rounded-xl flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs animate-in fade-in">
            <Check className="w-4 h-4 shrink-0" />
            <span>{exportSuccessMsg}</span>
          </div>
        )}

        {/* Export Options Grid */}
        <div className="p-4 space-y-3.5 overflow-y-auto max-h-[60vh] custom-scrollbar">
          
          {/* Option 0: GeoJSON Project Backup & WGS84 Export */}
          <div className="p-4 bg-sky-50/30 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-500/40 rounded-2xl flex flex-col gap-3 transition shadow-sm ring-1 ring-sky-500/10">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Globe2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">GeoJSON 내보내기</h3>
                <div className="flex bg-sky-100 dark:bg-sky-900/60 p-0.5 rounded-lg ml-auto">
                  <button 
                    onClick={() => setGeoJsonMode('backup')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${geoJsonMode === 'backup' ? 'bg-white dark:bg-sky-500 text-sky-600 dark:text-white shadow-sm' : 'text-sky-400 dark:text-sky-300'}`}
                  >기기백업(TM)</button>
                  <button 
                    onClick={() => setGeoJsonMode('wgs84')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${geoJsonMode === 'wgs84' ? 'bg-white dark:bg-sky-500 text-sky-600 dark:text-white shadow-sm' : 'text-sky-400 dark:text-sky-300'}`}
                  >지도용(WGS84)</button>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {geoJsonMode === 'backup' 
                  ? '모든 레이어와 속성을 유지하여 다른 기기(폰, PC)에서 그대로 불러올 수 있습니다.' 
                  : '선택하신 좌표계를 위경도(WGS84)로 변환하여 외부 지도 앱용 단일 GeoJSON 파일을 생성합니다.'}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">파일명:</span>
                <input
                  type="text"
                  value={geoJsonFileName}
                  onChange={e => setGeoJsonFileName(e.target.value)}
                  placeholder="파일명 입력"
                  className="bg-transparent text-sky-700 dark:text-sky-400 font-semibold outline-none flex-1 min-w-0"
                />
                <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                  {geoJsonMode === 'wgs84' ? '_wgs84.geojson' : '_backup.geojson'}
                </span>
              </div>

              {geoJsonMode === 'wgs84' && (
                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-sky-100 dark:border-sky-800 flex items-center gap-1.5 text-[11px] text-sky-700 dark:text-sky-300">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>상단 원본 좌표계(<strong>{sourceCrs}</strong>) 기준에서 <strong>EPSG:4326(WGS84)</strong>로 자동 변환됩니다.</span>
                </div>
              )}
            </div>

            <button
              onClick={handleExportGeoJson}
              disabled={points.length === 0 && totalLinesCount === 0 && polygons.length === 0 && texts.length === 0}
              className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-md shadow-sky-600/30 flex items-center justify-center gap-1.5 transition active:scale-98"
            >
              <Download className="w-4 h-4" />
              {geoJsonMode === 'wgs84' ? '지도용 WGS84 GeoJSON 다운로드' : '백업용 GeoJSON 다운로드'}
            </button>
          </div>

          {/* Option 0.5: AutoCAD DXF Export */}
          <div className="p-4 bg-amber-50/40 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/40 hover:border-amber-500 rounded-2xl flex flex-col gap-3 transition shadow-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <PenTool className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">AutoCAD 도면 (.DXF)</h3>
                <span className="text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-full font-bold">
                  원본 스타일 · 레이어 · 색상 유지
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                불러온 DXF의 글꼴 스타일, 선종류, 블록, 색상, 문자 크기·회전 각도를 유지하며 신규 측점도 레이어 기준을 따라 R12 DXF로 저장합니다.
              </p>
            </div>

            <div className="flex items-center gap-1.5 p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">DXF 파일명:</span>
              <input
                type="text"
                value={dxfFileName}
                onChange={e => setDxfFileName(e.target.value)}
                placeholder="DXF 파일명 입력"
                className="bg-transparent text-amber-700 dark:text-amber-400 font-semibold outline-none flex-1 min-w-0"
              />
              <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">.dxf</span>
            </div>

            <button
              onClick={handleExportDXF}
              disabled={points.length === 0 && totalLinesCount === 0 && polygons.length === 0 && texts.length === 0}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-md shadow-amber-600/30 flex items-center justify-center gap-1.5 transition active:scale-98"
            >
              <Download className="w-4 h-4" />
              CAD 도면 (.DXF) 다운로드
            </button>
          </div>

          {/* Option 1: ESRI Shapefile ZIP (SHP) */}
          <div className="p-4 bg-slate-50/50 dark:bg-slate-950/80 border border-slate-200 dark:border-emerald-500/40 hover:border-emerald-500 rounded-2xl flex flex-col gap-3 transition shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Archive className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">ESRI Shapefile 압축 번들 (.ZIP)</h3>
                  <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full font-bold uppercase">
                    GIS 표준 (PC 캐드용)
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  QGIS, ArcGIS 및 <strong>AutoCAD Map 3D</strong> 전용 형식입니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">압축 파일명:</span>
              <input
                type="text"
                value={shpFileName}
                onChange={e => setShpFileName(e.target.value)}
                placeholder="SHP 파일명 입력"
                className="bg-transparent text-emerald-700 dark:text-emerald-400 font-semibold outline-none flex-1 min-w-0"
              />
              <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">.zip</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">
                  {targetCrs !== 'LOCAL' && COORDINATE_SYSTEMS[targetCrs]?.wktPrj
                    ? <>좌표계 정의 파일(<strong>.prj · {targetCrs}</strong>)이 ZIP에 함께 포함됩니다.</>
                    : <>로컬 좌표계는 좌표계 정보(.prj)가 포함되지 않습니다.</>}
                </span>
              </div>
            </div>

            <button
              onClick={handleExportSHP}
              disabled={isExportingShp || (points.length === 0 && totalLinesCount === 0 && polygons.length === 0)}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-md shadow-emerald-600/30 flex items-center justify-center gap-1.5 transition active:scale-98"
            >
              <Download className="w-4 h-4" />
              {isExportingShp ? 'Shapefile 생성 중...' : 'SHP 압축 번들 (.ZIP) 다운로드'}
            </button>
          </div>

          {/* Option 2: CSV Coordinates */}
          <div className="p-4 bg-slate-50/50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 rounded-2xl flex flex-col gap-3 transition shadow-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">측점 좌표 목록 CSV</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                엑셀이나 측량 전용기용 표준 CSV 형식입니다.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 flex items-center gap-1.5 p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">CSV 파일명:</span>
                <input
                  type="text"
                  value={csvFileName}
                  onChange={e => setCsvFileName(e.target.value)}
                  placeholder="CSV 파일명 입력"
                  className="bg-transparent text-sky-700 dark:text-sky-400 font-semibold outline-none flex-1 min-w-0"
                />
                <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">.csv</span>
              </div>
              
              <div className="flex items-center justify-between sm:justify-start gap-1.5 text-[11px] text-slate-500 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800">
                <span className="shrink-0">인코딩:</span>
                <select
                  value={csvEncoding}
                  onChange={e => setCsvEncoding(e.target.value as any)}
                  className="bg-transparent text-sky-700 dark:text-sky-400 outline-none font-medium"
                >
                  <option value="euc-kr">EUC-KR (CP949)</option>
                  <option value="utf-8">UTF-8</option>
                  <option value="utf-8-bom">UTF-8 with BOM (엑셀용)</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleExportCSV}
              disabled={points.length === 0}
              className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-md shadow-sky-600/30 flex items-center justify-center gap-1.5 transition active:scale-98"
            >
              <Download className="w-4 h-4" />
              CSV 다운로드
            </button>
          </div>


        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};
