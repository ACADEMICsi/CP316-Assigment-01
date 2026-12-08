import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretDown, Check, MagnifyingGlass, SpinnerGap, UserCheck, X } from '@phosphor-icons/react';
import {
  resolveColleagueByEmail,
  type ColleagueSummary,
} from '../api/auth';
import { ApiError } from '../api/client';
import { useTheme } from '../theme/ThemeContext';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ColleaguePickerProps {
  colleagues: ColleagueSummary[];
  selected: ColleagueSummary | null;
  onSelect: (colleague: ColleagueSummary | null) => void;
  canSeeAllDepartments: boolean;
  inputId?: string;
}

export function ColleaguePicker({
  colleagues,
  selected,
  onSelect,
  canSeeAllDepartments,
  inputId = 'share-recipient',
}: ColleaguePickerProps) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolvedRemote, setResolvedRemote] = useState<ColleagueSummary | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return colleagues;
    return colleagues.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.department || '').toLowerCase().includes(q)
    );
  }, [colleagues, query]);

  const trimmedQuery = query.trim();
  const isFullEmail = EMAIL_PATTERN.test(trimmedQuery);
  const exactInLocal = useMemo(
    () => colleagues.find((c) => c.email.toLowerCase() === trimmedQuery.toLowerCase()) ?? null,
    [colleagues, trimmedQuery]
  );

  // Resolve colleagues from other departments by exact work email
  useEffect(() => {
    if (!isFullEmail || exactInLocal) {
      setResolvedRemote(null);
      setResolveError(null);
      setResolving(false);
      return;
    }

    let cancelled = false;
    setResolving(true);
    setResolveError(null);
    setResolvedRemote(null);

    const timer = window.setTimeout(() => {
      resolveColleagueByEmail(trimmedQuery)
        .then((match) => {
          if (!cancelled) {
            setResolvedRemote(match);
            setResolveError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setResolvedRemote(null);
            setResolveError(
              err instanceof ApiError
                ? err.message
                : 'No active colleague found with that work email'
            );
          }
        })
        .finally(() => {
          if (!cancelled) setResolving(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isFullEmail, exactInLocal, trimmedQuery]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  function handleChoose(person: ColleagueSummary) {
    onSelect(person);
    setQuery('');
    setResolvedRemote(null);
    setResolveError(null);
    setOpen(false);
  }

  function handleClear() {
    onSelect(null);
    setQuery('');
    setResolvedRemote(null);
    setResolveError(null);
    setOpen(true);
  }

  const primaryText = isDark ? 'text-white' : 'text-[#222222]';
  const mutedText = isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]';

  return (
    <div ref={containerRef} className="relative mt-1">
      {selected ? (
        <div
          className={`flex min-h-[36px] items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-sm ${
            isDark
              ? 'border-[#52525b] bg-[#1c1c1c] text-white'
              : 'border-[#222222] bg-[#faf9f7] text-[#222222]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <UserCheck size={15} className="shrink-0" aria-hidden="true" />
            <span className="truncate font-medium">{selected.name}</span>
            {selected.department && (
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] ${
                  isDark
                    ? 'border-[#333333] bg-[#141414] text-[#d4d4d8]'
                    : 'border-[#e5e7eb] bg-white text-[#595959]'
                }`}
              >
                {selected.department}
              </span>
            )}
            <span className={`hidden truncate text-xs sm:inline ${mutedText}`}>
              ({selected.email})
            </span>
          </div>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear selected colleague"
            className={`shrink-0 rounded p-0.5 cursor-pointer ${
              isDark ? 'text-[#a1a1aa] hover:text-white' : 'text-[#6a6a6a] hover:text-[#111827]'
            }`}
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <div className="relative">
          <MagnifyingGlass
            size={14}
            className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
              } else if (e.key === 'Enter') {
                if (resolvedRemote) {
                  e.preventDefault();
                  handleChoose(resolvedRemote);
                } else if (filtered.length === 1) {
                  e.preventDefault();
                  handleChoose(filtered[0]);
                }
              }
            }}
            placeholder={
              canSeeAllDepartments
                ? 'Search colleague by name, department, or email...'
                : 'Search your department or enter a work email...'
            }
            className={`h-9 w-full rounded-lg border pl-9 pr-8 text-sm outline-none ${
              isDark
                ? 'border-[#333333] bg-[#0e0e0e] text-white placeholder:text-[#71717a] focus:border-[#a1a1aa]'
                : 'border-[#d4d4d4] bg-white text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827]'
            }`}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle colleague list"
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${mutedText}`}
          >
            {resolving ? (
              <SpinnerGap size={14} className="animate-spin" />
            ) : (
              <CaretDown size={14} />
            )}
          </button>
        </div>
      )}

      {open && !selected && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border shadow-xl ${
            isDark
              ? 'border-[#333333] bg-[#141414] text-white'
              : 'border-[#d4d4d4] bg-white text-[#222222]'
          }`}
        >
          {resolvedRemote && (
            <div className={`border-b p-1.5 ${isDark ? 'border-[#262626]' : 'border-[#ebebeb]'}`}>
              <p className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${mutedText}`}>
                Resolved by work email
              </p>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => handleChoose(resolvedRemote)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                  isDark ? 'bg-[#1c1c1c] hover:bg-[#262626]' : 'bg-[#faf9f7] hover:bg-[#f2f1ee]'
                }`}
              >
                <div className="min-w-0">
                  <p className={`truncate font-semibold ${primaryText}`}>{resolvedRemote.name}</p>
                  <p className={`truncate text-[11px] ${mutedText}`}>
                    {resolvedRemote.email}
                    {resolvedRemote.department ? ` - ${resolvedRemote.department}` : ''}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                    isDark
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  <Check size={11} weight="bold" />
                  Select
                </span>
              </button>
            </div>
          )}

          {resolving && (
            <div className={`flex items-center gap-2 px-3 py-2.5 text-xs ${mutedText}`}>
              <SpinnerGap size={13} className="animate-spin" />
              Resolving {trimmedQuery}...
            </div>
          )}

          {!resolving && resolveError && !resolvedRemote && (
            <div
              className={`border-b px-3 py-2.5 text-xs ${
                isDark
                  ? 'border-[#262626] text-red-300'
                  : 'border-[#ebebeb] text-red-700'
              }`}
            >
              {resolveError}
            </div>
          )}

          {filtered.length > 0 ? (
            <div className="p-1.5">
              <p className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${mutedText}`}>
                {canSeeAllDepartments ? 'Company directory' : 'Your department'}
              </p>
              {filtered.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleChoose(person)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-[#222222]' : 'hover:bg-[#faf9f7]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`truncate font-medium ${primaryText}`}>{person.name}</p>
                    <p className={`truncate text-[11px] ${mutedText}`}>{person.email}</p>
                  </div>
                  {person.department && (
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${
                        isDark
                          ? 'border-[#2e2e2e] bg-[#1a1a1a] text-[#d4d4d8]'
                          : 'border-[#ebebeb] bg-[#faf9f7] text-[#595959]'
                      }`}
                    >
                      {person.department}
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            !resolving &&
            !resolvedRemote &&
            !resolveError && (
              <p className={`px-3 py-3 text-xs ${mutedText}`}>
                {canSeeAllDepartments
                  ? 'No matching colleague found.'
                  : 'No match in your department. Type a full work email address to resolve someone in another department.'}
              </p>
            )
          )}
        </div>
      )}

      <p className={`mt-1 text-[11px] ${mutedText}`}>
        {canSeeAllDepartments
          ? 'Search any colleague by name, department, or work email.'
          : 'Shows your department colleagues. For another department, type their exact work email to resolve their name.'}
      </p>
    </div>
  );
}
