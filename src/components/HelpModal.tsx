/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, Magnet, FileCode, Layers, HelpCircle, Plus, Database, Sparkles } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
  onCreateSampleData: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose, onCreateSampleData }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Web GIS Editor 사용 가이드</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto text-xs text-slate-600 dark:text-slate-300 leading-relaxed custom-scrollbar">
          {/* Sample Data Generator Section */}
          <div className="p-4 bg-gradient-to-br from-sky-50 to-indigo-50 dark:from-sky-950/40 dark:to-indigo-950/40 border border-sky-200 dark:border-sky-500/30 rounded-2xl space-y-3 shadow-inner">
            <div className="flex items-center gap-2 text-sky-700 dark:text-sky-300 font-bold text-sm">
              <Sparkles className="w-4 h-4" />
              <span>처음이신가요? 샘플 데이터를 생성해보세요</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              측점 및 관로 데이터와 함께 <strong>속성(OD) 템플릿</strong>이 포함된 샘플 데이터를 생성하여 모든 기능을 즉시 체험해 볼 수 있습니다.
            </p>
            <button
              onClick={() => {
                onCreateSampleData();
                onClose();
              }}
              className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl shadow-md shadow-sky-600/30 transition flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>샘플 프로젝트 및 템플릿 자동 생성</span>
            </button>
          </div>

          {/* Section 1: OD Templates */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400 font-semibold text-sm">
              <Database className="w-4 h-4" />
              <span>1. 속성(OD) 및 상단 삼선(☰) 메뉴</span>
            </div>
            <p>
              • <strong>상단 삼선(☰) 메뉴</strong>: 우측 상단 <strong>메뉴(☰)</strong> 버튼에서 불러오기, 내보내기, 측점표, 속성(OD), 라이트/다크 모드, 도움말을 한곳에서 편리하게 열 수 있습니다.
            </p>
            <p>
              • <strong>객체 속성(OD) 및 템플릿</strong>: 각 측점과 선에 고유한 속성 데이터를 입력하고, 반복되는 입력 항목은 템플릿으로 브라우저(IndexedDB)에 영구 저장하거나 파일로 공유할 수 있습니다.
            </p>
          </div>

          {/* Section 2: Drawing & Measurement */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
              <Magnet className="w-4 h-4" />
              <span>2. 계층형 편집 도구 및 정밀 스냅(Snap)</span>
            </div>
            <p>
              • <strong>계층형 툴바</strong>: 좌측 도구창은 <strong>선택·이동·스냅</strong> 기본 도구와 <strong>그리기</strong>(연속선·직선·사각형·원·타원·다각형선·인출선·문자), <strong>편집</strong>(객체이동·옵셋·끊기·자르기·연장·결합), <strong>좌표</strong>(좌표입력·측점추가·거리측정), <strong>레이어</strong>, <strong>폰트</strong> 메뉴로 깔끔하게 묶여 있습니다.
            </p>
            <p>
              • <strong>다중 선택 및 실행취소</strong>: 영역 선택 또는 개체 추가 클릭으로 여러 개체를 동시에 선택할 수 있으며, 상단 <strong>실행취소 / 다시실행</strong> 버튼으로 작업을 되돌릴 수 있습니다.
            </p>
            <p>
              • <strong>자석 스냅 및 실시간 계산</strong>: 선 연결 시 측점 근처에 자동 흡착(모바일 햅틱 진동 지원)되며, 구간 길이·총 연장·폐합 면적(㎡ 및 평)이 하단에 실시간 표시됩니다.
            </p>
          </div>

          {/* Section 3: Layer Management */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 font-semibold text-sm">
              <Layers className="w-4 h-4" />
              <span>3. 레이어 제어 및 글꼴 스타일</span>
            </div>
            <p>
              • <strong>레이어 제어</strong>: 좌측 편집 도구창의 <strong>레이어</strong> 버튼을 눌러 레이어별 표시(ON/OFF), 잠금, 색상, 선 두께를 관리하고 선택한 개체의 레이어를 일괄 변경할 수 있습니다.
            </p>
            <p>
              • <strong>폰트 설정</strong>: 같은 편집 도구창의 <strong>폰트</strong> 버튼에서 화면 라벨 글꼴·크기·스타일을 즉시 변경할 수 있습니다.
            </p>
          </div>

          {/* Section 4: Storage & Data Management */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold text-sm">
              <Database className="w-4 h-4" />
              <span>4. 데이터 보관 및 불러오기 원칙</span>
            </div>
            <p>
              • <strong>템플릿(서식)</strong>: 작성한 OD 템플릿은 브라우저에 <strong>영구 저장</strong>되어 다른 프로젝트에서도 계속 사용할 수 있습니다.
            </p>
            <p>
              • <strong>기존 작업에 누적 추가</strong>: 현재 작업 중인 데이터(좌표 및 속성값)를 그대로 유지하면서, 새로운 파일의 내용만 덧붙여 작업합니다.
            </p>
            <p>
              • <strong>새로 시작 (기존 데이터 교체)</strong>: 이전 작업 내용을 모두 삭제하고, 새로 불러온 데이터로 깨끗하게 프로젝트를 다시 시작합니다.
            </p>
          </div>

          {/* Section 5: Export formats */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-semibold text-sm">
              <FileCode className="w-4 h-4" />
              <span>5. 성과물 내보내기 (DXF, GeoJSON, SHP, CSV)</span>
            </div>
            <p>
              • <strong>AutoCAD 도면 (.DXF)</strong>: 현재 레이어명, 색상, 선·닫힌 도형, 문자(측점 좌표에 <code>TEXT</code>로 배치, 점·원·십자 심볼 없음), 문자 크기와 회전 각도를 <strong>순수 2D(Z=0)</strong> 도면으로 내보내어 CAD에서 <code>JOIN</code>·<code>TRIM</code> 작업 시 3D 높이 충돌이 발생하지 않습니다. 가장 호환성이 높은 <strong>AutoCAD R12(AC1009 · EUC-KR)</strong> 형식으로 저장되어 구형(Map 2000 등)부터 최신 AutoCAD·DWG FastView까지 열자마자 도면이 바로 보입니다. <em>(구형 CAD에서 DXF가 읽기 전용으로 열리면 DWG로 다른 이름 저장 후 편집하세요.)</em>
            </p>
            <p>
              • <strong>SHP / GeoJSON</strong>: QGIS·AutoCAD Map 등과 호환되는 표준 포맷 및 기기 간 백업용 포맷입니다. SHP 도형은 <strong>순수 2D(X, Y)</strong> 로 유지되며, Z값과 모든 OD 속성 데이터는 DBF 속성 테이블에 별도 보관됩니다.
            </p>
            <p>
              • <strong>CSV 좌표</strong>: 엑셀에서 즉시 확인 가능한 측점 리스트를 생성합니다.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-sky-600/30 transition"
          >
            가이드 닫기
          </button>
        </div>
      </div>
    </div>
  );
};
