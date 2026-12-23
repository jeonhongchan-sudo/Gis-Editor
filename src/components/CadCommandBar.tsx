/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, CornerDownLeft, Terminal, X } from 'lucide-react';
import { ToolMode } from '../types/cad';
import {
  QUICK_CAD_CHIPS,
  getCadCommandSuggestions,
  isExactCadAlias
} from '../utils/cadCommands';

export interface CadCommandLogEntry {
  id: number;
  text: string;
  kind: 'cmd' | 'ok' | 'info' | 'error';
}

interface CadCommandBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (next: string) => void;
  onSubmit: (rawInput: string) => void;
  onEscapeEmpty: () => void;
  history: CadCommandLogEntry[];
  activeTool: ToolMode;
  activePointsCount: number;
  promptHint: string;
}

export const CadCommandBar: React.FC<CadCommandBarProps> = ({
  inputRef,
  value,
  onChange,
  onSubmit,
  onEscapeEmpty,
  history,
  activeTool,
  activePointsCount,
  promptHint
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showQuickHelp, setShowQuickHelp] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [cmdStackIdx, setCmdStackIdx] = useState<number | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const submittedHistory = useMemo(
    () => history.filter(h => h.kind === 'cmd').map(h => h.text),
    [history]
  );

  const suggestions = useMemo(() => {
    if (!value.trim() || value.includes(' ')) return [];
    return getCadCommandSuggestions(value, 8);
  }, [value]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [value]);

  useEffect(() => {
    if (expanded) {
      logEndRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [history.length, expanded]);

  const lastEntry = history.length > 0 ? history[history.length - 1] : null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const target = value.trim();
      setCmdStackIdx(null);
      if (target) {
        onSubmit(target);
      } else {
        // Empty Enter repeats last command or finishes active drawing via parent handler
        onSubmit('');
      }
      return;
    }

    if (e.key === ' ' && !value.includes(' ')) {
      const trimmed = value.trim();
      if (!trimmed) {
        // Empty Space repeats last command (classic AutoCAD)
        e.preventDefault();
        e.stopPropagation();
        onSubmit('');
        return;
      }
      if (isExactCadAlias(trimmed)) {
        const upper = trimmed.toUpperCase();
        // Allow typing parameter after space for offset/extend/zoom
        if (upper !== 'O' && upper !== 'OFFSET' && upper !== 'EX' && upper !== 'EXTEND' && upper !== 'Z' && upper !== 'ZOOM') {
          e.preventDefault();
          e.stopPropagation();
          setCmdStackIdx(null);
          onSubmit(trimmed);
          return;
        }
      }
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setCmdStackIdx(null);
      setShowQuickHelp(false);
      if (value) {
        onChange('');
      } else {
        inputRef.current?.blur();
        onEscapeEmpty();
      }
      return;
    }

    if (e.key === 'Tab' && suggestions.length > 0) {
      e.preventDefault();
      const picked = suggestions[Math.min(highlightIdx, suggestions.length - 1)];
      if (picked) onChange(picked.primary);
      return;
    }

    if (e.key === 'ArrowUp') {
      if (suggestions.length > 0 && value.trim()) {
        e.preventDefault();
        setHighlightIdx(prev => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (submittedHistory.length > 0) {
        e.preventDefault();
        const nextIdx =
          cmdStackIdx === null
            ? submittedHistory.length - 1
            : Math.max(0, cmdStackIdx - 1);
        setCmdStackIdx(nextIdx);
        onChange(submittedHistory[nextIdx]);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      if (suggestions.length > 0 && value.trim()) {
        e.preventDefault();
        setHighlightIdx(prev => (prev + 1) % suggestions.length);
        return;
      }
      if (cmdStackIdx !== null) {
        e.preventDefault();
        const nextIdx = cmdStackIdx + 1;
        if (nextIdx >= submittedHistory.length) {
          setCmdStackIdx(null);
          onChange('');
        } else {
          setCmdStackIdx(nextIdx);
          onChange(submittedHistory[nextIdx]);
        }
      }
    }
  };

  const applySuggestion = (cmd: string) => {
    setCmdStackIdx(null);
    onSubmit(cmd);
    inputRef.current?.focus();
  };

  const statusColor =
    lastEntry?.kind === 'error'
      ? 'text-rose-500 dark:text-rose-400'
      : lastEntry?.kind === 'ok'
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="relative z-40 shrink-0 w-full pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-slate-950/95 border-t border-slate-200 dark:border-slate-800 backdrop-blur-md select-none">
      {/* Autocomplete Popup */}
      {suggestions.length > 0 && (
        <div className="absolute left-0 right-0 bottom-full bg-white/98 dark:bg-slate-900/98 border-t border-slate-200 dark:border-slate-700 shadow-2xl max-h-56 overflow-y-auto">
          {suggestions.map((def, idx) => {
            const active = idx === highlightIdx;
            return (
              <button
                key={def.id}
                type="button"
                onMouseDown={e => {
                  e.preventDefault();
                  applySuggestion(def.primary);
                }}
                className={`w-full px-3 py-1.5 flex items-center justify-between gap-3 text-left text-xs transition ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`font-mono font-bold px-1.5 py-0.5 rounded text-[10px] shrink-0 ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-slate-800 text-sky-600 dark:text-sky-400'
                  }`}>
                    {def.aliases[0]}
                  </span>
                  <span className="font-mono font-semibold truncate">{def.primary}</span>
                  <span className={`text-[11px] truncate ${active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {def.desc}
                  </span>
                </div>
                <span className={`text-[10px] shrink-0 hidden sm:inline ${active ? 'text-sky-100' : 'text-slate-400'}`}>
                  {def.aliases.slice(0, 3).join(' · ')}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Expandable Command History Panel */}
      {expanded && (
        <div className="absolute left-0 right-0 bottom-full bg-white/98 dark:bg-slate-950/98 border-t border-slate-200 dark:border-slate-700 shadow-2xl max-h-40 overflow-y-auto px-3 py-2 font-mono text-[11px] space-y-0.5">
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-200 dark:border-slate-800 text-[10px] font-sans text-slate-500 dark:text-slate-400">
            <span>명령 기록 ({history.length})</span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="p-0.5 hover:text-slate-900 dark:hover:text-white"
              title="닫기"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {history.length === 0 ? (
            <div className="text-slate-400 dark:text-slate-500 py-2 font-sans">
              명령어를 입력하세요. (예: L, PL, REC, C, M, O 2.5, TR, EX 5, ZE, LA, HELP)
            </div>
          ) : (
            history.map(entry => (
              <div
                key={entry.id}
                className={
                  entry.kind === 'cmd'
                    ? 'text-sky-600 dark:text-sky-400 font-semibold'
                    : entry.kind === 'error'
                      ? 'text-rose-500 dark:text-rose-400'
                      : entry.kind === 'ok'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-400'
                }
              >
                {entry.kind === 'cmd' ? `> ${entry.text}` : entry.text}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      )}

      {/* Touch-friendly Quick Alias Strip (mobile/tablet toggle or compact chip row) */}
      {showQuickHelp && (
        <div className="px-2 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {QUICK_CAD_CHIPS.map(chip => (
            <button
              key={chip.cmd}
              type="button"
              title={chip.title}
              onClick={() => applySuggestion(chip.cmd)}
              className="px-2 py-1 rounded-md bg-white dark:bg-slate-800 hover:bg-sky-600 hover:text-white border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0 transition"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Command Line Input Row */}
      <div className="flex items-center gap-1.5 px-2 sm:px-3 h-9 sm:h-9">
        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          title={expanded ? '명령 기록 접기' : '명령 기록 펼치기'}
          className="flex items-center gap-1 px-1.5 py-1 rounded-md text-[10px] font-mono font-bold text-sky-600 dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">CMD</span>
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
        </button>

        <span className="text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 shrink-0 hidden md:inline">
          [{activeTool.toUpperCase()}{activePointsCount > 0 ? `:${activePointsCount}` : ''}]
        </span>

        <div className="relative flex-1 min-w-0 flex items-center">
          <span className="text-sky-600 dark:text-sky-400 font-mono text-xs font-bold mr-1 shrink-0">&gt;</span>
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={e => {
              setCmdStackIdx(null);
              onChange(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder={promptHint}
            aria-label="CAD 명령어 입력창"
            className="w-full bg-transparent text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none select-text"
          />
        </div>

        {/* Last status message (desktop) */}
        {lastEntry && !value && (
          <span className={`hidden lg:inline text-[10px] font-mono truncate max-w-[260px] shrink-0 ${statusColor}`}>
            {lastEntry.kind === 'cmd' ? `> ${lastEntry.text}` : lastEntry.text}
          </span>
        )}

        <button
          type="button"
          onClick={() => setShowQuickHelp(prev => !prev)}
          title="빠른 명령어 단축 버튼"
          className={`px-1.5 py-1 rounded-md text-[10px] font-mono font-bold shrink-0 border transition ${
            showQuickHelp
              ? 'bg-sky-600 text-white border-sky-500'
              : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          단축
        </button>

        <button
          type="button"
          onClick={() => {
            setCmdStackIdx(null);
            onSubmit(value.trim());
            inputRef.current?.focus();
          }}
          title="실행 (Enter / Space)"
          className="flex items-center justify-center w-7 h-7 rounded-md bg-sky-600 hover:bg-sky-500 text-white shrink-0 transition active:scale-95"
        >
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
