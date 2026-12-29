import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { FieldShell, cx } from './ui';

/**
 * A dropdown you can type in, for long lists such as cities or member names.
 * Typing "ahm" shows "Ahmedabad". Rows are tall enough to tap on a phone.
 *
 * options: [{ value, label }]
 */
export default function SearchSelect({ label, required, error, hint, placeholder = 'Select an option', options = [], value, onChange, onBlur }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);

  const selected = options.find((option) => option.value === value);
  const otherOption = options.find((option) => String(option.value).trim().toLowerCase() === 'other');

  // Matches that start with the typed text come first, then matches anywhere in the name
  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return options;

    const starts = [];
    const contains = [];
    options.forEach((option) => {
      const name = String(option.label).toLowerCase();
      if (name.startsWith(text) || name.split(' ').some((word) => word.startsWith(text))) starts.push(option);
      else if (name.includes(text)) contains.push(option);
    });

    return [...starts, ...contains];
  }, [options, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
    onBlur?.();
  };

  // Close when the user taps anywhere outside the list
  useEffect(() => {
    if (!open) return undefined;

    const onOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) close();
    };
    document.addEventListener('pointerdown', onOutside);

    return () => document.removeEventListener('pointerdown', onOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, shown.findIndex((option) => option.value === value)));
    // Focus the search box without making the page jump on phones
    searchRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  // Keep the highlighted row visible while using the arrow keys
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (option) => {
    onChange(option.value);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => Math.min(current + 1, shown.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
    } else if (event.key === 'Escape') {
      close();
    }
  };

  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id}>
      <div ref={wrapRef} className="relative">
        <button
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-invalid={Boolean(error)}
          onClick={() => (open ? close() : setOpen(true))}
          className={cx(
            'flex h-12 w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 text-left text-[15px] shadow-sm transition',
            'focus:outline-none focus:ring-4',
            error ? 'border-red-300 focus:ring-red-100' : 'border-ink-100 focus:border-brand-400 focus:ring-brand-200/50',
            open && !error && 'border-brand-400 ring-4 ring-brand-200/50'
          )}
        >
          <span className={cx('truncate', selected ? 'text-ink-900' : 'text-ink-300')}>{selected ? selected.label : placeholder}</span>
          <ChevronDown className={cx('h-5 w-5 shrink-0 text-ink-300 transition', open && 'rotate-180')} />
        </button>

        {open && (
          <div className="mt-2 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-lg animate-fade-in">
            <div className="relative border-b border-ink-50 p-2">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-300" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Type to search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-12 w-full rounded-xl bg-ink-50 pl-11 pr-11 text-[15px] text-ink-900 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus();
                  }}
                  className="absolute right-4 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {shown.length === 0 ? (
              <div className="px-4 py-5 text-center">
                <p className="text-sm text-ink-400">No match found. Please check the spelling.</p>
                {otherOption && (
                  <button
                    type="button"
                    onClick={() => choose(otherOption)}
                    className="mt-3 h-12 w-full rounded-xl bg-brand-50 px-4 text-[15px] font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    Not in the list? Choose Other and type it
                  </button>
                )}
              </div>
            ) : (
              <ul ref={listRef} role="listbox" className="max-h-72 overflow-y-auto overscroll-contain py-1">
                {shown.map((option, index) => {
                  const isSelected = option.value === value;

                  return (
                    <li key={option.value} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => choose(option)}
                        onMouseEnter={() => setActive(index)}
                        className={cx(
                          'flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[15px] transition',
                          index === active ? 'bg-brand-50' : 'bg-white',
                          isSelected ? 'font-semibold text-brand-700' : 'text-ink-800'
                        )}
                      >
                        <span>{option.label}</span>
                        {isSelected && <Check className="h-5 w-5 shrink-0 text-brand-600" strokeWidth={3} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </FieldShell>
  );
}