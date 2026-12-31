/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Point2D, ToolMode, ViewMode } from '../types/cad';

export type LispCommandKind = 'en' | 'ef' | 'an' | 'odb' | 'llp';

export type CadCommandAction =
  | { type: 'tool'; tool: ToolMode; label: string; numericArg?: number }
  | { type: 'erase'; label: string }
  | { type: 'lisp'; cmd: LispCommandKind; label: string }
  | { type: 'ej'; label: string }
  | { type: 'ejj'; label: string }
  | { type: 'hsp'; label: string }
  | { type: 'zoomExtents'; label: string }
  | { type: 'undo'; label: string }
  | { type: 'redo'; label: string }
  | { type: 'cancel'; label: string }
  | { type: 'toggleLayer'; label: string }
  | { type: 'toggleFont'; label: string }
  | { type: 'toggleSnap'; label: string }
  | { type: 'openAttributes'; label: string }
  | { type: 'openTable'; label: string }
  | { type: 'openImport'; label: string }
  | { type: 'openExport'; label: string }
  | { type: 'toggleHelp'; label: string }
  | { type: 'clearHistory'; label: string }
  | { type: 'setViewMode'; mode: ViewMode; label: string }
  | { type: 'param'; value: number; label: string }
  | { type: 'coord'; point: Point2D; relative: boolean; label: string };

export interface CadCommandDef {
  id: string;
  primary: string;
  aliases: string[];
  label: string;
  desc: string;
  category: 'draw' | 'edit' | 'view' | 'util';
  acceptsNumber?: boolean;
  action: CadCommandAction;
}

export const CAD_COMMANDS: CadCommandDef[] = [
  // Draw
  {
    id: 'line',
    primary: 'LINE',
    aliases: ['L', 'LINE', '선', '직선'],
    label: 'LINE (직선)',
    desc: '두 점을 연결하는 직선 그리기',
    category: 'draw',
    action: { type: 'tool', tool: 'line', label: 'LINE (직선)' }
  },
  {
    id: 'polyline',
    primary: 'PLINE',
    aliases: ['PL', 'PLINE', 'POLYLINE', '연속선', '폴리선'],
    label: 'PLINE (연속선)',
    desc: '연속 폴리선 그리기',
    category: 'draw',
    action: { type: 'tool', tool: 'polyline', label: 'PLINE (연속선)' }
  },
  {
    id: 'rectangle',
    primary: 'RECTANG',
    aliases: ['REC', 'RECT', 'RECTANG', 'RECTANGLE', '사각형'],
    label: 'RECTANG (사각형)',
    desc: '사각형 그리기',
    category: 'draw',
    action: { type: 'tool', tool: 'rectangle', label: 'RECTANG (사각형)' }
  },
  {
    id: 'circle',
    primary: 'CIRCLE',
    aliases: ['C', 'CIR', 'CIRCLE', '원'],
    label: 'CIRCLE (원)',
    desc: '원 그리기',
    category: 'draw',
    action: { type: 'tool', tool: 'circle', label: 'CIRCLE (원)' }
  },
  {
    id: 'ellipse',
    primary: 'ELLIPSE',
    aliases: ['EL', 'ELLIPSE', '타원'],
    label: 'ELLIPSE (타원)',
    desc: '타원 그리기',
    category: 'draw',
    action: { type: 'tool', tool: 'ellipse', label: 'ELLIPSE (타원)' }
  },
  {
    id: 'polygon',
    primary: 'POLYGON',
    aliases: ['POL', 'POLYGON', '다각형', '폴리곤'],
    label: 'POLYGON (다각형)',
    desc: '닫힌 다각형 영역 그리기',
    category: 'draw',
    action: { type: 'tool', tool: 'polygon', label: 'POLYGON (다각형)' }
  },
  {
    id: 'text',
    primary: 'TEXT',
    aliases: ['T', 'MT', 'MTEXT', 'TEXT', 'DT', 'DTEXT', '문자'],
    label: 'TEXT (문자)',
    desc: '위치 지정 후 문자 입력',
    category: 'draw',
    action: { type: 'tool', tool: 'text', label: 'TEXT (문자)' }
  },
  {
    id: 'leader',
    primary: 'LEADER',
    aliases: ['LE', 'LEADER', 'QLEADER', '인출선'],
    label: 'LEADER (인출선)',
    desc: '지시선/인출선 문자 작성',
    category: 'draw',
    action: { type: 'tool', tool: 'leader', label: 'LEADER (인출선)' }
  },
  {
    id: 'point',
    primary: 'POINT',
    aliases: ['PO', 'POINT', '점', '측점'],
    label: 'POINT (측점)',
    desc: '측점(텍스트 좌표) 추가',
    category: 'draw',
    action: { type: 'tool', tool: 'point', label: 'POINT (측점)' }
  },

  // Edit
  {
    id: 'move',
    primary: 'MOVE',
    aliases: ['M', 'MOVE', '이동'],
    label: 'MOVE (이동)',
    desc: '선택한 객체 이동',
    category: 'edit',
    action: { type: 'tool', tool: 'move', label: 'MOVE (이동)' }
  },
  {
    id: 'rotate',
    primary: 'ROTATE',
    aliases: ['RO', 'ROT', 'ROTATE', '회전'],
    label: 'ROTATE (회전)',
    desc: '기준점 또는 각도 지정 회전 (예: RO 90)',
    category: 'edit',
    acceptsNumber: true,
    action: { type: 'tool', tool: 'rotate', label: 'ROTATE (회전)' }
  },
  {
    id: 'offset',
    primary: 'OFFSET',
    aliases: ['O', 'OFFSET', '간격띄우기', '오프셋'],
    label: 'OFFSET (간격띄우기)',
    desc: '간격띄우기 (예: O 2.5)',
    category: 'edit',
    acceptsNumber: true,
    action: { type: 'tool', tool: 'offset', label: 'OFFSET (간격띄우기)' }
  },
  {
    id: 'trim',
    primary: 'TRIM',
    aliases: ['TR', 'TRIM', '자르기', '트림'],
    label: 'TRIM (자르기)',
    desc: '교차선 기준 자르기',
    category: 'edit',
    action: { type: 'tool', tool: 'trim', label: 'TRIM (자르기)' }
  },
  {
    id: 'extend',
    primary: 'EXTEND',
    aliases: ['EX', 'EXTEND', '연장'],
    label: 'EXTEND (연장)',
    desc: '경계 또는 거리 연장 (예: EX 5)',
    category: 'edit',
    acceptsNumber: true,
    action: { type: 'tool', tool: 'extend', label: 'EXTEND (연장)' }
  },
  {
    id: 'break',
    primary: 'BREAK',
    aliases: ['BR', 'BREAK', '끊기'],
    label: 'BREAK (끊기)',
    desc: '선/폴리선 끊기',
    category: 'edit',
    action: { type: 'tool', tool: 'break', label: 'BREAK (끊기)' }
  },
  {
    id: 'join',
    primary: 'JOIN',
    aliases: ['J', 'JOIN', '결합'],
    label: 'JOIN (결합)',
    desc: '연결된 선/폴리선 결합',
    category: 'edit',
    action: { type: 'tool', tool: 'join', label: 'JOIN (결합)' }
  },
  {
    id: 'erase',
    primary: 'ERASE',
    aliases: ['E', 'ERASE', 'DEL', 'DELETE', '지우기', '삭제'],
    label: 'ERASE (지우기)',
    desc: '선택 객체 삭제 또는 지우기 도구',
    category: 'edit',
    action: { type: 'erase', label: 'ERASE (지우기)' }
  },

  // View / Navigation / Inquiry
  {
    id: 'zoomExtents',
    primary: 'ZE',
    aliases: ['Z', 'ZE', 'ZA', 'ZOOM', '전체맞춤', '전체화면'],
    label: 'ZOOM Extents (전체 맞춤)',
    desc: '도면 전체 보기 (ZE / Z)',
    category: 'view',
    action: { type: 'zoomExtents', label: 'ZOOM Extents (전체 맞춤)' }
  },
  {
    id: 'pan',
    primary: 'PAN',
    aliases: ['P', 'PAN', '화면이동'],
    label: 'PAN (화면이동)',
    desc: '도면 화면 이동',
    category: 'view',
    action: { type: 'tool', tool: 'pan', label: 'PAN (화면이동)' }
  },
  {
    id: 'select',
    primary: 'SELECT',
    aliases: ['S', 'SEL', 'SELECT', '선택'],
    label: 'SELECT (선택)',
    desc: '객체 선택 / 박스 선택',
    category: 'view',
    action: { type: 'tool', tool: 'select', label: 'SELECT (선택)' }
  },
  {
    id: 'dist',
    primary: 'DIST',
    aliases: ['DI', 'DIST', 'DISTANCE', 'MEA', 'MEASURE', '거리', '측정'],
    label: 'DIST (거리/면적 측정)',
    desc: '거리 및 면적 측정',
    category: 'view',
    action: { type: 'tool', tool: 'measure', label: 'DIST (거리/면적 측정)' }
  },

  // Utility / Panels / Modes
  {
    id: 'undo',
    primary: 'UNDO',
    aliases: ['U', 'UNDO', '취소'],
    label: 'UNDO (실행 취소)',
    desc: '이전 작업 되돌리기',
    category: 'util',
    action: { type: 'undo', label: 'UNDO (실행 취소)' }
  },
  {
    id: 'redo',
    primary: 'REDO',
    aliases: ['REDO', '다시실행'],
    label: 'REDO (다시 실행)',
    desc: '취소한 작업 다시 실행',
    category: 'util',
    action: { type: 'redo', label: 'REDO (다시 실행)' }
  },
  {
    id: 'layer',
    primary: 'LAYER',
    aliases: ['LA', 'LAYER', '레이어'],
    label: 'LAYER (레이어)',
    desc: '레이어 패널 열기/닫기',
    category: 'util',
    action: { type: 'toggleLayer', label: 'LAYER (레이어)' }
  },
  {
    id: 'osnap',
    primary: 'OSNAP',
    aliases: ['OS', 'OSNAP', 'SNAP', 'SN', 'F3', '스냅'],
    label: 'OSNAP (스냅)',
    desc: '자석 스냅 켜기/끄기',
    category: 'util',
    action: { type: 'toggleSnap', label: 'OSNAP (스냅)' }
  },
  {
    id: 'style',
    primary: 'STYLE',
    aliases: ['ST', 'STYLE', 'FONT', '폰트'],
    label: 'STYLE (폰트)',
    desc: '폰트 설정 패널 열기/닫기',
    category: 'util',
    action: { type: 'toggleFont', label: 'STYLE (폰트)' }
  },
  {
    id: 'properties',
    primary: 'PROPERTIES',
    aliases: ['LI', 'LIST', 'PR', 'PROPS', 'PROPERTIES', '속성'],
    label: 'PROPERTIES (속성)',
    desc: '선택 객체 속성 편집',
    category: 'util',
    action: { type: 'openAttributes', label: 'PROPERTIES (속성)' }
  },
  {
    id: 'table',
    primary: 'TABLE',
    aliases: ['TB', 'TABLE', 'DATA', '테이블'],
    label: 'TABLE (측점 표)',
    desc: '측점 데이터 표 열기',
    category: 'util',
    action: { type: 'openTable', label: 'TABLE (측점 표)' }
  },
  {
    id: 'import',
    primary: 'IMPORT',
    aliases: ['OPEN', 'IMP', 'IMPORT', '불러오기'],
    label: 'IMPORT (불러오기)',
    desc: 'DXF/SHP/GeoJSON/CSV 열기',
    category: 'util',
    action: { type: 'openImport', label: 'IMPORT (불러오기)' }
  },
  {
    id: 'export',
    primary: 'EXPORT',
    aliases: ['SAVE', 'EXP', 'EXPORT', 'DXFOUT', '내보내기'],
    label: 'EXPORT (내보내기)',
    desc: 'DXF/SHP/GeoJSON/CSV 저장',
    category: 'util',
    action: { type: 'openExport', label: 'EXPORT (내보내기)' }
  },
  {
    id: 'gis',
    primary: 'GIS',
    aliases: ['GIS'],
    label: 'GIS 모드 전환',
    desc: 'GIS 보기 모드로 전환',
    category: 'view',
    action: { type: 'setViewMode', mode: 'gis', label: 'GIS 모드 전환' }
  },
  {
    id: 'cad',
    primary: 'CAD',
    aliases: ['CAD'],
    label: 'CAD 모드',
    desc: 'CAD 보기 모드 유지',
    category: 'view',
    action: { type: 'setViewMode', mode: 'cad', label: 'CAD 모드' }
  },
  {
    id: 'help',
    primary: 'HELP',
    aliases: ['H', 'HELP', '?', '도움말'],
    label: 'HELP (명령어 목록)',
    desc: '지원 명령어 및 단축어 보기',
    category: 'util',
    action: { type: 'toggleHelp', label: '명령어 도움말' }
  },
  {
    id: 'clear',
    primary: 'CLS',
    aliases: ['CLS', 'CLEAR'],
    label: 'CLS (기록 지우기)',
    desc: '명령어 기록 초기화',
    category: 'util',
    action: { type: 'clearHistory', label: '명령 기록 지우기' }
  },
  {
    id: 'cancel',
    primary: 'CANCEL',
    aliases: ['ESC', 'CANCEL', '중단'],
    label: 'CANCEL (취소)',
    desc: '진행 중인 작업 취소',
    category: 'util',
    action: { type: 'cancel', label: '작업 취소' }
  },

  // LISP commands (Korean surveying / CAD workflow)
  {
    id: 'lispEn',
    primary: 'EN',
    aliases: ['EN', 'LAYISO', '레이어분리'],
    label: 'EN (선택 레이어만 표시)',
    desc: '선택한 객체의 레이어만 화면에 표시 (다중 선택)',
    category: 'view',
    action: { type: 'lisp', cmd: 'en', label: 'EN (선택 레이어만 표시)' }
  },
  {
    id: 'lispEf',
    primary: 'EF',
    aliases: ['EF', 'LAYOFF', '레이어끄기'],
    label: 'EF (선택 레이어 숨김)',
    desc: '선택한 객체의 레이어를 화면에서 숨김 (다중 선택)',
    category: 'view',
    action: { type: 'lisp', cmd: 'ef', label: 'EF (선택 레이어 숨김)' }
  },
  {
    id: 'lispAn',
    primary: 'AN',
    aliases: ['AN', 'LAYON', '레이어전체켜기'],
    label: 'AN (모든 레이어 표시)',
    desc: '숨겨진 모든 레이어를 다시 표시',
    category: 'view',
    action: { type: 'lisp', cmd: 'an', label: 'AN (모든 레이어 표시)' }
  },
  {
    id: 'lispOdb',
    primary: 'ODB',
    aliases: ['ODB', '선택내보내기'],
    label: 'ODB (선택 객체 내보내기)',
    desc: '선택 객체만 SHP(.zip) 또는 DXF로 내보내기',
    category: 'util',
    action: { type: 'lisp', cmd: 'odb', label: 'ODB (선택 객체 내보내기)' }
  },
  {
    id: 'lispLlp',
    primary: 'LLP',
    aliases: ['LLP', '총연장', '선길이'],
    label: 'LLP (선택 선형 총연장)',
    desc: '선택한 직선·연속선·폴리곤 전체 길이 합계 표시',
    category: 'view',
    action: { type: 'lisp', cmd: 'llp', label: 'LLP (선택 선형 총연장)' }
  },
  {
    id: 'lispEj',
    primary: 'EJ',
    aliases: ['EJ', '전기관로', '관로단면'],
    label: 'EJ (전기관로 제원·단면 작도)',
    desc: '3×10 관로 배열 · 심도 평균 계산 · L 소수점 1자리 · 인출선/단면 작도',
    category: 'draw',
    action: { type: 'ej', label: 'EJ (전기관로 제원·단면 작도)' }
  },
  {
    id: 'lispEjj',
    primary: 'EJJ',
    aliases: ['EJJ', '연장변경', '연장소수점'],
    label: 'EJJ (연장 표기 일괄 변경)',
    desc: '선택 문자열 레이어의 연장(/L) 표기를 정수 또는 소수점 1자리로 일괄 변경',
    category: 'edit',
    action: { type: 'ejj', label: 'EJJ (연장 표기 일괄 변경)' }
  },
  {
    id: 'lispHsp',
    primary: 'HSP',
    aliases: ['HSP', '하수관로', '배관제원', '하수배관'],
    label: 'HSP (하수배관 제원·라벨링)',
    desc: '하수배관 제원(HSP_DATA) 입력 및 0/90/180/270° 인출선 라벨 배치',
    category: 'draw',
    action: { type: 'hsp', label: 'HSP (하수배관 제원·라벨링)' }
  }
];

const ALIAS_MAP = new Map<string, CadCommandDef>();
for (const def of CAD_COMMANDS) {
  ALIAS_MAP.set(def.primary.toUpperCase(), def);
  for (const a of def.aliases) {
    ALIAS_MAP.set(a.toUpperCase(), def);
  }
}

export interface ParseResult {
  action: CadCommandAction | null;
  error?: string;
}

const COORD_REGEX = /^(@)?\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/;
const NUMBER_REGEX = /^[+-]?\d+(?:\.\d+)?$/;

export function isExactCadAlias(rawInput: string): boolean {
  const token = rawInput.trim().toUpperCase();
  if (!token || token.includes(' ')) return false;
  return ALIAS_MAP.has(token);
}

/**
 * Parses a CAD command line string into an executable action.
 * Supports:
 * - Standard AutoCAD aliases & full commands (L, PL, REC, C, EL, M, O, TR, EX, BR, J, E, Z, ZE, LA, OS, DI, T, LE, PO, U, ...)
 * - Korean aliases (선, 원, 사각형, 이동, 간격띄우기, 자르기, 연장, ...)
 * - Command + numeric parameter (e.g. "O 2.5", "EX 5")
 * - Bare numeric parameter (e.g. "2.5" while offset/extend active)
 * - Absolute or relative coordinate pairs (e.g. "200100,500200" or "@10,0")
 */
export function parseCadCommand(rawInput: string): ParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return { action: null };

  // 1. Coordinate input: "x,y" or "@dx,dy"
  const coordMatch = trimmed.match(COORD_REGEX);
  if (coordMatch) {
    const relative = Boolean(coordMatch[1]);
    const x = Number(coordMatch[2]);
    const y = Number(coordMatch[3]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      return {
        action: {
          type: 'coord',
          point: { x, y },
          relative,
          label: relative ? `상대좌표 @${x}, ${y}` : `좌표 (${x}, ${y})`
        }
      };
    }
  }

  // 2. Bare numeric input (used as distance/parameter when active tool accepts it)
  if (NUMBER_REGEX.test(trimmed)) {
    const val = Number(trimmed);
    if (Number.isFinite(val)) {
      return {
        action: {
          type: 'param',
          value: val,
          label: `입력값 ${val}`
        }
      };
    }
  }

  // 3. Multi-token zoom shortcut ("Z E" or "Z A" or "ZOOM E")
  const tokens = trimmed.split(/\s+/);
  const cmdKey = tokens[0].toUpperCase();
  if ((cmdKey === 'Z' || cmdKey === 'ZOOM') && tokens.length >= 2) {
    const sub = tokens[1].toUpperCase();
    if (sub === 'E' || sub === 'A' || sub === 'EXTENTS' || sub === 'ALL') {
      return { action: { type: 'zoomExtents', label: 'ZOOM Extents (전체 맞춤)' } };
    }
  }

  // 4. Lookup alias
  const def = ALIAS_MAP.get(cmdKey);
  if (!def) {
    return {
      action: null,
      error: `알 수 없는 명령어: "${trimmed}" (HELP 또는 ? 입력)`
    };
  }

  // 5. Optional numeric argument (e.g. "O 2.5" or "EX 5")
  if (def.acceptsNumber && tokens.length >= 2 && NUMBER_REGEX.test(tokens[1])) {
    const num = Number(tokens[1]);
    if (Number.isFinite(num) && def.action.type === 'tool') {
      return {
        action: {
          ...def.action,
          numericArg: num,
          label: `${def.action.label} · ${num}m`
        }
      };
    }
  }

  return { action: { ...def.action } };
}

/**
 * Returns ranked autocomplete suggestions matching the current command prefix.
 */
export function getCadCommandSuggestions(rawInput: string, limit = 8): CadCommandDef[] {
  const q = rawInput.trim().toUpperCase();
  if (!q) return [];

  const exactMatches: CadCommandDef[] = [];
  const prefixMatches: CadCommandDef[] = [];
  const containsMatches: CadCommandDef[] = [];
  const seen = new Set<string>();

  for (const def of CAD_COMMANDS) {
    const allTokens = [def.primary, ...def.aliases].map(t => t.toUpperCase());
    if (allTokens.includes(q)) {
      if (!seen.has(def.id)) {
        seen.add(def.id);
        exactMatches.push(def);
      }
    } else if (allTokens.some(t => t.startsWith(q))) {
      if (!seen.has(def.id)) {
        seen.add(def.id);
        prefixMatches.push(def);
      }
    } else if (
      def.primary.toUpperCase().includes(q) ||
      def.label.toUpperCase().includes(q) ||
      def.desc.toUpperCase().includes(q)
    ) {
      if (!seen.has(def.id)) {
        seen.add(def.id);
        containsMatches.push(def);
      }
    }
  }

  return [...exactMatches, ...prefixMatches, ...containsMatches].slice(0, limit);
}

export const QUICK_CAD_CHIPS: Array<{ label: string; cmd: string; title: string }> = [
  { label: 'L', cmd: 'L', title: '직선 (LINE)' },
  { label: 'PL', cmd: 'PL', title: '연속선 (PLINE)' },
  { label: 'REC', cmd: 'REC', title: '사각형 (RECTANG)' },
  { label: 'C', cmd: 'C', title: '원 (CIRCLE)' },
  { label: 'M', cmd: 'M', title: '이동 (MOVE)' },
  { label: 'RO', cmd: 'RO', title: '회전 (ROTATE)' },
  { label: 'O', cmd: 'O', title: '간격띄우기 (OFFSET)' },
  { label: 'TR', cmd: 'TR', title: '자르기 (TRIM)' },
  { label: 'EX', cmd: 'EX', title: '연장 (EXTEND)' },
  { label: 'T', cmd: 'T', title: '문자 (TEXT)' },
  { label: 'DI', cmd: 'DI', title: '측정 (DIST)' },
  { label: 'ZE', cmd: 'ZE', title: '전체 맞춤 (ZOOM E)' },
  { label: 'LA', cmd: 'LA', title: '레이어 (LAYER)' },
  { label: 'EN', cmd: 'EN', title: '선택 레이어만 표시 (EN)' },
  { label: 'EF', cmd: 'EF', title: '선택 레이어 숨김 (EF)' },
  { label: 'AN', cmd: 'AN', title: '모든 레이어 표시 (AN)' },
  { label: 'ODB', cmd: 'ODB', title: '선택 객체 SHP/DXF 내보내기 (ODB)' },
  { label: 'LLP', cmd: 'LLP', title: '선택 선형 총연장 계산 (LLP)' },
  { label: 'EJ', cmd: 'EJ', title: '전기관로 제원·단면 작도 (EJ)' },
  { label: 'EJJ', cmd: 'EJJ', title: 'EJ 연장 표기(정수/소수점 1자리) 일괄 변경' },
  { label: 'HSP', cmd: 'HSP', title: '하수배관 제원 입력·라벨링 (HSP)' }
];
