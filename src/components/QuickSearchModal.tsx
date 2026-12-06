import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, FileText, Loader2, Search, X } from 'lucide-react';
import { FrostCorners } from './FrostCorners';
import { TOOLS_CATALOG } from '../data/toolsCatalog';
import { categoryLabel } from '../lib/format';
import { isSupabaseConfigured } from '../lib/supabase';
import { searchPublishedMaterials } from '../services/publicLibrary';
import type { MaterialWithSubject, SubjectWithCount } from '../types/database';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  subjects: SubjectWithCount[];
}

export function QuickSearchModal({ open, onClose, subjects }: QuickSearchModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MaterialWithSubject[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !isSupabaseConfigured) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const data = await searchPublishedMaterials(trimmed, 'recent');
        if (!cancelled) {
          setResults(data.slice(0, 6));
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const matchingTools = trimmed
    ? TOOLS_CATALOG.filter(
        (t) =>
          t.title.toLowerCase().includes(trimmed) ||
          t.description.toLowerCase().includes(trimmed)
      )
    : TOOLS_CATALOG;
  const matchingSubjects = trimmed
    ? subjects.filter(
        (s) =>
          s.name.toLowerCase().includes(trimmed) ||
          s.description.toLowerCase().includes(trimmed)
      )
    : subjects.slice(0, 5);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    onClose();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick search library"
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[10vh]"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />

      <div className="frost-surface relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-border-neutral bg-bg-surface shadow-elevated">
        <FrostCorners />
        <form onSubmit={handleSubmit} className="relative z-10 flex items-center border-b border-border-neutral px-4">
          <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, exam answers or subjects..."
            aria-label="Quick search library"
            className="h-13 w-full bg-transparent px-3 text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-bg-subtle hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </form>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {matchingTools.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Tools
              </p>
              <div className="space-y-1">
                {matchingTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.id}
                      to={tool.to}
                      onClick={onClose}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-text-primary hover:bg-bg-subtle"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${tool.tintClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="truncate font-medium">{tool.title}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {matchingSubjects.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Subjects
              </p>
              <div className="space-y-1">
                {matchingSubjects.slice(0, 5).map((subj) => (
                  <Link
                    key={subj.id}
                    to={`/library/${subj.slug}`}
                    onClick={onClose}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-text-primary hover:bg-bg-subtle"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <BookOpen className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="truncate font-medium">{subj.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs text-text-muted">
                      {subj.published_count}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {trimmed && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Published PDFs
              </p>
              {loading ? (
                <div className="flex items-center gap-2 px-2.5 py-3 text-xs text-text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                  <span>Searching materials...</span>
                </div>
              ) : results.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-text-muted">
                  No published PDFs matched &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : (
                <div className="space-y-1">
                  {results.map((mat) => (
                    <Link
                      key={mat.id}
                      to={`/reader/${mat.id}`}
                      onClick={onClose}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-bg-subtle"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-text-primary">
                            {mat.title}
                          </span>
                          <span className="block truncate text-xs text-text-muted">
                            {mat.subject?.name ?? 'Subject'} · {categoryLabel(mat.category)}
                          </span>
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border-neutral bg-bg-subtle/60 px-4 py-2.5 text-xs text-text-muted">
          <span>Press Enter for full search results</span>
          <span className="font-mono text-[11px]">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
