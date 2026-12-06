import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Info } from 'lucide-react';
import { MaterialRow } from '../../components/MaterialRow';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SupabaseConfigNotice,
} from '../../components/StateViews';
import {
  getFavorites,
  pruneFavorites,
  removeFavorite,
  type StoredMaterialRef,
} from '../../lib/localLibrary';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchPublishedMaterialsByIds } from '../../services/publicLibrary';
import type { MaterialWithSubject } from '../../types/database';

export function FavoritesPage() {
  const [materials, setMaterials] = useState<MaterialWithSubject[]>([]);
  const [offlineFavorites, setOfflineFavorites] = useState<StoredMaterialRef[]>([]);
  const [removedCount, setRemovedCount] = useState(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadFavorites = async () => {
    const saved = getFavorites();
    if (!isSupabaseConfigured) {
      setOfflineFavorites(saved);
      setLoading(false);
      return;
    }

    if (saved.length === 0) {
      setMaterials([]);
      setRemovedCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const ids = saved.map((item) => item.id);
      const liveMaterials = await fetchPublishedMaterialsByIds(ids);
      const validIds = new Set(liveMaterials.map((item) => item.id));
      const pruned = pruneFavorites(validIds);
      const removed = saved.length - pruned.length;
      setRemovedCount(Math.max(0, removed));

      // Preserve saved order
      const byId = new Map(liveMaterials.map((m) => [m.id, m]));
      const ordered = pruned
        .map((ref) => byId.get(ref.id))
        .filter((m): m is MaterialWithSubject => Boolean(m));
      setMaterials(ordered);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify saved favorites.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFavorites();
  }, []);

  const handleFavoriteChange = (materialId: string, favorited: boolean) => {
    if (!favorited) {
      setMaterials((prev) => prev.filter((item) => item.id !== materialId));
    }
  };

  const handleRemoveOffline = (materialId: string) => {
    removeFavorite(materialId);
    setOfflineFavorites((prev) => prev.filter((item) => item.id !== materialId));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-border-neutral pb-5">
        <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">Favorites</h1>
        <p className="mt-1.5 text-sm text-text-secondary sm:text-base">
          Study materials saved on this browser. No account required.
        </p>
      </div>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && <ErrorState message={error} onRetry={loadFavorites} />}

      {removedCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border-neutral bg-bg-subtle px-4 py-3 text-sm text-text-secondary"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p>
            {removedCount === 1
              ? '1 saved document was removed from your favorites because it is no longer published.'
              : `${removedCount} saved documents were removed from your favorites because they are no longer published.`}
          </p>
        </div>
      )}

      {loading ? (
        <LoadingState message="Checking your saved favorites..." />
      ) : !isSupabaseConfigured ? (
        offlineFavorites.length === 0 ? (
          <EmptyState
            title="No saved favorites yet"
            description="Click Save on any document to keep it handy here on this device."
            icon={<Bookmark className="h-5 w-5" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-3">
            {offlineFavorites.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-surface p-4"
              >
                <div>
                  <p className="font-serif-heading text-lg font-medium text-text-primary">
                    {item.title}
                  </p>
                  <p className="text-xs text-text-muted">{item.subjectName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveOffline(item.id)}
                  className="rounded-lg border border-border-neutral px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-bg-subtle"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )
      ) : materials.length === 0 ? (
        <EmptyState
          title="No saved favorites yet"
          description="Browse subjects or search the library and click Save on materials you want to revisit."
          icon={<Bookmark className="h-5 w-5" aria-hidden="true" />}
          action={
            <Link
              to="/library"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-text hover:bg-accent-hover"
            >
              Browse Library
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {materials.map((material) => (
            <MaterialRow
              key={material.id}
              material={material}
              showSubject
              onFavoriteChange={handleFavoriteChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
