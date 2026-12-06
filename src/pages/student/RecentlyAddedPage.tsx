import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { MaterialRow } from '../../components/MaterialRow';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SupabaseConfigNotice,
} from '../../components/StateViews';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchRecentlyAddedMaterials } from '../../services/publicLibrary';
import type { MaterialWithSubject } from '../../types/database';

export function RecentlyAddedPage() {
  const [materials, setMaterials] = useState<MaterialWithSubject[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadRecent = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRecentlyAddedMaterials(25);
      setMaterials(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recent materials.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecent();
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
          Recently Added
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary sm:text-base">
          Latest published notes and exam answers sorted by publication date.
        </p>
      </div>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && <ErrorState message={error} onRetry={loadRecent} />}

      {loading ? (
        <LoadingState message="Loading recently published materials..." />
      ) : materials.length === 0 ? (
        <EmptyState
          title="No materials available yet."
          description="Published documents will appear here automatically."
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        />
      ) : (
        <div className="space-y-3">
          {materials.map((material) => (
            <MaterialRow key={material.id} material={material} showSubject />
          ))}
        </div>
      )}
    </div>
  );
}
