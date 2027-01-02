import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  ExternalLink,
  Filter,
  Layers,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  SURVEY_CODE_MAPPINGS,
  SURVEY_FIELD_CATEGORIES,
  SURVEY_FIELD_ITEM_MAP,
  SURVEY_FIELD_ITEMS,
  SURVEY_LAYER_CATEGORIES,
  SURVEY_LAYER_ENTRIES,
  SURVEY_MAPPING_GEOMETRIES,
  SURVEY_MAPPING_GROUPS,
  type SurveyCodeMappingRow,
  type SurveyDomain,
  type SurveyFieldItem,
  type SurveyGeometryType,
  type SurveyLayerCategory,
  type SurveyLayerEntry,
} from '../utils/surveyCodeGuideData';

type GuideTab = 'mapping' | 'dictionary' | 'layers';
type MappingDomainFilter = '전체' | '도로' | '상수' | '하수';
type DictionaryDomainFilter = '전체' | SurveyDomain;
type LayerCategoryFilter = '전체' | SurveyLayerCategory;

type MappingSortKey = 'sectionOrder' | 'group' | 'facilityName' | 'surveyCode' | 'uisLayer';
type LayerSortKey = 'default' | 'subGroup' | 'code' | 'name' | 'standardCode';
type SortDirection = 'asc' | 'desc';

type ActivePopover = 'map-group' | 'map-geometry' | 'layer-subgroup' | null;

const MAPPING_DOMAINS: MappingDomainFilter[] = ['전체', '도로', '상수', '하수'];
const DICTIONARY_DOMAINS: DictionaryDomainFilter[] = ['전체', '도로', '하수', '상수', '공통'];

interface ExcelFilterPopoverProps {
  title: string;
  options: readonly string[];
  selectedValues: string[];
  onChange: (next: string[]) => void;
  onClose: () => void;
}

const ExcelFilterPopover: React.FC<ExcelFilterPopoverProps> = ({
  title,
  options,
  selectedValues,
  onChange,
  onClose,
}) => {
  const [filterSearch, setFilterSearch] = useState('');

  const filteredOptions = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, filterSearch]);

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  const toggleOption = (val: string) => {
    if (selectedSet.has(val)) {
      onChange(selectedValues.filter((v) => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  return (
    <div
      data-excel-popover="true"
      className="absolute left-0 top-full z-40 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-2.5 text-left shadow-lg"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="text-xs font-semibold text-slate-800">{title} 필터</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="필터 닫기"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {options.length > 6 && (
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            placeholder="항목 검색..."
            className="w-full rounded border border-slate-200 bg-slate-50 py-1 pl-7 pr-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
          />
        </div>
      )}

      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => onChange([...options])}
          className="whitespace-nowrap shrink-0 font-medium text-blue-600 hover:text-blue-700"
        >
          전체 선택
        </button>
        <span className="font-mono tabular-nums text-slate-400">
          {selectedValues.length}/{options.length}
        </span>
        <button
          type="button"
          onClick={() => onChange([])}
          className="whitespace-nowrap shrink-0 font-medium text-slate-500 hover:text-slate-800"
        >
          전체 해제
        </button>
      </div>

      <div className="max-h-52 space-y-0.5 overflow-y-auto pr-1">
        {filteredOptions.length === 0 ? (
          <div className="py-3 text-center text-xs text-slate-400">일치하는 항목 없음</div>
        ) : (
          filteredOptions.map((opt) => {
            const checked = selectedSet.has(opt);
            return (
              <label
                key={opt}
                className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleOption(opt)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-0"
                />
                <span className="truncate">{opt}</span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
};

export const SurveyCodeGuideModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('mapping');

  // Shared clipboard feedback
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Active Excel filter popover
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);

  // Tab 1: Mapping state
  const [mapSearch, setMapSearch] = useState('');
  const [mapDomain, setMapDomain] = useState<MappingDomainFilter>('전체');
  const [selectedGroups, setSelectedGroups] = useState<string[]>(() => [...SURVEY_MAPPING_GROUPS]);
  const [selectedGeometries, setSelectedGeometries] = useState<SurveyGeometryType[]>(() => [
    ...SURVEY_MAPPING_GEOMETRIES,
  ]);
  const [mapSortKey, setMapSortKey] = useState<MappingSortKey>('sectionOrder');
  const [mapSortDir, setMapSortDir] = useState<SortDirection>('asc');
  const [expandedMapIds, setExpandedMapIds] = useState<Set<string>>(() => new Set());

  // Tab 2: Dictionary state
  const [dictSearch, setDictSearch] = useState('');
  const [dictDomain, setDictDomain] = useState<DictionaryDomainFilter>('전체');
  const [dictCategory, setDictCategory] = useState<string>('전체');
  const [expandedDictIds, setExpandedDictIds] = useState<Set<string>>(() => new Set());
  const [focusedFieldId, setFocusedFieldId] = useState<string | null>(null);

  // Tab 3: Layers & DB Table state
  const [layerSearch, setLayerSearch] = useState('');
  const [layerCategory, setLayerCategory] = useState<LayerCategoryFilter>('전체');
  const [selectedSubGroups, setSelectedSubGroups] = useState<string[] | null>(null);
  const [layerSortKey, setLayerSortKey] = useState<LayerSortKey>('default');
  const [layerSortDir, setLayerSortDir] = useState<SortDirection>('asc');

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const handleCopy = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(clean).catch(() => {});
    }
    setCopiedValue(clean);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedValue(null);
      copyTimerRef.current = null;
    }, 1800);
  };

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Keyboard Esc & outside-click popover handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activePopover !== null) {
          setActivePopover(null);
        } else {
          onClose();
        }
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        activePopover !== null &&
        target &&
        !target.closest('[data-excel-popover="true"]') &&
        !target.closest('[data-excel-trigger="true"]')
      ) {
        setActivePopover(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [activePopover, onClose]);

  const switchTab = (tab: GuideTab) => {
    setActiveTab(tab);
    setActivePopover(null);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  // === Tab 1: Mapping derived data ===
  const mapDomainCounts = useMemo(() => {
    const counts: Record<MappingDomainFilter, number> = {
      전체: SURVEY_CODE_MAPPINGS.length,
      도로: 0,
      상수: 0,
      하수: 0,
    };
    for (const row of SURVEY_CODE_MAPPINGS) {
      counts[row.domain] += 1;
    }
    return counts;
  }, []);

  const filteredMappings = useMemo(() => {
    const q = mapSearch.trim().toLowerCase();
    const groupSet = new Set(selectedGroups);
    const geomSet = new Set(selectedGeometries);

    const list = SURVEY_CODE_MAPPINGS.filter((row) => {
      if (mapDomain !== '전체' && row.domain !== mapDomain) return false;
      if (!groupSet.has(row.group)) return false;
      if (!geomSet.has(row.geometry)) return false;
      if (!q) return true;
      return (
        row.facilityName.toLowerCase().includes(q) ||
        row.surveyCode.toLowerCase().includes(q) ||
        row.uisLayer.toLowerCase().includes(q) ||
        row.standardCode.toLowerCase().includes(q) ||
        row.dbTable.toLowerCase().includes(q) ||
        row.group.toLowerCase().includes(q) ||
        row.requiredItemsText.toLowerCase().includes(q) ||
        (row.fieldNoteFormat && row.fieldNoteFormat.toLowerCase().includes(q)) ||
        (row.cautionNote && row.cautionNote.toLowerCase().includes(q)) ||
        (row.legacy2013Code && row.legacy2013Code.toLowerCase().includes(q))
      );
    });

    const dir = mapSortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (mapSortKey === 'sectionOrder') {
        return (a.sectionOrder - b.sectionOrder) * dir;
      }
      return a[mapSortKey].localeCompare(b[mapSortKey], 'ko') * dir;
    });
  }, [mapSearch, mapDomain, selectedGroups, selectedGeometries, mapSortKey, mapSortDir]);

  const isMapFiltered =
    mapSearch.trim().length > 0 ||
    mapDomain !== '전체' ||
    selectedGroups.length !== SURVEY_MAPPING_GROUPS.length ||
    selectedGeometries.length !== SURVEY_MAPPING_GEOMETRIES.length ||
    mapSortKey !== 'sectionOrder' ||
    mapSortDir !== 'asc';

  const resetMapFilters = () => {
    setMapSearch('');
    setMapDomain('전체');
    setSelectedGroups([...SURVEY_MAPPING_GROUPS]);
    setSelectedGeometries([...SURVEY_MAPPING_GEOMETRIES]);
    setMapSortKey('sectionOrder');
    setMapSortDir('asc');
    setActivePopover(null);
  };

  const toggleMapSort = (key: MappingSortKey) => {
    if (mapSortKey === key) {
      setMapSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setMapSortKey(key);
      setMapSortDir('asc');
    }
  };

  const toggleMapRow = (id: string) => {
    setExpandedMapIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const areAllMapRowsExpanded =
    filteredMappings.length > 0 && filteredMappings.every((r) => expandedMapIds.has(r.id));

  const toggleExpandAllMap = () => {
    if (areAllMapRowsExpanded) {
      setExpandedMapIds(new Set());
    } else {
      setExpandedMapIds(new Set(filteredMappings.map((r) => r.id)));
    }
  };

  const jumpToFieldItem = (fieldId: string) => {
    setFocusedFieldId(fieldId);
    setDictSearch('');
    setDictDomain('전체');
    setDictCategory('전체');
    setExpandedDictIds((prev) => new Set(prev).add(fieldId));
    switchTab('dictionary');
  };

  // === Tab 2: Dictionary derived data ===
  const dictDomainCounts = useMemo(() => {
    const counts: Record<DictionaryDomainFilter, number> = {
      전체: SURVEY_FIELD_ITEMS.length,
      도로: 0,
      하수: 0,
      상수: 0,
      공통: 0,
    };
    for (const item of SURVEY_FIELD_ITEMS) {
      counts[item.domain] += 1;
    }
    return counts;
  }, []);

  const focusedFieldItem: SurveyFieldItem | undefined = focusedFieldId
    ? SURVEY_FIELD_ITEM_MAP.get(focusedFieldId)
    : undefined;

  const filteredFieldItems = useMemo(() => {
    if (focusedFieldId && !dictSearch.trim() && dictDomain === '전체' && dictCategory === '전체') {
      const focused = SURVEY_FIELD_ITEM_MAP.get(focusedFieldId);
      if (focused) return [focused];
    }
    const q = dictSearch.trim().toLowerCase();
    return SURVEY_FIELD_ITEMS.filter((item) => {
      if (dictDomain !== '전체' && item.domain !== dictDomain) return false;
      if (dictCategory !== '전체' && item.category !== dictCategory) return false;
      if (!q) return true;
      if (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.refNo && item.refNo.toLowerCase().includes(q)) ||
        (item.note && item.note.toLowerCase().includes(q))
      ) {
        return true;
      }
      return item.values.some(
        (v) => v.code.toLowerCase().includes(q) || v.label.toLowerCase().includes(q)
      );
    });
  }, [focusedFieldId, dictSearch, dictDomain, dictCategory]);

  const isDictFiltered =
    dictSearch.trim().length > 0 ||
    dictDomain !== '전체' ||
    dictCategory !== '전체' ||
    focusedFieldId !== null;

  const resetDictFilters = () => {
    setFocusedFieldId(null);
    setDictSearch('');
    setDictDomain('전체');
    setDictCategory('전체');
  };

  const toggleDictRow = (id: string) => {
    setExpandedDictIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const areAllDictExpanded =
    filteredFieldItems.length > 0 && filteredFieldItems.every((i) => expandedDictIds.has(i.id));

  const toggleExpandAllDict = () => {
    if (areAllDictExpanded) {
      setExpandedDictIds(new Set());
    } else {
      setExpandedDictIds(new Set(filteredFieldItems.map((i) => i.id)));
    }
  };

  // === Tab 3: Layers & DB Table derived data ===
  const layerCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 전체: SURVEY_LAYER_ENTRIES.length };
    for (const cat of SURVEY_LAYER_CATEGORIES) counts[cat] = 0;
    for (const entry of SURVEY_LAYER_ENTRIES) {
      counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const availableSubGroups = useMemo(() => {
    const set = new Set<string>();
    for (const entry of SURVEY_LAYER_ENTRIES) {
      if (layerCategory === '전체' || entry.category === layerCategory) {
        set.add(entry.subGroup);
      }
    }
    return Array.from(set);
  }, [layerCategory]);

  const activeSubGroupFilter = useMemo(() => {
    if (selectedSubGroups === null) return availableSubGroups;
    const valid = new Set(availableSubGroups);
    return selectedSubGroups.filter((sg) => valid.has(sg));
  }, [selectedSubGroups, availableSubGroups]);

  const filteredLayerEntries = useMemo(() => {
    const q = layerSearch.trim().toLowerCase();
    const sgSet = new Set(activeSubGroupFilter);

    const list = SURVEY_LAYER_ENTRIES.filter((entry) => {
      if (layerCategory !== '전체' && entry.category !== layerCategory) return false;
      if (!sgSet.has(entry.subGroup)) return false;
      if (!q) return true;
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.name.toLowerCase().includes(q) ||
        entry.subGroup.toLowerCase().includes(q) ||
        (entry.standardCode && entry.standardCode.toLowerCase().includes(q)) ||
        (entry.legacyCode && entry.legacyCode.toLowerCase().includes(q)) ||
        (entry.tableId && entry.tableId.toLowerCase().includes(q)) ||
        (entry.note && entry.note.toLowerCase().includes(q)) ||
        (entry.geometryOrType && entry.geometryOrType.toLowerCase().includes(q))
      );
    });

    if (layerSortKey === 'default') {
      return layerSortDir === 'asc' ? list : [...list].reverse();
    }
    const dir = layerSortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av =
        layerSortKey === 'standardCode' ? a.standardCode || a.legacyCode || '' : a[layerSortKey];
      const bv =
        layerSortKey === 'standardCode' ? b.standardCode || b.legacyCode || '' : b[layerSortKey];
      return av.localeCompare(bv, 'ko') * dir;
    });
  }, [layerSearch, layerCategory, activeSubGroupFilter, layerSortKey, layerSortDir]);

  const isLayerFiltered =
    layerSearch.trim().length > 0 ||
    layerCategory !== '전체' ||
    selectedSubGroups !== null ||
    layerSortKey !== 'default' ||
    layerSortDir !== 'asc';

  const resetLayerFilters = () => {
    setLayerSearch('');
    setLayerCategory('전체');
    setSelectedSubGroups(null);
    setLayerSortKey('default');
    setLayerSortDir('asc');
    setActivePopover(null);
  };

  const toggleLayerSort = (key: LayerSortKey) => {
    if (layerSortKey === key) {
      setLayerSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setLayerSortKey(key);
      setLayerSortDir('asc');
    }
  };

  const renderSortIcon = (active: boolean, dir: SortDirection) => {
    if (!active) return <ArrowUpDown className="h-3 w-3 text-slate-400" />;
    return dir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-slate-900" />
    ) : (
      <ArrowDown className="h-3 w-3 text-slate-900" />
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="UIS 측량·조사코드 및 정위치 레퍼런스"
    >
      <div
        className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 shrink-0 text-slate-700" />
              <h2 className="truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                UIS 측량·조사코드 및 정위치 레퍼런스
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              양산시 도로·상수·하수 지침서, 1/1000 표준코드, 코드정의서 기반 통합 조회
            </p>
          </div>

          <div className="flex items-center gap-2">
            {copiedValue && (
              <div className="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono">{copiedValue}</span>
                <span className="whitespace-nowrap">복사됨</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              <span>닫기</span>
            </button>
          </div>
        </header>

        {/* Primary Navigation Tabs */}
        <nav className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 pt-2 sm:px-5">
          <button
            type="button"
            onClick={() => switchTab('mapping')}
            className={`flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'mapping'
                ? 'border-slate-900 bg-white text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>측량코드 매핑표</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {SURVEY_CODE_MAPPINGS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('dictionary')}
            className={`flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'dictionary'
                ? 'border-slate-900 bg-white text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>조사항목 코드사전</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {SURVEY_FIELD_ITEMS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('layers')}
            className={`flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'layers'
                ? 'border-slate-900 bg-white text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>정위치·표준코드·DB테이블</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {SURVEY_LAYER_ENTRIES.length}
            </span>
          </button>
        </nav>

        {/* TAB 1: MAPPING */}
        {activeTab === 'mapping' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={mapSearch}
                    onChange={(e) => setMapSearch(e.target.value)}
                    placeholder="시설물명, 측량코드, UIS 레이어, 표준코드, 조사항목..."
                    className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                  {mapSearch && (
                    <button
                      type="button"
                      onClick={() => setMapSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label="검색어 지우기"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {MAPPING_DOMAINS.map((dom) => {
                    const active = mapDomain === dom;
                    return (
                      <button
                        key={dom}
                        type="button"
                        onClick={() => setMapDomain(dom)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {dom}{' '}
                        <span
                          className={`font-mono tabular-nums ${
                            active ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {mapDomainCounts[dom]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {filteredMappings.length}/{SURVEY_CODE_MAPPINGS.length}건
                </span>
                <button
                  type="button"
                  onClick={toggleExpandAllMap}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                >
                  {areAllMapRowsExpanded ? '전체 접기' : '전체 펼치기'}
                </button>
                {isMapFiltered && (
                  <button
                    type="button"
                    onClick={resetMapFilters}
                    className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>초기화</span>
                  </button>
                )}
              </div>
            </div>

            {/* Results Scroll Area */}
            <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto bg-white">
              {filteredMappings.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    검색 및 필터 조건에 맞는 시설물이 없습니다.
                  </p>
                  <button
                    type="button"
                    onClick={resetMapFilters}
                    className="mt-3 flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>필터 초기화</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="w-10 px-3 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleMapSort('sectionOrder')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>No</span>
                              {renderSortIcon(mapSortKey === 'sectionOrder', mapSortDir)}
                            </button>
                          </th>
                          <th className="w-14 px-2 py-2.5 font-semibold">분야</th>
                          <th className="relative w-32 px-2 py-2.5 font-semibold">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleMapSort('group')}
                                className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                              >
                                <span>분류</span>
                                {renderSortIcon(mapSortKey === 'group', mapSortDir)}
                              </button>
                              <button
                                type="button"
                                data-excel-trigger="true"
                                onClick={() =>
                                  setActivePopover((p) => (p === 'map-group' ? null : 'map-group'))
                                }
                                className={`rounded p-0.5 hover:bg-slate-200 ${
                                  selectedGroups.length !== SURVEY_MAPPING_GROUPS.length
                                    ? 'text-blue-600'
                                    : 'text-slate-400'
                                }`}
                                aria-label="분류 필터"
                              >
                                <Filter className="h-3 w-3" />
                              </button>
                            </div>
                            {activePopover === 'map-group' && (
                              <ExcelFilterPopover
                                title="분류"
                                options={SURVEY_MAPPING_GROUPS}
                                selectedValues={selectedGroups}
                                onChange={setSelectedGroups}
                                onClose={() => setActivePopover(null)}
                              />
                            )}
                          </th>
                          <th className="w-40 px-2 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleMapSort('facilityName')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>시설물명</span>
                              {renderSortIcon(mapSortKey === 'facilityName', mapSortDir)}
                            </button>
                          </th>
                          <th className="w-24 px-2 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleMapSort('surveyCode')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>측량코드</span>
                              {renderSortIcon(mapSortKey === 'surveyCode', mapSortDir)}
                            </button>
                          </th>
                          <th className="relative w-16 px-2 py-2.5 font-semibold">
                            <div className="flex items-center gap-1">
                              <span>형태</span>
                              <button
                                type="button"
                                data-excel-trigger="true"
                                onClick={() =>
                                  setActivePopover((p) =>
                                    p === 'map-geometry' ? null : 'map-geometry'
                                  )
                                }
                                className={`rounded p-0.5 hover:bg-slate-200 ${
                                  selectedGeometries.length !== SURVEY_MAPPING_GEOMETRIES.length
                                    ? 'text-blue-600'
                                    : 'text-slate-400'
                                }`}
                                aria-label="형태 필터"
                              >
                                <Filter className="h-3 w-3" />
                              </button>
                            </div>
                            {activePopover === 'map-geometry' && (
                              <ExcelFilterPopover
                                title="형태"
                                options={SURVEY_MAPPING_GEOMETRIES}
                                selectedValues={selectedGeometries}
                                onChange={(vals) =>
                                  setSelectedGeometries(vals as SurveyGeometryType[])
                                }
                                onClose={() => setActivePopover(null)}
                              />
                            )}
                          </th>
                          <th className="w-40 px-2 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleMapSort('uisLayer')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>UIS 정위치 레이어</span>
                              {renderSortIcon(mapSortKey === 'uisLayer', mapSortDir)}
                            </button>
                          </th>
                          <th className="px-2 py-2.5 font-semibold">필수 조사항목</th>
                          <th className="w-10 px-2 py-2.5 text-center font-semibold">상세</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredMappings.map((row: SurveyCodeMappingRow) => {
                          const expanded = expandedMapIds.has(row.id);
                          return (
                            <React.Fragment key={row.id}>
                              <tr
                                onClick={() => toggleMapRow(row.id)}
                                className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                                  expanded ? 'bg-slate-50/70' : 'bg-white'
                                }`}
                              >
                                <td className="px-3 py-2 font-mono tabular-nums text-slate-400">
                                  {row.sectionOrder}
                                </td>
                                <td className="px-2 py-2 font-medium text-slate-700 whitespace-nowrap">
                                  {row.domain}
                                </td>
                                <td className="px-2 py-2 text-slate-600">{row.group}</td>
                                <td className="px-2 py-2 font-semibold text-slate-900">
                                  {row.facilityName}
                                </td>
                                <td
                                  className="px-2 py-2"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(row.surveyCode)}
                                    title="측량코드 복사"
                                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800 hover:border-slate-300 hover:bg-slate-100"
                                  >
                                    <span>{row.surveyCode}</span>
                                    <Copy className="h-2.5 w-2.5 text-slate-400" />
                                  </button>
                                </td>
                                <td className="px-2 py-2 text-slate-600 whitespace-nowrap">
                                  {row.geometry}
                                </td>
                                <td
                                  className="px-2 py-2"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(row.uisLayer)}
                                    title="UIS 레이어 복사"
                                    className="inline-flex max-w-[160px] items-center gap-1 truncate rounded px-1 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                  >
                                    <span className="truncate">{row.uisLayer}</span>
                                    <Copy className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                                  </button>
                                </td>
                                <td className="px-2 py-2 text-slate-600">
                                  <div className="line-clamp-1">{row.requiredItemsText}</div>
                                </td>
                                <td className="px-2 py-2 text-center text-slate-400">
                                  {expanded ? (
                                    <ChevronUp className="mx-auto h-4 w-4 text-slate-700" />
                                  ) : (
                                    <ChevronDown className="mx-auto h-4 w-4" />
                                  )}
                                </td>
                              </tr>

                              {expanded && (
                                <tr className="bg-slate-50">
                                  <td colSpan={9} className="px-4 py-3">
                                    <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-2.5 text-xs md:grid-cols-2">
                                      <div className="space-y-2">
                                        <div>
                                          <span className="font-semibold text-slate-700">
                                            필수 조사항목:
                                          </span>{' '}
                                          <span className="text-slate-800">
                                            {row.requiredItemsText}
                                          </span>
                                        </div>

                                        {row.fieldNoteFormat && (
                                          <div>
                                            <span className="font-semibold text-slate-700">
                                              야장 표기방법:
                                            </span>{' '}
                                            <span className="font-mono text-slate-800">
                                              {row.fieldNoteFormat}
                                            </span>
                                          </div>
                                        )}

                                        {row.cautionNote && (
                                          <div>
                                            <span className="font-semibold text-slate-700">
                                              주의·특이사항:
                                            </span>{' '}
                                            <span className="text-slate-700">{row.cautionNote}</span>
                                          </div>
                                        )}

                                        {row.photoRule && (
                                          <div>
                                            <span className="font-semibold text-slate-700">
                                              사진/이미지:
                                            </span>{' '}
                                            <span className="text-slate-700">{row.photoRule}</span>
                                          </div>
                                        )}

                                        {row.numberingRule && (
                                          <div>
                                            <span className="font-semibold text-slate-700">
                                              관리번호 부여:
                                            </span>{' '}
                                            <span className="font-mono text-slate-700">
                                              {row.numberingRule}
                                            </span>
                                          </div>
                                        )}
                                      </div>

                                      <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                                          <span>
                                            1/1000 표준코드:{' '}
                                            <button
                                              type="button"
                                              onClick={() => handleCopy(row.standardCode)}
                                              className="font-mono font-medium text-slate-900 hover:underline"
                                            >
                                              {row.standardCode}
                                            </button>
                                          </span>
                                          <span>
                                            DB 테이블:{' '}
                                            <button
                                              type="button"
                                              onClick={() => handleCopy(row.dbTable)}
                                              className="font-mono font-medium text-slate-900 hover:underline"
                                            >
                                              {row.dbTable}
                                            </button>
                                          </span>
                                          {row.legacy2013Code && (
                                            <span>
                                              2013 구코드:{' '}
                                              <span className="font-mono text-slate-800">
                                                {row.legacy2013Code}
                                              </span>
                                            </span>
                                          )}
                                        </div>

                                        {row.linkedFieldIds.length > 0 && (
                                          <div>
                                            <div className="mb-1 font-semibold text-slate-700">
                                              연계 조사항목 코드정의 ({row.linkedFieldIds.length})
                                            </div>
                                            <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                                              {row.linkedFieldIds.map((fid) => {
                                                const fieldItem = SURVEY_FIELD_ITEM_MAP.get(fid);
                                                if (!fieldItem) return null;
                                                const preview = fieldItem.values
                                                  .slice(0, 4)
                                                  .map((v) => `${v.code}:${v.label}`)
                                                  .join(', ');
                                                return (
                                                  <div
                                                    key={fid}
                                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5"
                                                  >
                                                    <div className="min-w-0">
                                                      <div className="flex items-center gap-1.5">
                                                        {fieldItem.refNo && (
                                                          <span className="font-mono text-[11px] text-slate-400">
                                                            {fieldItem.refNo}
                                                          </span>
                                                        )}
                                                        <span className="font-medium text-slate-900">
                                                          {fieldItem.name}
                                                        </span>
                                                        <span className="font-mono text-[11px] text-slate-500">
                                                          ({fieldItem.code})
                                                        </span>
                                                      </div>
                                                      {preview && (
                                                        <div className="truncate text-[11px] text-slate-500">
                                                          {preview}
                                                          {fieldItem.values.length > 4
                                                            ? ` 외 ${fieldItem.values.length - 4}건`
                                                            : ''}
                                                        </div>
                                                      )}
                                                    </div>
                                                    <button
                                                      type="button"
                                                      onClick={() => jumpToFieldItem(fid)}
                                                      className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-100 hover:text-slate-900"
                                                    >
                                                      <span>코드사전</span>
                                                      <ExternalLink className="h-3 w-3" />
                                                    </button>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile List */}
                  <div className="divide-y divide-slate-200 md:hidden">
                    {filteredMappings.map((row) => {
                      const expanded = expandedMapIds.has(row.id);
                      return (
                        <div key={row.id} className="bg-white px-4 py-3 text-xs">
                          <div
                            className="flex items-start justify-between gap-2"
                            onClick={() => toggleMapRow(row.id)}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                <span className="font-mono tabular-nums">#{row.sectionOrder}</span>
                                <span>·</span>
                                <span className="font-medium text-slate-700">{row.domain}</span>
                                <span>·</span>
                                <span>{row.group}</span>
                                <span>·</span>
                                <span>{row.geometry}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {row.facilityName}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopy(row.surveyCode);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800"
                                >
                                  <span>{row.surveyCode}</span>
                                  <Copy className="h-2.5 w-2.5 text-slate-400" />
                                </button>
                              </div>
                              <div className="font-mono text-[11px] text-slate-600">
                                {row.uisLayer} · {row.dbTable}
                              </div>
                              <div className="text-slate-600">{row.requiredItemsText}</div>
                            </div>
                            <button
                              type="button"
                              className="mt-1 shrink-0 text-slate-400"
                              aria-label="상세 토글"
                            >
                              {expanded ? (
                                <ChevronUp className="h-4 w-4 text-slate-700" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                          </div>

                          {expanded && (
                            <div className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2 text-xs text-slate-700">
                              <div>
                                <span className="font-semibold">표준코드:</span>{' '}
                                <span className="font-mono">{row.standardCode}</span>
                              </div>
                              {row.fieldNoteFormat && (
                                <div>
                                  <span className="font-semibold">야장표기:</span>{' '}
                                  <span className="font-mono">{row.fieldNoteFormat}</span>
                                </div>
                              )}
                              {row.cautionNote && (
                                <div>
                                  <span className="font-semibold">주의사항:</span> {row.cautionNote}
                                </div>
                              )}
                              {row.numberingRule && (
                                <div>
                                  <span className="font-semibold">관리번호:</span>{' '}
                                  <span className="font-mono">{row.numberingRule}</span>
                                </div>
                              )}
                              {row.linkedFieldIds.length > 0 && (
                                <div className="pt-1">
                                  <div className="mb-1 font-semibold">연계 조사항목 코드정의</div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {row.linkedFieldIds.map((fid) => {
                                      const f = SURVEY_FIELD_ITEM_MAP.get(fid);
                                      if (!f) return null;
                                      return (
                                        <button
                                          key={fid}
                                          type="button"
                                          onClick={() => jumpToFieldItem(fid)}
                                          className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
                                        >
                                          <span>{f.name}</span>
                                          <ExternalLink className="h-2.5 w-2.5" />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: DICTIONARY */}
        {activeTab === 'dictionary' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={dictSearch}
                    onChange={(e) => {
                      setDictSearch(e.target.value);
                      if (focusedFieldId) setFocusedFieldId(null);
                    }}
                    placeholder="코드정의서 번호(RDC/SWC), 항목명, 코드값, 세부내용..."
                    className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                  {dictSearch && (
                    <button
                      type="button"
                      onClick={() => setDictSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label="검색어 지우기"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {DICTIONARY_DOMAINS.map((dom) => {
                    const active = dictDomain === dom && !focusedFieldId;
                    return (
                      <button
                        key={dom}
                        type="button"
                        onClick={() => {
                          setFocusedFieldId(null);
                          setDictDomain(dom);
                        }}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {dom}{' '}
                        <span
                          className={`font-mono tabular-nums ${
                            active ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {dictDomainCounts[dom]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <select
                  value={dictCategory}
                  onChange={(e) => {
                    setFocusedFieldId(null);
                    setDictCategory(e.target.value);
                  }}
                  aria-label="조사항목 분류 선택"
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-slate-400 focus:outline-none"
                >
                  <option value="전체">전체 분류 ({SURVEY_FIELD_CATEGORIES.length})</option>
                  {SURVEY_FIELD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {filteredFieldItems.length}/{SURVEY_FIELD_ITEMS.length}건
                </span>
                <button
                  type="button"
                  onClick={toggleExpandAllDict}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                >
                  {areAllDictExpanded ? '전체 접기' : '전체 펼치기'}
                </button>
                {isDictFiltered && (
                  <button
                    type="button"
                    onClick={resetDictFilters}
                    className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>초기화</span>
                  </button>
                )}
              </div>
            </div>

            {focusedFieldItem && (
              <div className="flex items-center justify-between gap-2 border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900 sm:px-5">
                <div className="min-w-0 truncate">
                  매핑표에서 선택한 항목 표시 중:{' '}
                  <span className="font-semibold">{focusedFieldItem.name}</span>{' '}
                  <span className="font-mono text-blue-700">({focusedFieldItem.code})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFocusedFieldId(null)}
                  className="rounded border border-blue-300 bg-white px-2 py-0.5 text-[11px] font-medium text-blue-800 whitespace-nowrap shrink-0 hover:bg-blue-100"
                >
                  전체 코드사전 보기
                </button>
              </div>
            )}

            {/* Dictionary Accordion List */}
            <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto bg-white">
              {filteredFieldItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    일치하는 조사항목 코드정의가 없습니다.
                  </p>
                  <button
                    type="button"
                    onClick={resetDictFilters}
                    className="mt-3 flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>필터 초기화</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {filteredFieldItems.map((item) => {
                    const expanded = expandedDictIds.has(item.id);
                    return (
                      <div key={item.id} className="bg-white">
                        <div
                          onClick={() => toggleDictRow(item.id)}
                          className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-xs transition-colors hover:bg-slate-50 sm:px-5 ${
                            expanded ? 'bg-slate-50/70' : ''
                          }`}
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                            {item.refNo && (
                              <span className="font-mono text-[11px] font-semibold text-slate-500">
                                {item.refNo}
                              </span>
                            )}
                            <span className="font-medium text-slate-600">
                              {item.domain} · {item.category}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {item.name}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopy(item.code);
                              }}
                              title="항목코드 복사"
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <span>{item.code}</span>
                              <Copy className="h-2.5 w-2.5 text-slate-400" />
                            </button>
                            {item.note && (
                              <span className="truncate text-[11px] text-slate-500">
                                {item.note}
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-mono text-[11px] tabular-nums text-slate-500">
                              코드값 {item.values.length}건
                            </span>
                            {expanded ? (
                              <ChevronUp className="h-4 w-4 text-slate-700" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                        </div>

                        {expanded && (
                          <div className="border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
                            {item.values.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                {item.note || '등록된 세부 코드값이 없습니다.'}
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                                {item.values.map((val, idx) => (
                                  <div
                                    key={`${item.id}-${val.code}-${idx}`}
                                    className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(val.code)}
                                      title="코드값 복사"
                                      className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 hover:text-blue-600"
                                    >
                                      <span>{val.code}</span>
                                      <Copy className="h-2.5 w-2.5 text-slate-400" />
                                    </button>
                                    <span className="truncate text-right text-slate-700">
                                      {val.label}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: LAYERS & DB TABLES */}
        {activeTab === 'layers' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Toolbar */}
            <div className="flex flex-col gap-2 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative min-w-[220px] flex-1 sm:max-w-md">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={layerSearch}
                    onChange={(e) => setLayerSearch(e.target.value)}
                    placeholder="레이어명(AAA001, SBA003), 표준코드(B0014112), DB테이블(RDL_...), 명칭..."
                    className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                  {layerSearch && (
                    <button
                      type="button"
                      onClick={() => setLayerSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label="검색어 지우기"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {filteredLayerEntries.length}/{SURVEY_LAYER_ENTRIES.length}건
                  </span>
                  {isLayerFiltered && (
                    <button
                      type="button"
                      onClick={resetLayerFilters}
                      className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>초기화</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(['전체', ...SURVEY_LAYER_CATEGORIES] as LayerCategoryFilter[]).map((cat) => {
                  const active = layerCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setLayerCategory(cat);
                        setSelectedSubGroups(null);
                        setActivePopover(null);
                      }}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {cat}{' '}
                      <span
                        className={`font-mono tabular-nums ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {layerCategoryCounts[cat] ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Results Scroll Area */}
            <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto bg-white">
              {filteredLayerEntries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    검색 및 필터 조건에 맞는 항목이 없습니다.
                  </p>
                  <button
                    type="button"
                    onClick={resetLayerFilters}
                    className="mt-3 flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>필터 초기화</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="w-32 px-3 py-2.5 font-semibold">구분</th>
                          <th className="relative w-36 px-2 py-2.5 font-semibold">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleLayerSort('subGroup')}
                                className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                              >
                                <span>세부분류</span>
                                {renderSortIcon(layerSortKey === 'subGroup', layerSortDir)}
                              </button>
                              <button
                                type="button"
                                data-excel-trigger="true"
                                onClick={() =>
                                  setActivePopover((p) =>
                                    p === 'layer-subgroup' ? null : 'layer-subgroup'
                                  )
                                }
                                className={`rounded p-0.5 hover:bg-slate-200 ${
                                  selectedSubGroups !== null ? 'text-blue-600' : 'text-slate-400'
                                }`}
                                aria-label="세부분류 필터"
                              >
                                <Filter className="h-3 w-3" />
                              </button>
                            </div>
                            {activePopover === 'layer-subgroup' && (
                              <ExcelFilterPopover
                                title="세부분류"
                                options={availableSubGroups}
                                selectedValues={activeSubGroupFilter}
                                onChange={(vals) => setSelectedSubGroups(vals)}
                                onClose={() => setActivePopover(null)}
                              />
                            )}
                          </th>
                          <th className="w-40 px-2 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleLayerSort('code')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>코드 / 테이블ID</span>
                              {renderSortIcon(layerSortKey === 'code', layerSortDir)}
                            </button>
                          </th>
                          <th className="w-48 px-2 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleLayerSort('name')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>명칭 / 설명</span>
                              {renderSortIcon(layerSortKey === 'name', layerSortDir)}
                            </button>
                          </th>
                          <th className="w-24 px-2 py-2.5 font-semibold">유형 / 크기</th>
                          <th className="w-32 px-2 py-2.5 font-semibold">
                            <button
                              type="button"
                              onClick={() => toggleLayerSort('standardCode')}
                              className="flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                            >
                              <span>표준 / 구코드</span>
                              {renderSortIcon(layerSortKey === 'standardCode', layerSortDir)}
                            </button>
                          </th>
                          <th className="px-2 py-2.5 font-semibold">비고 / 색상</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredLayerEntries.map((entry: SurveyLayerEntry) => {
                          const codeTarget = entry.tableId || entry.code;
                          const stdOrLegacy = entry.standardCode || entry.legacyCode;
                          return (
                            <tr key={entry.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                                {entry.category}
                              </td>
                              <td className="px-2 py-2 text-slate-700">{entry.subGroup}</td>
                              <td className="px-2 py-2">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(codeTarget)}
                                  title="코드 복사"
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800 hover:bg-slate-100"
                                >
                                  <span>{codeTarget}</span>
                                  <Copy className="h-2.5 w-2.5 text-slate-400" />
                                </button>
                              </td>
                              <td className="px-2 py-2 font-medium text-slate-900">{entry.name}</td>
                              <td className="px-2 py-2 font-mono text-[11px] text-slate-600">
                                {entry.geometryOrType || '-'}
                              </td>
                              <td className="px-2 py-2 font-mono text-[11px] text-slate-700">
                                {stdOrLegacy ? (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(stdOrLegacy)}
                                    title="표준/구코드 복사"
                                    className="inline-flex items-center gap-1 hover:text-blue-600"
                                  >
                                    <span>{stdOrLegacy}</span>
                                    <Copy className="h-2.5 w-2.5 text-slate-400" />
                                  </button>
                                ) : (
                                  '-'
                                )}
                              </td>
                              <td className="px-2 py-2 text-slate-600">
                                {[entry.colorOrSize, entry.note].filter(Boolean).join(' · ') || '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile List */}
                  <div className="divide-y divide-slate-200 md:hidden">
                    {filteredLayerEntries.map((entry) => {
                      const codeTarget = entry.tableId || entry.code;
                      return (
                        <div key={entry.id} className="space-y-1 bg-white px-4 py-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500">
                              {entry.category} · {entry.subGroup}
                            </span>
                            {entry.geometryOrType && (
                              <span className="font-mono text-[11px] text-slate-500">
                                {entry.geometryOrType}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(codeTarget)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800"
                            >
                              <span>{codeTarget}</span>
                              <Copy className="h-2.5 w-2.5 text-slate-400" />
                            </button>
                            <span className="font-semibold text-slate-900">{entry.name}</span>
                          </div>
                          {(entry.standardCode || entry.legacyCode || entry.colorOrSize || entry.note) && (
                            <div className="text-[11px] text-slate-600">
                              {[
                                entry.standardCode ? `표준:${entry.standardCode}` : null,
                                entry.legacyCode ? `구:${entry.legacyCode}` : null,
                                entry.colorOrSize,
                                entry.note,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
