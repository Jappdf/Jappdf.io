import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MaterialRow } from '../../components/MaterialRow';
import { SubjectList } from '../../components/SubjectList';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SupabaseConfigNotice,
} from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchActiveSubjects,
  fetchPreviousSemesterMaterials,
} from '../../services/publicLibrary';
import type { MaterialWithSubject, SubjectWithCount } from '../../types/database';

type LibraryTab = 'ongoing' | 'previous';

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: LibraryTab = searchParams.get('tab') === 'previous' ? 'previous' : 'ongoing';

  const [subjects, setSubjects] = useState<SubjectWithCount[]>([]);
  const [previousMaterials, setPreviousMaterials] = useState<MaterialWithSubject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(isSupabaseConfigured);
  const [loadingPrevious, setLoadingPrevious] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSubjects = async () => {
    if (!isSupabaseConfigured) {
      setLoadingSubjects(false);
      return;
    }
    setLoadingSubjects(true);
    setError(null);
    try {
      const data = await fetchActiveSubjects();
      setSubjects(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subjects.');
    } finally {
      setLoadingSubjects(false);
    }
  };

  const loadPreviousMaterials = async () => {
    if (!isSupabaseConfigured) {
      setLoadingPrevious(false);
      return;
    }
    setLoadingPrevious(true);
    setError(null);
    try {
      const data = await fetchPreviousSemesterMaterials();
      setPreviousMaterials(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load previous semester answers.'
      );
    } finally {
      setLoadingPrevious(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  useEffect(() => {
    if (activeTab === 'previous') {
      loadPreviousMaterials();
    }
  }, [activeTab]);

  const ongoingSubjects = useMemo(
    () => subjects.filter((subj) => (subj.semester_type ?? 'ongoing') === 'ongoing'),
    [subjects]
  );

  const previousSubjects = useMemo(
    () => subjects.filter((subj) => subj.semester_type === 'previous'),
    [subjects]
  );

  const handleTabChange = (nextTab: LibraryTab) => {
    if (nextTab === 'previous') {
      setSearchParams({ tab: 'previous' });
    } else {
      setSearchParams({});
    }
  };

  const isLoading = activeTab === 'previous' ? loadingSubjects || loadingPrevious : loadingSubjects;

  return (
    <div className="space-y-6">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
          Browse Library
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary sm:text-base">
          Explore ongoing semester subjects or switch to archived previous semester answers.
        </p>

        <div
          role="tablist"
          aria-label="Semester sections"
          className="mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-border-neutral bg-bg-subtle p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ongoing'}
            onClick={() => handleTabChange('ongoing')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'ongoing'
                ? 'bg-bg-surface text-text-primary shadow-subtle'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <span>Ongoing Semester</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === 'ongoing'
                  ? 'bg-accent-soft text-accent'
                  : 'bg-bg-page text-text-muted'
              }`}
            >
              {ongoingSubjects.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'previous'}
            onClick={() => handleTabChange('previous')}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'previous'
                ? 'bg-bg-surface text-text-primary shadow-subtle'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <span>Previous Semester Answers</span>
            {previousSubjects.length > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === 'previous'
                    ? 'bg-accent-soft text-accent'
                    : 'bg-bg-page text-text-muted'
                }`}
              >
                {previousSubjects.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && (
        <ErrorState
          message={error}
          onRetry={() => {
            loadSubjects();
            if (activeTab === 'previous') loadPreviousMaterials();
          }}
        />
      )}

      {isLoading ? (
        <LoadingState
          message={
            activeTab === 'previous'
              ? 'Loading previous semester answers...'
              : 'Loading active subjects...'
          }
        />
      ) : activeTab === 'ongoing' ? (
        <SubjectList
          subjects={ongoingSubjects}
          emptyTitle="No ongoing semester subjects yet"
          emptyDescription="Ongoing semester subjects added and activated by administrators will appear here."
        />
      ) : previousSubjects.length === 0 && previousMaterials.length === 0 ? (
        <EmptyState
          title="No previous semester answers yet"
          description="Previous semester subjects and PDFs uploaded under Previous Sem Answers will appear here."
        />
      ) : (
        <div className="space-y-8">
          {previousSubjects.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif-heading text-xl font-semibold text-text-primary">
                Previous Semester Subjects
              </h2>
              <SubjectList subjects={previousSubjects} />
            </section>
          )}

          {previousMaterials.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif-heading text-xl font-semibold text-text-primary">
                Published Past Semester PDFs
              </h2>
              <div className="space-y-3">
                {previousMaterials.map((material) => (
                  <MaterialRow key={material.id} material={material} showSubject />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
