import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { useTheme } from '../theme/ThemeContext';

export interface ComboOption {
  value: string;
  label: string;
  subtitle?: string | null;
  badge?: string | null;
  badgeTone?: 'emerald' | 'neutral';
  meta?: string | null;
}

interface SearchableComboInputProps {
  id: string;
  value: string;
  onChange: (nextValue: string) => void;
  onSelectOption?: (option: ComboOption) => void;
  options: ComboOption[];
  placeholder?: string;
  emptyMessage?: string;
  required?: boolean;
  mono?: boolean;
}

export function SearchableComboInput({
  id,
  value,
  onChange,
  onSelectOption,
  options,
  placeholder,
  emptyMessage = 'No matching suggestions. You can still enter a custom value.',
  required = false,
  mono = false,
}: SearchableComboInputProps) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.value.toLowerCase().includes(q) ||
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle || '').toLowerCase().includes(q) ||
        (opt.badge || '').toLowerCase().includes(q)
    );
  }, [options, value]);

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

  const primaryText = isDark ? 'text-white' : 'text-[#222222]';
  const mutedText = isDark ? 'text-[#a1a1aa]' : 'text-[#6a6a6a]';

  return (
    <div ref={containerRef} className="relative mt-1">
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          required={required}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className={`h-9 w-full rounded-lg border pl-3 pr-8 text-sm outline-none ${
            mono ? 'font-mono text-xs' : ''
          } ${
            isDark
              ? 'border-[#333333] bg-[#0e0e0e] text-white placeholder:text-[#71717a] focus:border-[#a1a1aa]'
              : 'border-[#d4d4d4] bg-white text-[#222222] placeholder:text-[#8c8c8c] focus:border-[#111827]'
          }`}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle options"
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${mutedText}`}
        >
          <CaretDown size={14} />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border shadow-xl ${
            isDark
              ? 'border-[#333333] bg-[#141414] text-white'
              : 'border-[#d4d4d4] bg-white text-[#222222]'
          }`}
        >
          {filtered.length === 0 ? (
            <p className={`px-3 py-2.5 text-xs ${mutedText}`}>{emptyMessage}</p>
          ) : (
            <div className="p-1.5 space-y-0.5">
              {filtered.map((opt) => (
                <button
                  key={`${opt.value}-${opt.subtitle ?? ''}`}
                  type="button"
                  role="option"
                  aria-selected={opt.value === value}
                  onClick={() => {
                    onChange(opt.value);
                    onSelectOption?.(opt);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-[#222222]' : 'hover:bg-[#faf9f7]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`truncate font-medium ${mono ? 'font-mono' : ''} ${primaryText}`}>
                      {opt.label}
                    </p>
                    {opt.subtitle && (
                      <p className={`truncate text-[11px] ${mutedText}`}>{opt.subtitle}</p>
                    )}
                  </div>
                  {opt.badge && (
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                        opt.badgeTone === 'emerald'
                          ? isDark
                            ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : isDark
                          ? 'border-[#333333] bg-[#1c1c1c] text-[#d4d4d8]'
                          : 'border-[#e5e7eb] bg-[#faf9f7] text-[#595959]'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
