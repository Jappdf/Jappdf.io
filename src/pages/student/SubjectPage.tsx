import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { CategoryTabs, type CategoryFilter } from '../../components/CategoryTabs';
import { MaterialRow } from '../../components/MaterialRow';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SupabaseConfigNotice,
} from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import { categoryLabel } from '../../lib/format';
import { fetchSubjectWithMaterials } from '../../services/publicLibrary';
import type { MaterialWithSubject, Subject } from '../../types/database';

function parseRequestedTab(param: string | null): CategoryFilter | null {
  if (param === 'notes' || param === 'answers' || param === 'prev_answers') return param;
  return null;
}

export function SubjectPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const requestedTab = parseRequestedTab(searchParams.get('tab'));
  const [subject, setSubject] = useState<Subject | null>(null);
  const [materials, setMaterials] = useState<MaterialWithSubject[]>([]);
  const [activeTab, setActiveTab] = useState<CategoryFilter>(() => requestedTab ?? 'notes');
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadSubject = async () => {
    if (!isSupabaseConfigured || !slug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await fetchSubjectWithMaterials(slug);
      setSubject(result.subject);
      setMaterials(result.materials);

      const isPreviousSubject = result.subject?.semester_type === 'previous';

      // Only honor ?tab=prev_answers on Previous Semester subjects; ongoing subjects show Notes & Exam Answers
      if (requestedTab && (requestedTab !== 'prev_answers' || isPreviousSubject)) {
        setActiveTab(requestedTab);
      } else {
        const hasNotes = result.materials.some((m) => m.category === 'notes');
        const hasAnswers = result.materials.some((m) => m.category === 'answers');
        const hasPrevAnswers = result.materials.some((m) => m.category === 'prev_answers');
        if (hasNotes) {
          setActiveTab('notes');
        } else if (hasAnswers) {
          setActiveTab('answers');
        } else if (isPreviousSubject && hasPrevAnswers) {
          setActiveTab('prev_answers');
        } else {
          setActiveTab('notes');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subject materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubject();
  }, [slug]);

  useEffect(() => {
    if (!requestedTab) return;
    if (requestedTab === 'prev_answers' && subject?.semester_type !== 'previous') {
      return;
    }
    setActiveTab(requestedTab);
  }, [requestedTab, subject?.semester_type]);

  const notesMaterials = useMemo(
    () => materials.filter((item) => item.category === 'notes'),
    [materials]
  );
  const answersMaterials = useMemo(
    () => materials.filter((item) => item.category === 'answers'),
    [materials]
  );
  const prevAnswersMaterials = useMemo(
    () => materials.filter((item) => item.category === 'prev_answers'),
    [materials]
  );

  const displayedMaterials = useMemo(() => {
    if (activeTab === 'notes') return notesMaterials;
    if (activeTab === 'answers') return answersMaterials;
    return prevAnswersMaterials;
  }, [activeTab, notesMaterials, answersMaterials, prevAnswersMaterials]);

  return (
    <div className="space-y-6">
      {/* Breadcrumb navigation */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-text-muted">
        <Link to="/" className="hover:text-text-primary">
          Home
        </Link>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        <Link
          to={subject?.semester_type === 'previous' ? '/library?tab=previous' : '/library'}
          className="hover:text-text-primary"
        >
          {subject?.semester_type === 'previous' ? 'Previous Semester Answers' : 'Browse Library'}
        </Link>
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="font-medium text-text-primary">
          {subject?.name ?? slug}
        </span>
      </nav>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && <ErrorState message={error} onRetry={loadSubject} />}

      {loading ? (
        <LoadingState message="Loading subject materials..." />
      ) : !subject ? (
        <EmptyState
          title="Subject not found"
          description="This subject may have been deactivated or does not exist."
          action={
            <Link
              to="/library"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
            >
              Browse all subjects
            </Link>
          }
        />
      ) : (
        <>
          <div className="border-b border-border-neutral pb-5">
            <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
              {subject.name}
            </h1>
            {subject.description && (
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-secondary sm:text-base">
                {subject.description}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CategoryTabs
              active={activeTab}
              onChange={setActiveTab}
              notesCount={notesMaterials.length}
              answersCount={answersMaterials.length}
              prevAnswersCount={prevAnswersMaterials.length}
              showPrevAnswers={subject.semester_type === 'previous'}
            />
            <p className="text-xs text-text-muted">
              Showing {displayedMaterials.length}{' '}
              {displayedMaterials.length === 1 ? 'document' : 'documents'}
            </p>
          </div>

          {displayedMaterials.length === 0 ? (
            <EmptyState
              title="No materials available yet."
              description={`No published ${categoryLabel(activeTab)} have been added to ${subject.name} yet.`}
            />
          ) : (
            <div className="space-y-3">
              {displayedMaterials.map((material) => (
                <MaterialRow key={material.id} material={material} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
