import { useState, type FormEvent } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  initialValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  submitLabel?: string;
}

export function SearchBar({
  initialValue = '',
  value,
  onChange,
  onSubmit,
  placeholder = 'Search notes, exam answers, or subjects...',
  autoFocus = false,
  submitLabel = 'Search',
}: SearchBarProps) {
  const [internalValue, setInternalValue] = useState(initialValue);
  const currentValue = value !== undefined ? value : internalValue;

  const setValue = (next: string) => {
    if (value === undefined) {
      setInternalValue(next);
    }
    onChange?.(next);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.(currentValue.trim());
  };

  return (
    <form onSubmit={handleSubmit} role="search" className="relative flex w-full items-center gap-2">
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={currentValue}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-label={placeholder}
          className="min-h-[46px] w-full rounded-xl border border-border-neutral bg-bg-surface py-2.5 pl-10 pr-10 text-sm text-text-primary placeholder:text-text-muted shadow-subtle transition-colors focus:border-accent focus:outline-none sm:text-base"
        />
        {currentValue && (
          <button
            type="button"
            onClick={() => setValue('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg-subtle hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {onSubmit && (
        <button
          type="submit"
          className="min-h-[46px] shrink-0 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-text shadow-subtle transition-colors hover:bg-accent-hover"
        >
          {submitLabel}
        </button>
      )}
    </form>
  );
}
