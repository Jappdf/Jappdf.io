import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownAZ, Clock, Search } from 'lucide-react';
import { SearchBar } from '../../components/SearchBar';
import { MaterialRow } from '../../components/MaterialRow';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SupabaseConfigNotice,
} from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import { searchPublishedMaterials } from '../../services/publicLibrary';
import type { MaterialWithSubject } from '../../types/database';

type SortOption = 'recent' | 'alpha';

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const urlSort = (searchParams.get('sort') === 'alpha' ? 'alpha' : 'recent') as SortOption;

  const [inputValue, setInputValue] = useState(urlQuery);
  const [results, setResults] = useState<MaterialWithSubject[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(Boolean(urlQuery));

  useEffect(() => {
    setInputValue(urlQuery);
  }, [urlQuery]);

  const runSearch = async (query: string, sort: SortOption) => {
    if (!isSupabaseConfigured) {
      setResults([]);
      setLoading(false);
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const data = await searchPublishedMaterials(trimmed, sort);
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch(urlQuery, urlSort);
  }, [urlQuery, urlSort]);

  const handleSubmit = (nextQuery: string) => {
    const params: Record<string, string> = {};
    if (nextQuery.trim()) params.q = nextQuery.trim();
    if (urlSort !== 'recent') params.sort = urlSort;
    setSearchParams(params);
  };

  const handleSortChange = (nextSort: SortOption) => {
    const params: Record<string, string> = {};
    if (urlQuery.trim()) params.q = urlQuery.trim();
    if (nextSort !== 'recent') params.sort = nextSort;
    setSearchParams(params);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
          Search Library
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary sm:text-base">
          Search published materials by title, subject, or category (Notes / Exam Answers / Previous Sem Answers).
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <SearchBar
            value={inputValue}
            onChange={setInputValue}
            onSubmit={handleSubmit}
            autoFocus
            placeholder="e.g. Linear Algebra, Notes, Exam Answers, Previous Sem..."
          />
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => handleSortChange('recent')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              urlSort === 'recent'
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle'
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Recent first</span>
          </button>
          <button
            type="button"
            onClick={() => handleSortChange('alpha')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              urlSort === 'alpha'
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-border-neutral bg-bg-surface text-text-secondary hover:bg-bg-subtle'
            }`}
          >
            <ArrowDownAZ className="h-3.5 w-3.5" aria-hidden="true" />
            <span>A–Z</span>
          </button>
        </div>
      </div>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && <ErrorState message={error} onRetry={() => runSearch(urlQuery, urlSort)} />}

      {loading ? (
        <LoadingState message="Searching published materials..." />
      ) : !hasSearched || !urlQuery.trim() ? (
        <EmptyState
          title="Enter a search term"
          description="Type a document title, subject name, or category such as Notes, Exam Answers, or Previous Sem Answers."
          icon={<Search className="h-5 w-5" aria-hidden="true" />}
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="No matching materials found"
          description={`No published PDFs matched "${urlQuery}". Try another keyword or browse subjects directly.`}
          icon={<Search className="h-5 w-5" aria-hidden="true" />}
        />
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-medium text-text-muted">
            {results.length} {results.length === 1 ? 'result' : 'results'} for &ldquo;{urlQuery}&rdquo;
          </p>
          {results.map((material) => (
            <MaterialRow key={material.id} material={material} showSubject />
          ))}
        </div>
      )}
    </div>
  );
}
