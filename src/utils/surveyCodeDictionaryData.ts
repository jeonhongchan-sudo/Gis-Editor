/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SurveyDomain = '도로' | '하수' | '상수' | '공통';

export interface SurveyCodeValue {
  code: string;
  label: string;
}

export interface SurveyFieldItem {
  id: string;
  refNo?: string;
  domain: SurveyDomain;
  category: string;
  name: string;
  code: string;
  values: SurveyCodeValue[];
  note?: string;
}

export const SURVEY_FIELD_ITEMS: SurveyFieldItem[] = [
  // ================= 도로 포장·경계·노선 (RDC) =================
  {
    id: 'ADD',
    refNo: 'RDC-10 / RDC-93',
    domain: '도로',
    category: '도로·포장·경계',
    name: '차도포장재질 (차도대장)',
    code: 'ADD',
    note: '차도대장(RDT_RDWY_DT) 및 포장(RDL_PAVE_AS) 공통',
    values: [
      { code: 'ADD000', label: '미분류' },
      { code: 'ADD001', label: '아스팔트콘크리트' },
      { code: 'ADD002', label: '콘크리트' },
      { code: 'ADD003', label: '사리도' },
      { code: 'ADD004', label: '블록' },
      { code: 'ADD005', label: '일반사각블록' },
      { code: 'ADD006', label: '고압블럭' },
      { code: 'ADD007', label: '특수콘크리트' },
      { code: 'ADD008', label: 'AC' },
      { code: 'ADD009', label: 'OM' },
      { code: 'ADD010', label: 'SB' },
      { code: 'ADD011', label: 'GB' },
      { code: 'ADD012', label: '비포장(범용)' },
      { code: 'ADD114', label: '소형고압블록' },
      { code: 'ADD115', label: '화강판석' },
      { code: 'ADD116', label: '아스콘' },
      { code: 'ADD200', label: '비포장' },
      { code: 'ADD999', label: '기타' }
    ]
  },
  {
    id: 'PAV',
    refNo: 'RDC-11 / RDC-99',
    domain: '도로',
    category: '도로·포장·경계',
    name: '보도포장재질 (보도대장)',
    code: 'PAV',
    values: [
      { code: 'PAV000', label: '미분류' },
      { code: 'PAV001', label: '소형고압블록' },
      { code: 'PAV002', label: '일반사각블록' },
      { code: 'PAV003', label: '화강석' },
      { code: 'PAV004', label: '콘크리트' },
      { code: 'PAV005', label: '아스콘' },
      { code: 'PAV006', label: '투수성아스콘' },
      { code: 'PAV007', label: '투수성콘크리트' },
      { code: 'PAV008', label: '오너멘트블록' },
      { code: 'PAV009', label: '타일' },
      { code: 'PAV010', label: '세라믹블록' },
      { code: 'PAV011', label: '화학재료' },
      { code: 'PAV012', label: '아스팔트(AS)' },
      { code: 'PAV013', label: 'G' },
      { code: 'PAV014', label: '대리석' },
      { code: 'PAV015', label: '우레탄' },
      { code: 'PAV999', label: '기타' }
    ]
  },
  {
    id: 'MAC',
    refNo: 'RDC-94 / RDC-97',
    domain: '도로',
    category: '도로·포장·경계',
    name: '경계석재질 (차도·보도)',
    code: 'MAC',
    note: '도로 경계석=현장타설콘크리트, 보차도 경계석=화강석 일반적 · 경계석 없으면 X 표기',
    values: [
      { code: 'MAC000', label: '미분류' },
      { code: 'MAC001', label: '화강석' },
      { code: 'MAC002', label: '콘크리트' },
      { code: 'MAC003', label: '인조화강석' },
      { code: 'MAC004', label: '현장타설콘크리트' },
      { code: 'MAC999', label: '기타' }
    ]
  },
  {
    id: 'BLC',
    refNo: 'RDC-98',
    domain: '도로',
    category: '도로·포장·경계',
    name: '보도유도블록 종류',
    code: 'BLC',
    note: 'T자형 유도블럭은 위/아래 연장을 합산하여 기록',
    values: [
      { code: 'BLC000', label: '미분류' },
      { code: 'BLC001', label: '점자블록 (점형/정지)' },
      { code: 'BLC002', label: '선형블록 (선형/유도)' },
      { code: 'BLC003', label: '점선혼용블록' },
      { code: 'BLC999', label: '기타' }
    ]
  },
  {
    id: 'MNC',
    refNo: 'RDC-8 / RDC-112',
    domain: '도로',
    category: '도로·포장·경계',
    name: '포장/유지보수 종류',
    code: 'MNC',
    values: [
      { code: 'MNC000', label: '미분류' },
      { code: 'MNC001', label: '신설' },
      { code: 'MNC002', label: '전면개수(전면보수)' },
      { code: 'MNC003', label: '부분보수' },
      { code: 'MNC999', label: '기타' }
    ]
  },
  {
    id: 'MNS',
    refNo: 'RDC-9',
    domain: '도로',
    category: '도로·포장·경계',
    name: '포장보수공종',
    code: 'MNS',
    values: [
      { code: 'MNS000', label: '미분류' },
      { code: 'MNS001', label: '덧씌우기' },
      { code: 'MNS002', label: '기층개량' },
      { code: 'MNS003', label: '소성변형개량' },
      { code: 'MNS004', label: '소파보수' },
      { code: 'MNS999', label: '기타' }
    ]
  },
  {
    id: 'GGB',
    refNo: 'RDC-2',
    domain: '도로',
    category: '도로·포장·경계',
    name: '도로중심선 구간구분',
    code: 'GGB',
    note: '차도변화폭 2m 이상 또는 포장재질 변경 시 구간 분리',
    values: [
      { code: 'GGB000', label: '미분류' },
      { code: 'GGB001', label: '차도구간' },
      { code: 'GGB002', label: '교량구간' },
      { code: 'GGB003', label: '터널구간' },
      { code: 'GGB004', label: '고가도로(차도)' },
      { code: 'GGB005', label: '지하차도' },
      { code: 'GGB999', label: '기타' }
    ]
  },
  {
    id: 'JYG',
    refNo: 'RDC-3',
    domain: '도로',
    category: '도로·포장·경계',
    name: '도로중심선 중용여부',
    code: 'JYG',
    values: [
      { code: 'JYG000', label: '미분류' },
      { code: 'JYG001', label: '우선도로(구간속성)' },
      { code: 'JYG002', label: '우선도로(구간속성아님)' },
      { code: 'JYG003', label: '부속도로' },
      { code: 'JYG005', label: '일반도로' },
      { code: 'JYG007', label: '연결선(가노선)' },
      { code: 'JYG008', label: '중용도로' },
      { code: 'JYG999', label: '기타' }
    ]
  },
  {
    id: 'ADA',
    refNo: 'RDC-100',
    domain: '도로',
    category: '도로·포장·경계',
    name: '도로종류',
    code: 'ADA',
    values: [
      { code: 'ADA000', label: '미분류' },
      { code: 'ADA001', label: '고속국도' },
      { code: 'ADA010', label: '일반국도' },
      { code: 'ADA020', label: '지방도' },
      { code: 'ADA030', label: '시도중 일반도로' },
      { code: 'ADA031', label: '시도중 자동차전용도로' },
      { code: 'ADA032', label: '시도중 보행자전용도로' },
      { code: 'ADA033', label: '시도중 자전거전용도로' },
      { code: 'ADA034', label: '시도중 도시고속도로' },
      { code: 'ADA035', label: '시도중 고가도로' },
      { code: 'ADA036', label: '시도중 지하차도' },
      { code: 'ADA040', label: '군(구)도' },
      { code: 'ADA050', label: '면/리간도로' },
      { code: 'ADA060', label: '군사도로' },
      { code: 'ADA070', label: '사도(개인용)' },
      { code: 'ADA080', label: '호텔부속도로' },
      { code: 'ADA081', label: '아파트부속도로' },
      { code: 'ADA085', label: '부지안도로' },
      { code: 'ADA110', label: '1등도로' },
      { code: 'ADA120', label: '2등도로' },
      { code: 'ADA130', label: '3등도로' },
      { code: 'ADA140', label: '4등도로' },
      { code: 'ADA150', label: '5등도로' },
      { code: 'ADA160', label: '6등도로' },
      { code: 'ADA170', label: '7등도로' },
      { code: 'ADA180', label: '8등도로' },
      { code: 'ADA999', label: '기타' }
    ]
  },
  {
    id: 'FNC',
    refNo: 'RDC-101',
    domain: '도로',
    category: '도로·포장·경계',
    name: '도로기능',
    code: 'FNC',
    values: [
      { code: 'FNC000', label: '미분류' },
      { code: 'FNC001', label: '도시고속도로' },
      { code: 'FNC002', label: '주간선도로' },
      { code: 'FNC003', label: '보조간선도로' },
      { code: 'FNC004', label: '집산도로' },
      { code: 'FNC005', label: '국지도로' },
      { code: 'FNC006', label: '특수도로' },
      { code: 'FNC111', label: '해당없음' },
      { code: 'FNC999', label: '기타' }
    ]
  },
  {
    id: 'SIZ',
    refNo: 'RDC-102',
    domain: '도로',
    category: '도로·포장·경계',
    name: '도시계획도로구분 (도로규모)',
    code: 'SIZ',
    values: [
      { code: 'SIZ000', label: '미분류' },
      { code: 'SIZ010', label: '광로1류(70이상)' },
      { code: 'SIZ020', label: '광로2류(50~70)' },
      { code: 'SIZ030', label: '광로3류(40~50)' },
      { code: 'SIZ210', label: '대로1류(35~40)' },
      { code: 'SIZ220', label: '대로2류(30~35)' },
      { code: 'SIZ230', label: '대로3류(25~30)' },
      { code: 'SIZ310', label: '중로1류(20~25)' },
      { code: 'SIZ320', label: '중로2류(15~20)' },
      { code: 'SIZ330', label: '중로3류(12~15)' },
      { code: 'SIZ410', label: '소로1류(10~12)' },
      { code: 'SIZ420', label: '소로2류(8~10)' },
      { code: 'SIZ430', label: '소로3류(8미만)' },
      { code: 'SIZ111', label: '해당없음' },
      { code: 'SIZ999', label: '기타' }
    ]
  },
  {
    id: 'RUT',
    refNo: 'RDC-103',
    domain: '도로',
    category: '도로·포장·경계',
    name: '노선구분',
    code: 'RUT',
    note: '노선번호: 광로 K+00000, 대로 D+00000, 중로 J+00000, 소로 S+00000, 기타 E+00000',
    values: [
      { code: 'RUT000', label: '미분류' },
      { code: 'RUT001', label: '도시계획 및 도로법에 의한 노선' },
      { code: 'RUT002', label: '도시계획에 의한 노선' },
      { code: 'RUT003', label: '도로법에 의한 노선' },
      { code: 'RUT999', label: '기타' }
    ]
  },
  {
    id: 'RAW',
    refNo: 'RDC-147',
    domain: '도로',
    category: '도로·포장·경계',
    name: '도로법도로구분',
    code: 'RAW',
    values: [
      { code: 'RAW001', label: '고속도로' },
      { code: 'RAW002', label: '국도' },
      { code: 'RAW003', label: '지방도' },
      { code: 'RAW004', label: '시도(군도)' },
      { code: 'RAW005', label: '면도' },
      { code: 'RAW006', label: '리도' },
      { code: 'RAW007', label: '농도' },
      { code: 'RAW008', label: '농어촌도로' },
      { code: 'RAW111', label: '해당없음' },
      { code: 'RAW888', label: '도시계획도로' },
      { code: 'RAW999', label: '기타' }
    ]
  },
  {
    id: 'REG',
    refNo: 'RDC-147',
    domain: '도로',
    category: '도로·포장·경계',
    name: '지역구분 (양산시)',
    code: 'REG',
    values: [
      { code: 'REG001', label: '양산' },
      { code: 'REG002', label: '웅상' },
      { code: 'REG003', label: '상북' },
      { code: 'REG004', label: '하북' },
      { code: 'REG005', label: '원동' },
      { code: 'REG006', label: '물금' },
      { code: 'REG007', label: '동면' }
    ]
  },
  {
    id: 'YON',
    refNo: 'RDC-64 / RDC-76 / RDC-77',
    domain: '도로',
    category: '도로·포장·경계',
    name: '유무 구분 (신호등·턱낮춤·장애인·차단기·수목틀·덮개 등)',
    code: 'YON',
    note: '횡단보도(신호/턱낮춤/장애인), 가로등(누전차단기), 육교(장애자램프), 가로수(틀·덮개·보호대), 신호등(잔여시간)',
    values: [
      { code: 'YON000', label: '미분류' },
      { code: 'YON001', label: '유 / 있음 / 가능 / 피해지역' },
      { code: 'YON002', label: '무 / 없음 / 불가능 / 미피해지역' },
      { code: 'YON999', label: '기타' }
    ]
  },

  // ================= 횡단보도·자전거·과속·미끄럼·주차·승강장 =================
  {
    id: 'CRW',
    refNo: 'RDC-78',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '횡단보도형식',
    code: 'CRW',
    note: '야장 예: 횡보 지그 신유 표지유 (시점/종점 한곳만 있어도 유 표기)',
    values: [
      { code: 'CRW000', label: '미분류' },
      { code: 'CRW001', label: '일자형' },
      { code: 'CRW002', label: '지그재그형' },
      { code: 'CRW999', label: '기타' }
    ]
  },
  {
    id: 'CGB',
    refNo: 'RDC-4',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '자전거도로구분',
    code: 'CGB',
    note: '야장 약어: 전용 / 보겸 / 자겸',
    values: [
      { code: 'CGB000', label: '미분류' },
      { code: 'CGB001', label: '자전거전용도로' },
      { code: 'CGB002', label: '자전거보행자겸용도로' },
      { code: 'CGB003', label: '자전거자동차겸용도로' },
      { code: 'CGB999', label: '기타' }
    ]
  },
  {
    id: 'SMW',
    refNo: 'RDC-6',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '자전거도로재질',
    code: 'SMW',
    values: [
      { code: 'SMW000', label: '미분류' },
      { code: 'SMW001', label: '벽돌' },
      { code: 'SMW002', label: '블록' },
      { code: 'SMW003', label: '시멘트' },
      { code: 'SMW004', label: '콘크리트' },
      { code: 'SMW005', label: '사리도' },
      { code: 'SMW006', label: '아스콘' },
      { code: 'SMW007', label: '아스팔트' },
      { code: 'SMW008', label: '합성재' },
      { code: 'SMW009', label: '화학재질' },
      { code: 'SMW010', label: '플라스틱' },
      { code: 'SMW011', label: '칼라아스콘' },
      { code: 'SMW012', label: '우레탄' },
      { code: 'SMW999', label: '기타' }
    ]
  },
  {
    id: 'DWY',
    refNo: 'RDC-7',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '자전거도로경계종류',
    code: 'DWY',
    values: [
      { code: 'DWY000', label: '미분류' },
      { code: 'DWY001', label: '경계석' },
      { code: 'DWY002', label: '고압블록' },
      { code: 'DWY003', label: '도색' },
      { code: 'DWY999', label: '기타' }
    ]
  },
  {
    id: 'BYC',
    refNo: 'RDC-152',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '자전거도로노선 세부지형지물부호',
    code: 'BYC',
    values: [
      { code: 'BYC000', label: '미분류' },
      { code: 'BYC001', label: '자전거도로' },
      { code: 'BYC002', label: '자전거 연결로' },
      { code: 'BYC003', label: '자전거 횡단도' },
      { code: 'BYC999', label: '기타' }
    ]
  },
  {
    id: 'SDH',
    refNo: 'RDC-132',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '과속방지턱 재질',
    code: 'SDH',
    note: '야장 예: 과방, CON, 볼록',
    values: [
      { code: 'SDH000', label: '미분류' },
      { code: 'SDH001', label: '아스팔트콘크리트' },
      { code: 'SDH002', label: '콘크리트' },
      { code: 'SDH003', label: '사리도' },
      { code: 'SDH004', label: '블록' },
      { code: 'SDH005', label: '일반사각블록' },
      { code: 'SDH006', label: '고압블록' },
      { code: 'SDH007', label: '특수콘크리트' },
      { code: 'SDH112', label: 'AS' },
      { code: 'SDH114', label: '소형고압블록' },
      { code: 'SDH115', label: '화강판석' },
      { code: 'SDH116', label: '아스콘' },
      { code: 'SDH999', label: '기타' }
    ]
  },
  {
    id: 'KND',
    refNo: 'RDC-133',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '과속방지턱 종류',
    code: 'KND',
    values: [
      { code: 'KND000', label: '미분류' },
      { code: 'KND001', label: '볼록형' },
      { code: 'KND002', label: '오목형' },
      { code: 'KND003', label: '이미지험프' },
      { code: 'KND999', label: '기타' }
    ]
  },
  {
    id: 'APV',
    refNo: 'RDC-134',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '미끄럼방지시설 포장재질',
    code: 'APV',
    note: '야장 예: 미방, 전체포장형, 어린이보호구역용 수지',
    values: [
      { code: 'APV000', label: '미분류' },
      { code: 'APV001', label: '일반도로용 수지' },
      { code: 'APV002', label: '어린이보호구역용 수지' },
      { code: 'APV003', label: '형광반사광 수지' },
      { code: 'APV004', label: '통로 램프용 수지' },
      { code: 'APV005', label: '지하공간용 수지' },
      { code: 'APV006', label: '선박용수지' },
      { code: 'APV007', label: '수영장용수지' },
      { code: 'APV008', label: '계단용수지' },
      { code: 'APV999', label: '기타' }
    ]
  },
  {
    id: 'NSP',
    refNo: 'RDC-135',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '미끄럼방지시설 종류',
    code: 'NSP',
    values: [
      { code: 'NSP000', label: '미분류' },
      { code: 'NSP001', label: '가로띠형' },
      { code: 'NSP002', label: '전체포장형' },
      { code: 'NSP003', label: '가로줄눈형' },
      { code: 'NSP004', label: '세로줄눈형' },
      { code: 'NSP999', label: '기타' }
    ]
  },
  {
    id: 'PST_PKG',
    refNo: 'RDC-79',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '공영주차장 위치구분',
    code: 'PST',
    note: '노상은 구획선 외곽선, 노외/둔치는 경계 측량 (시내 3개동 중심)',
    values: [
      { code: 'PST000', label: '미분류' },
      { code: 'PST001', label: '노상' },
      { code: 'PST002', label: '노외' },
      { code: 'PST003', label: '둔지' },
      { code: 'PST999', label: '기타' }
    ]
  },
  {
    id: 'CHR',
    refNo: 'RDC-80',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '공영주차장 요금구분',
    code: 'CHR',
    values: [
      { code: 'CHR000', label: '미분류' },
      { code: 'CHR001', label: '무료' },
      { code: 'CHR002', label: '유료' },
      { code: 'CHR999', label: '기타' }
    ]
  },
  {
    id: 'PKN',
    refNo: 'RDC-81',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '공영주차장 주차방향',
    code: 'PKN',
    values: [
      { code: 'PKN000', label: '미분류' },
      { code: 'PKN001', label: '일렬주차' },
      { code: 'PKN002', label: '사선주차' },
      { code: 'PKN999', label: '기타' }
    ]
  },
  {
    id: 'AEE',
    refNo: 'RDC-86',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '승강장종류',
    code: 'AEE',
    note: '혼재된 경우 모두 표기 · 지붕설치 승강장은 전경사진 촬영',
    values: [
      { code: 'AEE000', label: '미분류' },
      { code: 'AEE001', label: '시외버스' },
      { code: 'AEE002', label: '좌석버스' },
      { code: 'AEE003', label: '일반버스' },
      { code: 'AEE004', label: '마을버스' },
      { code: 'AEE005', label: '택시' },
      { code: 'AEE999', label: '기타' }
    ]
  },
  {
    id: 'STT',
    refNo: 'RDC-87',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '승강장유형',
    code: 'STT',
    note: '구조: 조적조 / 도시형 / 알루미늄 / FRP측주형 / 스텐유리 / 스템쉘타',
    values: [
      { code: 'STT000', label: '미분류' },
      { code: 'STT001', label: '표지설치' },
      { code: 'STT002', label: '지붕설치' },
      { code: 'STT003', label: '표지판+승강장' },
      { code: 'STT999', label: '기타' }
    ]
  },
  {
    id: 'LOC',
    refNo: 'RDC-57',
    domain: '도로',
    category: '횡단보도·자전거·주차·승강장',
    name: '자전거보관소 설치구분',
    code: 'LOC',
    note: '도로에 설치된 것만 조사 (사유지·관공서 내부 제외) · 야장 예: 자전거보관소(10) 학교앞',
    values: [
      { code: 'LOC000', label: '미분류' },
      { code: 'LOC001', label: '대중교통주변' },
      { code: 'LOC002', label: '학교·도서관주변' },
      { code: 'LOC003', label: '시장·상가주변' },
      { code: 'LOC004', label: '공공기관주변' },
      { code: 'LOC999', label: '기타' }
    ]
  },

  // ================= 가로등·보안등·신호등·배전함 (RDC) =================
  {
    id: 'CTR',
    refNo: 'RDC-65 / RDC-127',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '계약종별 (가로등·배전함)',
    code: 'CTR',
    values: [
      { code: 'CTR000', label: '미분류' },
      { code: 'CTR001', label: '가로등(갑)' },
      { code: 'CTR002', label: '가로등(을)' },
      { code: 'CTR003', label: '산업용(갑) (배전함)' },
      { code: 'CTR004', label: '산업용(을) (배전함)' },
      { code: 'CTR999', label: '기타' }
    ]
  },
  {
    id: 'LSH',
    refNo: 'RDC-66 / RDC-70',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '등기구모형 (가로등·보안등)',
    code: 'LSH',
    note: '한 지주에 2등 이상 시 등수 표기 후 대표값 조사',
    values: [
      { code: 'LSH000', label: '미분류' },
      { code: 'LSH002', label: '세종로 대형' },
      { code: 'LSH005', label: '제2교형' },
      { code: 'LSH006', label: '올챙이형' },
      { code: 'LSH007', label: '가오스형(신)' },
      { code: 'LSH008', label: '쌍구형' },
      { code: 'LSH010', label: '수박등' },
      { code: 'LSH012', label: '코스모스형' },
      { code: 'LSH015', label: '까치형' },
      { code: 'LSH016', label: '무역의 거리형' },
      { code: 'LSH017', label: '목련형(가로등) / 확산형(보안등)' },
      { code: 'LSH018', label: '전주부착형(가로등) / 갓부등(보안등)' },
      { code: 'LSH019', label: '갓부등(가로등) / 투광형(보안등)' },
      { code: 'LSH999', label: '기타' }
    ]
  },
  {
    id: 'PLT',
    refNo: 'RDC-67',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '등주형식',
    code: 'PLT',
    values: [
      { code: 'PLT000', label: '미분류' },
      { code: 'PLT001', label: '기본형' },
      { code: 'PLT002', label: '2등형' },
      { code: 'PLT003', label: '3등형' },
      { code: 'PLT004', label: '4등형' },
      { code: 'PLT005', label: '5등형' },
      { code: 'PLT006', label: '보행등' },
      { code: 'PLT999', label: '기타' }
    ]
  },
  {
    id: 'PLM',
    refNo: 'RDC-68',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '등주재질',
    code: 'PLM',
    values: [
      { code: 'PLM000', label: '미분류' },
      { code: 'PLM001', label: '주철' },
      { code: 'PLM002', label: '강판' },
      { code: 'PLM003', label: '스텐레스' },
      { code: 'PLM004', label: '강관' },
      { code: 'PLM005', label: '한전주병설' },
      { code: 'PLM006', label: '조명탑' },
      { code: 'PLM007', label: 'FRP' },
      { code: 'PLM008', label: '알루미늄' },
      { code: 'PLM009', label: '테파(철주) (PLM0098)' },
      { code: 'PLM010', label: '황동' },
      { code: 'PLM999', label: '기타' }
    ]
  },
  {
    id: 'LCD',
    refNo: 'RDC-69 / RDC-71 / RDC-139',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '광원종류',
    code: 'LCD',
    values: [
      { code: 'LCD000', label: '미분류' },
      { code: 'LCD001', label: '수은램프' },
      { code: 'LCD002', label: '메탈할라이드' },
      { code: 'LCD003', label: '고압나트륨램프' },
      { code: 'LCD004', label: '저압나트륨램프' },
      { code: 'LCD999', label: '기타' }
    ]
  },
  {
    id: 'AEH',
    refNo: 'RDC-72',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '배전함 세부지형지물부호',
    code: 'AEH',
    note: 'AEH002→교통신호기 이관, AEH003→기타시설(점) 이관 · 야장 예: 가.제 TH2789433',
    values: [
      { code: 'AEH001', label: '가로등제어기' },
      { code: 'AEH002', label: '교통신호기 (신호등제어기)' },
      { code: 'AEH003', label: '전기배전함' }
    ]
  },
  {
    id: 'CTL',
    refNo: 'RDC-119 / RDC-128',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '제어방식 (보안등·교통신호기)',
    code: 'CTL',
    note: '보안등은 개별식/집중식, 교통신호기는 일반/자동/집중형/개별형',
    values: [
      { code: 'CTL000', label: '미분류' },
      { code: 'CTL001', label: '개별식(보안등) / 일반(신호기)' },
      { code: 'CTL002', label: '집중식(보안등) / 자동(신호기)' },
      { code: 'CTL003', label: '집중형 (신호기)' },
      { code: 'CTL004', label: '개별형 (신호기)' },
      { code: 'CTL999', label: '기타' }
    ]
  },
  {
    id: 'TUN',
    refNo: 'RDC-120',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '보안등 점등형태',
    code: 'TUN',
    note: '광/자동/전자는 자동(TUN001)으로 입력',
    values: [
      { code: 'TUN000', label: '미분류' },
      { code: 'TUN001', label: '자동' },
      { code: 'TUN002', label: '수동' },
      { code: 'TUN999', label: '기타' }
    ]
  },
  {
    id: 'SGB',
    refNo: 'RDC-75',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '신호등 구분',
    code: 'SGB',
    note: '야장 예: 신, 보행+차량, (횡2x1,종3x2), 강관, 원형300mm, 잔유',
    values: [
      { code: 'SGB000', label: '미분류' },
      { code: 'SGB001', label: '보행등' },
      { code: 'SGB002', label: '차량신호등' },
      { code: 'SGB003', label: '점멸등' },
      { code: 'SGB004', label: '차량+보행등' },
      { code: 'SGB999', label: '기타' }
    ]
  },
  {
    id: 'SGN',
    refNo: 'RDC-73',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '신호등 종류',
    code: 'SGN',
    note: '렌즈규격: 원형 300mm형 / 원형 200mm형 / 사각형 300mm형',
    values: [
      { code: 'SGN000', label: '미분류' },
      { code: 'SGN001', label: '횡형2색등' },
      { code: 'SGN002', label: '횡형3색등' },
      { code: 'SGN003', label: '횡형4색등' },
      { code: 'SGN004', label: '종형2색등' },
      { code: 'SGN005', label: '종형3색등' },
      { code: 'SGN006', label: '종+횡' },
      { code: 'SGN999', label: '기타' }
    ]
  },
  {
    id: 'SGM',
    refNo: 'RDC-74',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '신호등 재질',
    code: 'SGM',
    values: [
      { code: 'SGM000', label: '미분류' },
      { code: 'SGM001', label: '주물형' },
      { code: 'SGM002', label: '강판' },
      { code: 'SGM003', label: '스테인레스' },
      { code: 'SGM004', label: '강관' },
      { code: 'SGM005', label: '한전주병설주 (SGM006 혼용)' },
      { code: 'SGM999', label: '기타' }
    ]
  },
  {
    id: 'TSM',
    refNo: 'RDC-82',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '교통신호기 관리상태',
    code: 'TSM',
    values: [
      { code: 'TSM000', label: '미분류' },
      { code: 'TSM001', label: '정상' },
      { code: 'TSM002', label: '점멸' },
      { code: 'TSM999', label: '기타' }
    ]
  },
  {
    id: 'TRS',
    refNo: 'RDC-129',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '신호기 제식',
    code: 'TRS',
    values: [
      { code: 'TRS000', label: '미분류' },
      { code: 'TRS001', label: '측주식' },
      { code: 'TRS002', label: '정주식' },
      { code: 'TRS999', label: '기타' }
    ]
  },
  {
    id: 'LIN',
    refNo: 'RDC-130',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '신호기 배선',
    code: 'LIN',
    values: [
      { code: 'LIN000', label: '미분류' },
      { code: 'LIN001', label: '가공' },
      { code: 'LIN002', label: '지중매설' },
      { code: 'LIN999', label: '기타' }
    ]
  },
  {
    id: 'PWR',
    refNo: 'RDC-131',
    domain: '도로',
    category: '기전·신호·조명시설',
    name: '신호기 전원',
    code: 'PWR',
    values: [
      { code: 'PWR000', label: '미분류' },
      { code: 'PWR001', label: '110V' },
      { code: 'PWR002', label: '220V' },
      { code: 'PWR999', label: '기타' }
    ]
  },

  // ================= 표지판·조경·방호·안전·점용 (RDC) =================
  {
    id: 'DRT_PLC',
    refNo: 'RDC-59 / RDC-83 / RDC-126',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '위치구분 (표지판·갈매기·보도·자전거)',
    code: 'DRT / PLC',
    values: [
      { code: 'DRT000 / PLC000', label: '미분류' },
      { code: 'DRT001 / PLC001', label: '좌' },
      { code: 'DRT002 / PLC002', label: '우' },
      { code: 'DRT003 / PLC003', label: '중앙' },
      { code: 'DRT999 / PLC999', label: '기타' }
    ]
  },
  {
    id: 'IPG',
    refNo: 'RDC-62 / RDC-85',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '표지판 지주형식',
    code: 'IPG',
    values: [
      { code: 'IPG000', label: '미분류' },
      { code: 'IPG001', label: '복주식' },
      { code: 'IPG002', label: '편지식' },
      { code: 'IPG003', label: '현수식' },
      { code: 'IPG004', label: '전주' },
      { code: 'IPG005', label: '신호등' },
      { code: 'IPG006', label: '가로등' },
      { code: 'IPG007', label: '정주식(단주)' },
      { code: 'IPG008', label: '내민식' },
      { code: 'IPG009', label: '단주식' },
      { code: 'IPG010', label: '문형식' },
      { code: 'IPG999', label: '기타' }
    ]
  },
  {
    id: 'AEC',
    refNo: 'RDC-60',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '도로표지판 표지종류',
    code: 'AEC',
    note: '전면·후면(있는경우)·전경사진 촬영 · 야장 예: 표(노선) 편지식 H=5.0, 5.2X3.1',
    values: [
      { code: 'AEC000', label: '미분류' },
      { code: 'AEC001', label: '도로정보판' },
      { code: 'AEC002', label: '도로안내(이정)' },
      { code: 'AEC003', label: '도로안내(경계)' },
      { code: 'AEC004', label: '도로안내(방향)' },
      { code: 'AEC005', label: '도로안내(보조)' },
      { code: 'AEC006', label: '도로안내(노선)' },
      { code: 'AEC007', label: '도로안내(기타)' },
      { code: 'AEC999', label: '기타' }
    ]
  },
  {
    id: 'SDR',
    refNo: 'RDC-61 / RDC-122 / RDC-123',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '표지판 방향·측면 구분',
    code: 'SDR / WRT / WRR',
    values: [
      { code: 'SDR000', label: '미분류' },
      { code: 'SDR001', label: '상행선방향' },
      { code: 'SDR002', label: '하행선방향' },
      { code: 'SDR999', label: '기타' },
      { code: 'WRT001 / WRT002', label: '진행방향 / 회전방향' },
      { code: 'WRR001 / WRR002', label: '원거리 / 근거리' },
      { code: 'WRR003 / WRR004', label: '좌측(내) / 좌측(외)' },
      { code: 'WRR005 / WRR006', label: '우측(내) / 우측(외)' }
    ]
  },
  {
    id: 'AET',
    refNo: 'RDC-84',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '교통표지판 표지판구분',
    code: 'AET',
    note: '야장 예: 표(규제) 216, 내민식, h=1.8, 0.6x0.6, 2ea',
    values: [
      { code: 'AET000', label: '미분류' },
      { code: 'AET008', label: '교통안전(주의)' },
      { code: 'AET009', label: '교통안전(규제)' },
      { code: 'AET010', label: '교통안전(지시)' },
      { code: 'AET011', label: '교통안전(보조)' },
      { code: 'AET012', label: '교통안전(기타)' },
      { code: 'AET013', label: '광고표지' },
      { code: 'AET999', label: '기타' }
    ]
  },
  {
    id: 'TOO',
    refNo: 'RDC-124',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '갈매기표지판 양면단면구분',
    code: 'TOO',
    note: '야장 예: 갈/양면/고휘도/5/0.2X0.5',
    values: [
      { code: 'TOO000', label: '미분류' },
      { code: 'TOO001', label: '양면' },
      { code: 'TOO002', label: '단면' },
      { code: 'TOO999', label: '기타' }
    ]
  },
  {
    id: 'REF',
    refNo: 'RDC-125',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '갈매기표지판 휘도구분',
    code: 'REF',
    values: [
      { code: 'REF000', label: '미분류' },
      { code: 'REF001', label: '고휘도' },
      { code: 'REF002', label: '초고휘도 (전자식 포함)' },
      { code: 'REF999', label: '기타' }
    ]
  },
  {
    id: 'AED',
    refNo: 'RDC-53',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '방지책 종류',
    code: 'AED',
    note: '방호울타리 높이는 고유 높이값만 표기 · 예: 방음벽 아크릴 H:3.0',
    values: [
      { code: 'AED000', label: '미분류' },
      { code: 'AED001', label: '낙석방지' },
      { code: 'AED002', label: '방호' },
      { code: 'AED003', label: '차광' },
      { code: 'AED004', label: '소화' },
      { code: 'AED005', label: '소음방지 (방음벽)' },
      { code: 'AED999', label: '기타' }
    ]
  },
  {
    id: 'SMG',
    refNo: 'RDC-54',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '방호울타리 재질',
    code: 'SMG',
    values: [
      { code: 'SMG000', label: '미분류' },
      { code: 'SMG001', label: '스테인레스' },
      { code: 'SMG002', label: '주철' },
      { code: 'SMG003', label: '알루미늄' },
      { code: 'SMG004', label: '탄소주강' },
      { code: 'SMG005', label: '콘크리트' },
      { code: 'SMG006', label: '강재' },
      { code: 'SMG007', label: '아크릴' },
      { code: 'SMG008', label: '강철' },
      { code: 'SMG009', label: '철조망' },
      { code: 'SMG999', label: '기타' }
    ]
  },
  {
    id: 'MID',
    refNo: 'RDC-56',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '중앙분리대 종류',
    code: 'MID',
    note: '파워봉 개수가 적은 것도 누락 없이 조사 · 야장 예: 중앙분리대, 가드레일, 0.3, H=1.1',
    values: [
      { code: 'MID000', label: '미분류' },
      { code: 'MID001', label: '녹지대' },
      { code: 'MID002', label: '가드레일' },
      { code: 'MID003', label: '파워봉' },
      { code: 'MID004', label: '콘크리트' },
      { code: 'MID999', label: '기타' }
    ]
  },
  {
    id: 'SMT',
    refNo: 'RDC-27 / RDC-55',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '석축/옹벽·터널공 재질',
    code: 'SMT',
    note: '최소높이와 최대높이가 같아도 각각 표기 · 예: 옹벽 철콘, 0.3, 0.5~1.6',
    values: [
      { code: 'SMT000', label: '미분류' },
      { code: 'SMT001', label: '무근콘크리트' },
      { code: 'SMT002', label: '철근콘크리트' },
      { code: 'SMT003', label: '석축' },
      { code: 'SMT004', label: '화강석' },
      { code: 'SMT999', label: '기타' }
    ]
  },
  {
    id: 'TRE',
    refNo: 'RDC-63',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '가로수/수벽 수종',
    code: 'TRE',
    note: '야장: 가로수(수종) 틀유, 덮유, 지유 근원/흉고/지하고/수고 · 수벽은 대략 1m=10EA',
    values: [
      { code: 'TRE000', label: '미분류' },
      { code: 'TRE001', label: '은행나무' },
      { code: 'TRE002', label: '느티나무' },
      { code: 'TRE003', label: '버즘나무' },
      { code: 'TRE004', label: '회화나무' },
      { code: 'TRE005', label: '메타세콰이아' },
      { code: 'TRE006', label: '왕벚나무' },
      { code: 'TRE007', label: '측백나무' },
      { code: 'TRE008', label: '꽃사과' },
      { code: 'TRE009', label: '단풍나무' },
      { code: 'TRE010', label: '무궁화' },
      { code: 'TRE011', label: '해송' },
      { code: 'TRE012', label: '섬잣나무' },
      { code: 'TRE013', label: '홍가시나무' },
      { code: 'TRE014', label: '히말라야시다' },
      { code: 'TRE015', label: '목백합' },
      { code: 'TRE016', label: '목련' },
      { code: 'TRE017', label: '이팝나무' },
      { code: 'TRE018', label: '곰솔' },
      { code: 'TRE019', label: '벽오동' },
      { code: 'TRE020', label: '아카시아' },
      { code: 'TRE021', label: '배롱나무' },
      { code: 'TRE022', label: '후박나무' },
      { code: 'TRE023', label: '소나무' },
      { code: 'TRE024', label: '플라타너스' },
      { code: 'TRE025', label: '팽나무' },
      { code: 'TRE026', label: '연목단' },
      { code: 'TRE027', label: '사철나무' },
      { code: 'TRE028', label: '철쭉' },
      { code: 'TRE029', label: '종려나무' },
      { code: 'TRE030', label: '동백나무' },
      { code: 'TRE031', label: '홍단나무' },
      { code: 'TRE032', label: '청오동' },
      { code: 'TRE033', label: '가시나무' },
      { code: 'TRE034', label: '당단풍(중국단풍)' },
      { code: 'TRE035', label: '먼나무' },
      { code: 'TRE036', label: '복자기나무' },
      { code: 'TRE037', label: '칠엽수' },
      { code: 'TRE038', label: '침엽수' },
      { code: 'TRE039', label: '노르웨이단풍' },
      { code: 'TRE040', label: '노각나무' },
      { code: 'TRE041', label: '상수리나무' },
      { code: 'TRE042', label: '대왕참나무' },
      { code: 'TRE043', label: '스트로브잣나무' },
      { code: 'TRE044', label: '튤립나무' },
      { code: 'TRE999', label: '기타' }
    ]
  },
  {
    id: 'JYP',
    refNo: 'RDC-89',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '점용시설(점) 점용물관리코드',
    code: 'JYP',
    values: [
      { code: 'JYP000', label: '미분류' },
      { code: 'JYP001', label: '공중전화박스' },
      { code: 'JYP002', label: '사설안내표지판' },
      { code: 'JYP003', label: '우체통' },
      { code: 'JYP004', label: '자동판매기' },
      { code: 'JYP005', label: '전주 (지침서: JYP007 공동/008 전력/009 전화/010 보조)' },
      { code: 'JYP006', label: '가판대' },
      { code: 'JYP999', label: '기타' }
    ]
  },
  {
    id: 'CHB',
    refNo: 'RDC-90',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '점용시설 차도보도구분',
    code: 'CHB',
    values: [
      { code: 'CHB000', label: '미분류' },
      { code: 'CHB001', label: '보도' },
      { code: 'CHB002', label: '차도' },
      { code: 'CHB999', label: '기타' }
    ]
  },
  {
    id: 'JYL',
    refNo: 'RDC-91',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '점용시설(선) 점용물구분',
    code: 'JYL',
    values: [
      { code: 'JYL000', label: '미분류' },
      { code: 'JYL001', label: '매설관' },
      { code: 'JYL999', label: '기타' }
    ]
  },
  {
    id: 'JYA',
    refNo: 'RDC-92',
    domain: '도로',
    category: '표지판·조경·안전·점용',
    name: '점용시설(면) 점용물구분',
    code: 'JYA',
    note: '차량진입로는 보행자용 턱낮춤과 구분하여 표기',
    values: [
      { code: 'JYA000', label: '미분류' },
      { code: 'JYA001', label: '주택점용부' },
      { code: 'JYA002', label: '가건물' },
      { code: 'JYA003', label: '차량진입로' },
      { code: 'JYA999', label: '기타' }
    ]
  },

  // ================= 교량·고가·터널·지하차도·육교·교차시설 (RDC) =================
  {
    id: 'SIP',
    refNo: 'RDC-14 / RDC-25 / RDC-28 / RDC-31 / RDC-33 / RDC-42',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '구조물등급',
    code: 'SIP',
    values: [
      { code: 'SIP000', label: '미분류' },
      { code: 'SIP001', label: 'A 등급' },
      { code: 'SIP002', label: 'B 등급' },
      { code: 'SIP003', label: 'C 등급' },
      { code: 'SIP004', label: 'D 등급' },
      { code: 'SIP005', label: 'E 등급' },
      { code: 'SIP999', label: '기타' }
    ]
  },
  {
    id: 'FAC',
    refNo: 'RDC-15 / RDC-26 / RDC-30 / RDC-32 / RDC-34 / RDC-43 / RDC-58',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '구조물 종별',
    code: 'FAC',
    values: [
      { code: 'FAC000', label: '미분류' },
      { code: 'FAC001', label: '1종' },
      { code: 'FAC002', label: '2종' },
      { code: 'FAC003', label: '법정외' },
      { code: 'FAC004', label: '일반' },
      { code: 'FAC999', label: '기타' }
    ]
  },
  {
    id: 'BJL',
    refNo: 'RDC-13 / RDC-41',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '교량·고가도로 종류',
    code: 'BJL',
    values: [
      { code: 'BJL000', label: '미분류' },
      { code: 'BJL001', label: '강교' },
      { code: 'BJL002', label: '철근콘크리트교 (RC교)' },
      { code: 'BJL003', label: '목교' },
      { code: 'BJL004', label: '혼성교' },
      { code: 'BJL005', label: '미가설교' },
      { code: 'BJL999', label: '기타' }
    ]
  },
  {
    id: 'AEA',
    refNo: 'RDC-12',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '교량형태',
    code: 'AEA',
    values: [
      { code: 'AEA000', label: '미분류' },
      { code: 'AEA001', label: '아치형' },
      { code: 'AEA002', label: '외팔보형' },
      { code: 'AEA003', label: '상로교/노선교' },
      { code: 'AEA004', label: '도개교' },
      { code: 'AEA005', label: '부교' },
      { code: 'AEA006', label: '형교' },
      { code: 'AEA007', label: '탑형 현수교' },
      { code: 'AEA008', label: '아치형 현수교' },
      { code: 'AEA009', label: '적교' },
      { code: 'AEA010', label: '선개교/선회교' },
      { code: 'AEA011', label: '승개교' },
      { code: 'AEA012', label: '운반교' },
      { code: 'AEA013', label: '목판교' },
      { code: 'AEA014', label: '세로 빔/들보 다리' },
      { code: 'AEA015', label: '결구교' },
      { code: 'AEA016', label: '미닫이형' },
      { code: 'AEA017', label: '고정형' },
      { code: 'AEA018', label: '인도교' },
      { code: 'AEA019', label: '스라브' },
      { code: 'AEA999', label: '기타' }
    ]
  },
  {
    id: 'DWG',
    refNo: 'RDC-16 / RDC-35 / RDC-44',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '설계하중 (교량·육교·고가)',
    code: 'DWG',
    values: [
      { code: 'DWG000', label: '미분류' },
      { code: 'DWG011', label: 'T6/D6' },
      { code: 'DWG012', label: 'T8/D8' },
      { code: 'DWG013', label: 'T9/D9' },
      { code: 'DWG014', label: 'T12/D12' },
      { code: 'DWG015', label: 'T13/D13' },
      { code: 'DWG022', label: 'DB13.5' },
      { code: 'DWG023', label: 'DB18' },
      { code: 'DWG024', label: 'DB24' },
      { code: 'DWG999', label: '기타' }
    ]
  },
  {
    id: 'UTY',
    refNo: 'RDC-17 / RDC-36 / RDC-45',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '상부구조형식',
    code: 'UTY',
    values: [
      { code: 'UTY000', label: '미분류' },
      { code: 'UTY011', label: 'RC슬래브교' },
      { code: 'UTY012', label: 'RC중공슬래브교' },
      { code: 'UTY013', label: 'RCT형교' },
      { code: 'UTY014', label: '강I형교' },
      { code: 'UTY015', label: 'PC박스형교' },
      { code: 'UTY016', label: '강판형교' },
      { code: 'UTY017', label: '라멘교' },
      { code: 'UTY018', label: '트러스교' },
      { code: 'UTY019', label: '아치교' },
      { code: 'UTY020', label: '사장교' },
      { code: 'UTY021', label: '현수교' },
      { code: 'UTY022', label: '프리플렉스교' },
      { code: 'UTY023', label: 'PCI형교' },
      { code: 'UTY024', label: '목교' },
      { code: 'UTY025', label: 'PC슬래브교' },
      { code: 'UTY026', label: 'PC중공슬래브교' },
      { code: 'UTY027', label: 'RC박스형교' },
      { code: 'UTY028', label: '강박스형교' },
      { code: 'UTY999', label: '기타' }
    ]
  },
  {
    id: 'DNT',
    refNo: 'RDC-18 / RDC-37 / RDC-46',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '하부구조형식',
    code: 'DNT',
    values: [
      { code: 'DNT000', label: '미분류' },
      { code: 'DNT001', label: '목조식' },
      { code: 'DNT002', label: '중력식' },
      { code: 'DNT003', label: '벽식' },
      { code: 'DNT004', label: '구주식' },
      { code: 'DNT005', label: 'T형교각식' },
      { code: 'DNT006', label: '라멘식' },
      { code: 'DNT007', label: '아치식' },
      { code: 'DNT008', label: 'V형교각식' },
      { code: 'DNT009', label: '반중력식' },
      { code: 'DNT999', label: '기타' }
    ]
  },
  {
    id: 'UPM',
    refNo: 'RDC-19 / RDC-47',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '상부공 상판재료',
    code: 'UPM',
    values: [
      { code: 'UPM000', label: '미분류' },
      { code: 'UPM001', label: '현장타설콘크리트바닥판' },
      { code: 'UPM002', label: '현장타설프리스트레스콘크리트바닥판' },
      { code: 'UPM003', label: '프리캐스트바닥판' },
      { code: 'UPM004', label: 'I형격자바닥판' },
      { code: 'UPM005', label: '강상판' },
      { code: 'UPM999', label: '기타' }
    ]
  },
  {
    id: 'HDR',
    refNo: 'RDC-20 / RDC-38 / RDC-48',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '난간재료',
    code: 'HDR',
    values: [
      { code: 'HDR000', label: '미분류' },
      { code: 'HDR001', label: '콘크리트(방호벽)' },
      { code: 'HDR002', label: '강재(강재파이프)' },
      { code: 'HDR003', label: '가드레일' },
      { code: 'HDR004', label: '철제' },
      { code: 'HDR005', label: '알루미늄합금' },
      { code: 'HDR006', label: '스테인레스' },
      { code: 'HDR007', label: '석축' },
      { code: 'HDR999', label: '기타' }
    ]
  },
  {
    id: 'FXT',
    refNo: 'RDC-21 / RDC-49',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '이음장치형식',
    code: 'FXT',
    values: [
      { code: 'FXT000', label: '미분류' },
      { code: 'FXT011', label: '맹죠인트' },
      { code: 'FXT012', label: '절삭죠인트' },
      { code: 'FXT021', label: '줄눈판죠인트' },
      { code: 'FXT022', label: '앵글보강죠인트' },
      { code: 'FXT023', label: '보강강재죠인트' },
      { code: 'FXT031', label: 'Cut off죠인트' },
      { code: 'FXT032', label: 'Coupling죠인트' },
      { code: 'FXT033', label: 'Hama Highway죠인트' },
      { code: 'FXT034', label: 'Rubber Top죠인트' },
      { code: 'FXT041', label: 'Hama Highway죠인트(YS형)' },
      { code: 'FXT042', label: '샌드위치죠인트' },
      { code: 'FXT043', label: 'Transflex죠인트' },
      { code: 'FXT044', label: 'ACE죠인트' },
      { code: 'FXT051', label: '강핑거죠인트' },
      { code: 'FXT052', label: '강겹침죠인트' },
      { code: 'FXT053', label: '마게바(Mageba)죠인트' },
      { code: 'FXT061', label: 'Demag식 죠인트' },
      { code: 'FXT062', label: 'Gai Top 죠인트' },
      { code: 'FXT999', label: '기타' }
    ]
  },
  {
    id: 'KKT_KDB_KDT',
    refNo: 'RDC-22~24 / RDC-50~52 / RDC-148',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '하부공 교각·기초·교대 형식',
    code: 'KKT / KDB / KDT / KAS',
    values: [
      { code: 'KKT001~009', label: '교각: 목조(1)/중력(2)/벽(3)/구주(4)/T형(5)/라멘(6)/아치(7)/V형(8)/반중력(9)' },
      { code: 'KDB001~006', label: '교각기초: 직접(1)/확대(2)/우물통(3)/RC말뚝(4)/PC말뚝(5)/강재말뚝(6)' },
      { code: 'KDT001~007', label: '교대: 중력(1)/반중력(2)/역T형(3)/부벽(4)/구주(5)/라멘(6)/박스(7)' },
      { code: 'KAS001~006', label: '교대기초: 직접(1)/확대(2)/우물통(3)/RC말뚝(4)/PC말뚝(5)/강재말뚝(6)' }
    ]
  },
  {
    id: 'RTR',
    refNo: 'RDC-40',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '교차시설 교차방식',
    code: 'RTR',
    note: '이름이 있는 교차로만 관리 대상',
    values: [
      { code: 'RTR000', label: '미분류' },
      { code: 'RTR001', label: '평면교차' },
      { code: 'RTR002', label: '입체교차' },
      { code: 'RTR999', label: '기타' }
    ]
  },
  {
    id: 'TNS_EMP_PMP',
    refNo: 'RDC-137~144',
    domain: '도로',
    category: '교량·고가·터널·지하·육교',
    name: '터널·지하차도 설비 (변압기·비상전원·수신기)',
    code: 'TNS / EMP / PMP',
    values: [
      { code: 'TNS000~999', label: '변압기: 000미분류 / 001몰더 / 002건식 / 003오일형' },
      { code: 'EMP000~999', label: '비상전원: 000미분류 / 001비상발전기 / 002UPS' },
      { code: 'PMP000~999', label: '복합수신기: 000미분류 / 001 P-TYPE / 002 B형' }
    ]
  },

  // ================= 도로 공사·점용·민원·도면 (RDC) =================
  {
    id: 'ROAD_ADMIN_CODES',
    refNo: 'RDC-104 ~ RDC-118 / RDC-136 / RDC-151',
    domain: '도로',
    category: '도로 대장·점용·민원·사진',
    name: '공사·점용·민원·사진 구분 코드 모음',
    code: 'WRK/CTT/GCN/CNT/DPS/JPK/REC/RPL/PRO',
    values: [
      { code: 'WRK001~003', label: '공사구분: 001신설 / 002보수 / 003신설+보수' },
      { code: 'CTT001~004', label: '계약방법: 001일반 / 002지명 / 003수의 / 004제한(하수)' },
      { code: 'GCN001~003', label: '도급구분: 001단독 / 002 2공동 / 003공동도급' },
      { code: 'CNT001~012', label: '공종: 001건축/002도로/003도장/004전기/005조경/006철물/007철콘/008토공/009토목/010통신/011포장/012하천' },
      { code: 'DPS001~002', label: '도면사진(도로): 001도면 / 002사진' },
      { code: 'JPK001~003', label: '점용허가: 001신규 / 002계속 / 003변경 · 면제(JFC): 001해당없음/002면제' },
      { code: 'REC001~004', label: '점용료수납: 001납기내 / 002납기후 / 003체납 / 004부과대상' },
      { code: 'RPL001~002', label: '민원구분(도로): 001도로보수 / 002표지판' },
      { code: 'PRO001~900', label: '민원처리(도로): 001·100신청접수/200진행/300보류/600중단/900완료' },
      { code: 'OUT001~002', label: '위법행위: 001위법행위발견 / 002위법행위미발견' }
    ]
  },

  // ================= 하수 시설물 및 코드정의서 (SWC) =================
  {
    id: 'SWC_FTR',
    refNo: 'SWC-1',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수 지형지물부호',
    code: 'SWC-1 (SB)',
    values: [
      { code: 'SB001', label: '암거 (PLINE)' },
      { code: 'SB002', label: '개거 (PLINE, 레이어 SB002)' },
      { code: 'SB003', label: '하수연결관' },
      { code: 'SB004', label: '측구 (PLINE, 레이어 SB004)' },
      { code: 'SB100', label: '역사이펀' },
      { code: 'SB101', label: '하수맨홀 (POINT, 레이어 SB101)' },
      { code: 'SB102', label: '물받이' },
      { code: 'SB103', label: '우수토실' },
      { code: 'SB104', label: '토구 (POINT, 레이어 SB104)' },
      { code: 'SB200', label: '하수처리장 (POINT, 레이어 SB200)' },
      { code: 'SB210', label: '하수펌프장' },
      { code: 'SB220', label: '유수지' },
      { code: 'SB300', label: '처리구역 (PLINE, 레이어 SB300)' },
      { code: 'SB301', label: '처리분구' },
      { code: 'SB310', label: '배수구역 (PLINE, 레이어 SB310)' },
      { code: 'SB311', label: '배수분구' },
      { code: 'SB313', label: '배수설비' },
      { code: 'SB410', label: '환기구' },
      { code: 'SB900', label: '하수관거심도' },
      { code: 'SB901', label: '면형암거' },
      { code: 'SB902', label: '면형개거' }
    ]
  },
  {
    id: 'SBA',
    refNo: 'SWC-2',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수관 용도',
    code: 'SBA',
    note: '우수: SBA003(Color=6) / 오수: SBA004(Color=15) / 차집: SBA002(Color=5) / 불탐: SB008(점선)',
    values: [
      { code: 'SBA000', label: '미분류' },
      { code: 'SBA001', label: '합류관' },
      { code: 'SBA002', label: '차집관' },
      { code: 'SBA003', label: '우수관' },
      { code: 'SBA004', label: '오수관' },
      { code: 'SBA999', label: '기타' }
    ]
  },
  {
    id: 'LIT',
    refNo: 'SWC-14',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수관 규모',
    code: 'LIT',
    note: '차집관·우수관 Φ600이상 간선 / 오수관 Φ250이상 간선',
    values: [
      { code: 'LIT000', label: '미분류' },
      { code: 'LIT001', label: '간선' },
      { code: 'LIT002', label: '지선' },
      { code: 'LIT999', label: '기타' }
    ]
  },
  {
    id: 'PST_PIPE',
    refNo: 'SWC-500',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수관 상태',
    code: 'PST',
    values: [
      { code: 'PST000', label: '미분류' },
      { code: 'PST001', label: '탐사불가' },
      { code: 'PST002', label: '폐관' },
      { code: 'PST003', label: '매몰' },
      { code: 'PST004', label: '수몰' },
      { code: 'PST005', label: '불량' },
      { code: 'PST006', label: '정상' },
      { code: 'PST999', label: '기타' }
    ]
  },
  {
    id: 'AEG',
    refNo: 'SWC-3',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '측구 구분',
    code: 'AEG',
    note: '제원표기: 년도/형태/재질/규격/연장 (예: 1999/LO/HP/φ300/L:100) · L, LO, LU, U 4종만 측구 인정',
    values: [
      { code: 'AEG000', label: '미분류' },
      { code: 'AEG001', label: 'U형 측구(복개)' },
      { code: 'AEG002', label: 'U형 측구(미복개)' },
      { code: 'AEG003', label: 'L형 측구' },
      { code: 'AEG004', label: 'O형 측구' },
      { code: 'AEG005', label: 'LU형 측구' },
      { code: 'AEG006', label: 'LO형 측구' },
      { code: 'AEG999', label: '기타' }
    ]
  },
  {
    id: 'MOP_PIPE',
    refNo: 'SWC-4',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수 관재질 (전체)',
    code: 'MOP',
    values: [
      { code: 'MOP000', label: '미분류' },
      { code: 'MOP001', label: '닥타일주철관' },
      { code: 'MOP002', label: '강관' },
      { code: 'MOP003', label: '아연도강관' },
      { code: 'MOP004', label: '경화염화비닐관(PVC)' },
      { code: 'MOP005', label: '폴리에틸렌관(PE)' },
      { code: 'MOP006', label: '스테인레스관' },
      { code: 'MOP007', label: '동관' },
      { code: 'MOP010', label: '회주철관' },
      { code: 'MOP011', label: '연관' },
      { code: 'MOP012', label: '흄관(HP)' },
      { code: 'MOP013', label: '철근콘크리트관(RC)' },
      { code: 'MOP014', label: '파형강관(CSP)' },
      { code: 'MOP015', label: '주철관' },
      { code: 'MOP017', label: '도관' },
      { code: 'MOP018', label: '석축' },
      { code: 'MOP019', label: '도복장강관' },
      { code: 'MOP020', label: '토관' },
      { code: 'MOP028', label: '폴리에틸렌분체라이닝강관' },
      { code: 'MOP030', label: '철근콘크리트박스(RCB)' },
      { code: 'MOP032', label: '후렉시블전선함' },
      { code: 'MOP036', label: '폴리에틸렌피복강관(PCS)' },
      { code: 'MOP040', label: '원심력철근콘크리트' },
      { code: 'MOP041', label: 'FRP' },
      { code: 'MOP042', label: '강재' },
      { code: 'MOP043', label: '옹벽' },
      { code: 'MOP044', label: 'GRP' },
      { code: 'MOP045', label: 'PVCDC' },
      { code: 'MOP046', label: '플륨관' },
      { code: 'MOP047', label: '파형폴리에틸렌관(THP)' },
      { code: 'MOP048', label: '콘크리트관' },
      { code: 'MOP049', label: 'PE이중벽관(PE)' },
      { code: 'MOP050', label: 'PE다중벽관(PE)' },
      { code: 'MOP103', label: 'HI-3P' },
      { code: 'MOP104', label: 'HI-VP' },
      { code: 'MOP999', label: '기타' }
    ]
  },
  {
    id: 'FOR',
    refNo: 'SWC-5',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '구조물 형태 (단면형태)',
    code: 'FOR',
    values: [
      { code: 'FOR000', label: '미분류' },
      { code: 'FOR001', label: '원형' },
      { code: 'FOR002', label: '원추형' },
      { code: 'FOR003', label: '원통형' },
      { code: 'FOR004', label: '구형' },
      { code: 'FOR005', label: '타원형' },
      { code: 'FOR006', label: '난원' },
      { code: 'FOR007', label: '반원형' },
      { code: 'FOR010', label: '피라미드형' },
      { code: 'FOR011', label: '사면체형사' },
      { code: 'FOR012', label: '기둥, 축' },
      { code: 'FOR013', label: '돛대, 활대처럼 둥글고 긴 원재' },
      { code: 'FOR014', label: '아치형' },
      { code: 'FOR015', label: '다중아치형' },
      { code: 'FOR016', label: '돔형' },
      { code: 'FOR017', label: '고형체형' },
      { code: 'FOR020', label: '사각형' },
      { code: 'FOR021', label: '평방형' },
      { code: 'FOR022', label: '다이아몬드형' },
      { code: 'FOR023', label: '사다리꼴' },
      { code: 'FOR024', label: '각형' },
      { code: 'FOR025', label: '마제형관' },
      { code: 'FOR026', label: '태형' },
      { code: 'FOR030', label: 'A형' },
      { code: 'FOR031', label: 'H형' },
      { code: 'FOR032', label: 'I형' },
      { code: 'FOR033', label: 'Y형' },
      { code: 'FOR034', label: 'T형' },
      { code: 'FOR050', label: '불규칙한 형태' },
      { code: 'FOR999', label: '기타' }
    ]
  },
  {
    id: 'SMU',
    refNo: 'SWC-16',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수맨홀 용도',
    code: 'SMU',
    note: '관리번호: 도엽번호(4자리)+일련번호(3자리) · 유수방향 순서 부여',
    values: [
      { code: 'SMU000', label: '미분류' },
      { code: 'SMU001', label: '우수' },
      { code: 'SMU002', label: '오수' },
      { code: 'SMU003', label: '집수' },
      { code: 'SMU004', label: '합류' },
      { code: 'SMU999', label: '기타' }
    ]
  },
  {
    id: 'SOM_CDE',
    refNo: 'SWC-9 + SOM_CDE 설정기준',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '맨홀종류 및 SOM_CDE 규격 기준',
    code: 'SOM (SOM_CDE)',
    note: 'SWC-9 명칭 + 현장규격(원형 직경 D mm / 각형 가로×세로 면적 m²) 매핑 기준',
    values: [
      { code: 'SOM000', label: '미분류 (미조사/불가)' },
      { code: 'SOM001', label: '1호 · 원형 ≤600mm' },
      { code: 'SOM002', label: '2호 · 원형 601~750mm' },
      { code: 'SOM003', label: '3호 · 원형 751~900mm' },
      { code: 'SOM004', label: '4호 · 원형 901~1200mm' },
      { code: 'SOM005', label: '5호 · 원형 1201~1400mm' },
      { code: 'SOM006', label: '6호 · 원형 1401~1500mm' },
      { code: 'SOM007', label: '7호 · 원형 1501~1800mm' },
      { code: 'SOM008', label: '8호 · 원형 1801~2100mm' },
      { code: 'SOM011', label: '특1호 · 각형 ≤1.0m² (1.0×1.0)' },
      { code: 'SOM012', label: '특2호 · 각형 1.001~1.44m² (1.2×1.2)' },
      { code: 'SOM013', label: '특3호 · 각형 1.441~2.25m² (1.5×1.5)' },
      { code: 'SOM014', label: '특4호 · 각형 2.251~3.24m² (1.8×1.8)' },
      { code: 'SOM015', label: '특5호 · 각형 3.241~4.41m² (2.1×2.1)' },
      { code: 'SOM020', label: '구거용맨홀 (맨홀형태 없음)' },
      { code: 'SOM030', label: '부관부착맨홀' },
      { code: 'SOM040', label: '현장타설관거용' },
      { code: 'SOM050', label: '조립식맨홀' },
      { code: 'SOM999', label: '기타 / 규격 초과 (D>2100 또는 면적>4.41m²)' }
    ]
  },
  {
    id: 'SBC',
    refNo: 'SWC-6',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '맨홀 뚜껑재질',
    code: 'SBC',
    values: [
      { code: 'SBC000', label: '미분류' },
      { code: 'SBC001', label: '주철' },
      { code: 'SBC002', label: '철판' },
      { code: 'SBC003', label: '콘크리트' },
      { code: 'SBC004', label: '스틸그레이팅' },
      { code: 'SBC005', label: '인조석' },
      { code: 'SBC999', label: '기타' }
    ]
  },
  {
    id: 'COV',
    refNo: 'SWC-522',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '맨홀·받이 뚜껑형태',
    code: 'COV',
    values: [
      { code: 'COV000', label: '미분류' },
      { code: 'COV001', label: '원형' },
      { code: 'COV002', label: '각형' },
      { code: 'COV999', label: '기타' }
    ]
  },
  {
    id: 'IVT',
    refNo: 'SWC-523',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '맨홀 인버트 유무',
    code: 'IVT',
    values: [
      { code: 'IVT000', label: '미분류' },
      { code: 'IVT001', label: '유' },
      { code: 'IVT002', label: '무' }
    ]
  },
  {
    id: 'LAD',
    refNo: 'SWC-524',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '맨홀 사다리 유무',
    code: 'LAD',
    values: [
      { code: 'LAD000', label: '미분류' },
      { code: 'LAD001', label: '유' },
      { code: 'LAD002', label: '무' }
    ]
  },
  {
    id: 'CST',
    refNo: 'SWC-525',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수맨홀 이상상태',
    code: 'CST',
    values: [
      { code: 'CST000', label: '미분류' },
      { code: 'CST001', label: '정상' },
      { code: 'CST002', label: '매몰' },
      { code: 'CST003', label: '수몰' },
      { code: 'CST004', label: '토사' },
      { code: 'CST005', label: '개폐불가' },
      { code: 'CST006', label: '폐쇄' },
      { code: 'CST999', label: '기타' }
    ]
  },
  {
    id: 'CHK',
    refNo: 'SWC-535',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '하수 조사여부',
    code: 'CHK',
    values: [
      { code: 'CHK001', label: '탐사' },
      { code: 'CHK002', label: '조사' },
      { code: 'CHK003', label: '단순이기' },
      { code: 'CHK004', label: '불탐' },
      { code: 'CHK999', label: '기타' }
    ]
  },
  {
    id: 'SBD',
    refNo: 'SWC-11',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '물받이 받이구분',
    code: 'SBD',
    note: '변실 가로·세로는 최상단 높이 규격 조사, D값(바닥~지반 높이) 및 우수라인 접합위치 표시',
    values: [
      { code: 'SBD000', label: '미분류' },
      { code: 'SBD001', label: '우수' },
      { code: 'SBD002', label: '오수' },
      { code: 'SBD003', label: '집수' },
      { code: 'SBD999', label: '기타' }
    ]
  },
  {
    id: 'MOP_SPOT',
    refNo: 'SWC-18',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '물받이 뚜껑재질',
    code: 'MOP (SWL_SPOT_PS)',
    values: [
      { code: 'MOP000', label: '미분류' },
      { code: 'MOP015', label: '주철' },
      { code: 'MOP039', label: '강재' },
      { code: 'MOP040', label: '콘크리트' },
      { code: 'MOP049', label: '스틸그레이팅 (Steel Grating)' },
      { code: 'MOP050', label: '탄소주강' },
      { code: 'MOP055', label: '인조석' },
      { code: 'MOP056', label: '플라스틱' },
      { code: 'MOP057', label: 'PE' },
      { code: 'MOP999', label: '기타' }
    ]
  },
  {
    id: 'VMT',
    refNo: 'SWC-526',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '토구 용도',
    code: 'VMT',
    note: '토구: 관종, 관경, 토구 관상고(D값), 표고, 방류천명 조사 · 레이어 SB104 / 관리번호 SB778',
    values: [
      { code: 'VMT000', label: '미분류' },
      { code: 'VMT001', label: '우수' },
      { code: 'VMT002', label: '오수' },
      { code: 'VMT003', label: '합류' }
    ]
  },
  {
    id: 'MAH',
    refNo: 'SWC-521',
    domain: '하수',
    category: '하수관거·측구·맨홀·받이',
    name: '우수토실 맨홀존재여부',
    code: 'MAH',
    note: '우수토실: 위치, 형태, 원류턱높이, 맨홀존재여부 조사',
    values: [
      { code: 'MAH000', label: '미분류' },
      { code: 'MAH001', label: '유' },
      { code: 'MAH002', label: '무' },
      { code: 'MAH999', label: '기타' }
    ]
  },

  // ================= 하수 펌프장·유수지·처리·변류·배수설비·공사 (SWC) =================
  {
    id: 'SBE',
    refNo: 'SWC-7',
    domain: '하수',
    category: '하수 펌프장·유수지·처리·배수설비',
    name: '펌프장 용도',
    code: 'SBE',
    values: [
      { code: 'SBE000', label: '미분류' },
      { code: 'SBE001', label: '배수펌프장' },
      { code: 'SBE002', label: '중계펌프장' },
      { code: 'SBE003', label: '처리장내펌프장' },
      { code: 'SBE999', label: '기타' }
    ]
  },
  {
    id: 'SBS',
    refNo: 'SWC-8',
    domain: '하수',
    category: '하수 펌프장·유수지·처리·배수설비',
    name: '유수지 형태',
    code: 'SBS',
    values: [
      { code: 'SBS000', label: '미분류' },
      { code: 'SBS010', label: '자연유하식' },
      { code: 'SBS020', label: '수문식' },
      { code: 'SBS030', label: '펌프배출식' },
      { code: 'SBS999', label: '기타' }
    ]
  },
  {
    id: 'MOF',
    refNo: 'SWC-17 / SWC-537',
    domain: '하수',
    category: '하수 펌프장·유수지·처리·배수설비',
    name: '환기구·변류 형식',
    code: 'MOF',
    values: [
      { code: 'MOF000', label: '미분류' },
      { code: 'MOF001', label: '베르누이식' },
      { code: 'MOF002', label: '원심력식' },
      { code: 'MOF100', label: '월트만식' },
      { code: 'MOF101', label: '삽입식' },
      { code: 'MOF102', label: '벤츄리분류관식' },
      { code: 'MOF103', label: '부관부연결식' },
      { code: 'MOF104', label: '초음파식' },
      { code: 'MOF105', label: '익차형' },
      { code: 'MOF106', label: '전자유량계' },
      { code: 'MOF107', label: '단갑식(익차형)' },
      { code: 'MOF108', label: '복갑식(익차형)' },
      { code: 'MOF200', label: '지상단구' },
      { code: 'MOF201', label: '지상쌍구' },
      { code: 'MOF202', label: '지하단구' },
      { code: 'MOF203', label: '지하쌍구' },
      { code: 'MOF300', label: 'BV(Butterfly식)' },
      { code: 'MOF301', label: 'GV(Gate식)' },
      { code: 'MOF302', label: 'SV(Sluice식)' },
      { code: 'MOF303', label: 'SG(Sluice Gate식)' },
      { code: 'MOF304', label: 'SC(Saing 직폐식)' },
      { code: 'MOF305', label: 'PC(완폐식)' },
      { code: 'MOF306', label: 'SS(단구)' },
      { code: 'MOF307', label: 'DA(쌍구)' },
      { code: 'MOF308', label: 'QS(급속단구)' },
      { code: 'MOF309', label: 'QD(급속쌍구)' },
      { code: 'MOF310', label: 'PR(피스톤식)' },
      { code: 'MOF311', label: 'DR(다이어램프식)' },
      { code: 'MOF312', label: 'BR(벨로우즈식)' },
      { code: 'MOF313', label: 'LS(지렛대식)' },
      { code: 'MOF314', label: 'WS(추식)' },
      { code: 'MOF315', label: 'SS(스프링식)' },
      { code: 'MOF400', label: '개착식' },
      { code: 'MOF401', label: '터널식' },
      { code: 'MOF402', label: '압입형' },
      { code: 'MOF403', label: '고정식' },
      { code: 'MOF404', label: '부동식' },
      { code: 'MOF900', label: '고감도터빈식 (SWC-537)' },
      { code: 'MOF999', label: '기타' }
    ]
  },
  {
    id: 'VALVE_MTH_OFF',
    refNo: 'SWC-538 / SWC-539 / SWC-540',
    domain: '상수',
    category: '하수 펌프장·유수지·처리·배수설비',
    name: '변류재질·제수변구동방법·개폐여부',
    code: 'MOP / MTH / OFF',
    values: [
      { code: 'MOP023', label: '변류재질: 고무몰딩' },
      { code: 'MOP100', label: '변류재질: 주철' },
      { code: 'MOP101', label: '변류재질: 청동' },
      { code: 'MOP040', label: '변류재질: 스텐레스' },
      { code: 'MTH001 / MTH002', label: '구동방법: 001자동 / 002수동' },
      { code: 'OFF001 / OFF002', label: '개폐여부: 001개 / 002폐' }
    ]
  },
  {
    id: 'SWC_TREAT_ADMIN',
    refNo: 'SWC-12,13,15,508~536',
    domain: '하수',
    category: '하수 펌프장·유수지·처리·배수설비',
    name: '개통·처리방식·배수설비·보수·민원 코드 모음',
    code: 'SOO/SBB/SBI/ESP/CNN/REH/REP/APS',
    values: [
      { code: 'SOO001~015', label: '개통: 001운영/002가끔/003임시/004대리/005시험/010계획/011건설/012보존/013닫힘/014폐지/015파괴' },
      { code: 'SBB010~090', label: '처리방식: 010활성슬러지/020장기포기/030회전원판/040산화구/050 SBR/060 AO/070 P/L/080 VIP/090 PID' },
      { code: 'BRC001~002', label: '하수처리구분: 001분류식 / 002합류식' },
      { code: 'USE001~005', label: '용도지역: 001상업/002주거/003준공업/004공업/005녹지' },
      { code: 'SBI001~105', label: '업종: 001일반/002산업/003공공/004공중/005일시/100가정/101~102영업/103~104욕탕/105공단' },
      { code: 'ESP000~003', label: '배수설비목적: 000생활오수 / 001산업폐수 / 002축산폐수방류 / 003기타우수' },
      { code: 'MOP051~054', label: '배수설비재질: 051염화비닐 / 015주철 / 012흄 / 052 PC / 053도기 / 054기타THP' },
      { code: 'CNN000~002', label: '접속방법: 000기계뚫기 / 001인력뚫기 / 002맨홀접속' },
      { code: 'REH000~002', label: '복구방법: 000원상복구 / 001부분복구 / 002일시복구' },
      { code: 'SBJ001~028', label: '보수원인: 001부실/002타공사/003유속내압/004외압/006~008민원/010~012누수/013노후/015~025확장·계획/026동파/027내부/028외부' },
      { code: 'REP001~008', label: '보수구분: 001신설/002교체/003갱생세척/004통합/005이설/006철거/007수리/008누수복구' },
      { code: 'APS001~006', label: '하수민원: 001신증설 / 002준설 / 003복개 / 004침수 / 005교체 / 006정비' },
      { code: 'PRW000~039', label: '처리공정: 000유입수~007방류수 / 010유입수로·011침사지·019~021 1차침전지·022~024활성오니·025~027 2차침전지' }
    ]
  },

  // ================= 지하시설물 재질약어 & 제원표기 & 구형 측량코드 =================
  {
    id: 'MAT_ABBR',
    refNo: '2013 하수작업지침서 p.30',
    domain: '공통',
    category: '제원표기·재질약어·약식측량코드',
    name: '지하시설물 재질약어표 (관로제원 라벨용)',
    code: '제원약어 (pip_lbl)',
    note: '표기: 설치년도/관재질약어/Ø구경(또는 □가로X세로)/L연장/D평균심도 · 예: 2000/HP/φ450/L65.3/D1.4 (5.0m 이하는 L1만)',
    values: [
      { code: 'H.P', label: 'Hume Pipe (흄관 · 상하수/통신/전기)' },
      { code: 'C.P', label: 'Concrete Pipe (콘크리트 무근 · 하수)' },
      { code: 'E.P', label: 'Earthen ware pipe (토관·오지관 · 전분야)' },
      { code: 'P.V.C', label: 'PolyVinyl Chloride (경화염화비닐 · 상하수)' },
      { code: 'R.C.B', label: 'Reinforced Concrete Box (철근콘크리트박스 · 전분야)' },
      { code: 'C.I.P', label: 'Cast Iron Pipe (회주철관 · 상수)' },
      { code: 'C.P.E', label: 'Corrugated PE Pipe (파형합성수지관 · 전기/통신)' },
      { code: 'S.P', label: '강관 (상수/가스/통신/전기)' },
      { code: 'G.S', label: 'Galvanized Steel (아연도금 강관 · 상수/가스)' },
      { code: 'P.E', label: 'Polyethylene Pipe (폴리에틸렌 · 전분야)' },
      { code: 'P.E.P', label: '폴리에틸렌분체라이닝강관 (상수/가스/통신)' },
      { code: 'S.S.P', label: 'Stainless Steel Pipe (스테인레스관 · 상수)' },
      { code: 'C.O.P', label: 'Copper Pipe (동관 · 상수)' },
      { code: 'D.C.I.P', label: 'Ductile Cast Iron Pipe (닥타일주철관 · 상수)' },
      { code: 'L.P', label: 'Lead Pipe (연관 · 전기/상수)' },
      { code: 'F.P', label: 'Flexible Pipe / 후렉시블 (유연관·전선관 · 전기/상수)' },
      { code: 'C.I', label: '주철관 (상수)' },
      { code: 'P.L.P', label: '폴리에틸렌피복강관 (상수/가스/통신)' },
      { code: 'D.T.C', label: '닥타일라이닝관 (상수)' },
      { code: 'T.H.P', label: '파형폴리에틸렌관 (하수)' },
      { code: 'E.L.P', label: '파형강관 (하수/전기)' }
    ]
  },
  {
    id: 'LEGACY_SURVEY_2013',
    refNo: '2013 하수 p.32 / 2015 도로 p.80',
    domain: '공통',
    category: '제원표기·재질약어·약식측량코드',
    name: '구형/약식 현장 측량코드 (참고용)',
    code: 'D·B·G·MM / DA~D7 / HM~HH / SM~SS',
    note: '2015 도로 약식코드 및 2013 하수/상수 심볼삽입 LISP용 구코드',
    values: [
      { code: 'D / B / G / MM', label: '도로(D) · 보차도(B) · 가로등(G) · 맨홀(MM)' },
      { code: 'S / J / W / R / N', label: '신호(S) · 중앙분리(J) · 옹벽(W) · 난간(R) · 가로수(N)' },
      { code: 'GM / SM / C / E / P / M / K', label: '가제(GM) · 신제(SM) · 체주(C) · 전주(E) · 표지(P) · 반사경(M) · 기타(K)' },
      { code: 'DA~DZ, D3~D7', label: '2013 도로심볼: 원표(DA)~지시(DZ), 신호(D3), 신제(D4), CCTV(D5), 무인(D6), 감지기(D7)' },
      { code: 'HM,HF,HK,HD,HE,HJ,HA,HB,HC,HI,HH', label: '2013 하수심볼: 맨홀(HM)/측구(HF)/토구(HK)/우받(HD)/오받(HE)/집수(HJ)/사이펀(HA)/환기(HB)/토실(HC)/탐사(HI)/기타(HH)' },
      { code: 'SM~SS', label: '2013 상수심볼: 맨홀(SM)/제수(SB)/지수(SC)/소화(SD)/유량(SE)/수압(SF)/급수탑(SH)/이토(SG)/배기(SN)/감압(SO)/안전(SP)/탐사(SA)' }
    ]
  }
];

export const SURVEY_FIELD_ITEM_MAP = new Map<string, SurveyFieldItem>(
  SURVEY_FIELD_ITEMS.map(item => [item.id, item])
);

export const SURVEY_FIELD_CATEGORIES: string[] = Array.from(
  new Set(SURVEY_FIELD_ITEMS.map(item => item.category))
);
