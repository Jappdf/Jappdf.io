import { useEffect, useState } from 'react';
import { SubjectList } from '../../components/SubjectList';
import { ErrorState, LoadingState, SupabaseConfigNotice } from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchActiveSubjects } from '../../services/publicLibrary';
import type { SubjectWithCount } from '../../types/database';

export function LibraryPage() {
  const [subjects, setSubjects] = useState<SubjectWithCount[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadSubjects = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchActiveSubjects();
      setSubjects(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
          Browse Library
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary sm:text-base">
          All active academic subjects. Open a subject to read Notes or Exam Answers.
        </p>
      </div>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && <ErrorState message={error} onRetry={loadSubjects} />}

      {loading ? (
        <LoadingState message="Loading active subjects..." />
      ) : (
        <SubjectList subjects={subjects} />
      )}
    </div>
  );
}
