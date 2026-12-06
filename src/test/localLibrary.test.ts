import { beforeEach, describe, expect, it } from 'vitest';
import {
  getFavorites,
  getRecentlyViewed,
  isFavorite,
  pruneFavorites,
  pruneRecentlyViewed,
  recordRecentlyViewed,
  toggleFavorite,
} from '../lib/localLibrary';

describe('Local student library (Favorites & Recently Viewed)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('toggles favorites and prunes deleted or unpublished material IDs', () => {
    const added = toggleFavorite({
      id: 'mat-1',
      title: 'Calculus Notes',
      category: 'notes',
      subjectName: 'Mathematics',
      subjectSlug: 'mathematics',
      fileSize: 1024,
      publishedAt: '2026-12-01T00:00:00Z',
    });
    expect(added).toBe(true);
    expect(isFavorite('mat-1')).toBe(true);

    toggleFavorite({
      id: 'mat-2',
      title: 'Past Exam 2025',
      category: 'answers',
      subjectName: 'Mathematics',
      subjectSlug: 'mathematics',
      fileSize: 2048,
      publishedAt: '2026-12-02T00:00:00Z',
    });
    expect(getFavorites()).toHaveLength(2);

    // Simulate mat-1 being unpublished or deleted on backend
    const remaining = pruneFavorites(new Set(['mat-2']));
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('mat-2');
    expect(isFavorite('mat-1')).toBe(false);
  });

  it('records recently viewed without duplicates and prunes unavailable items', () => {
    recordRecentlyViewed({
      id: 'mat-a',
      title: 'Doc A',
      category: 'notes',
      subjectName: 'Physics',
      subjectSlug: 'physics',
      fileSize: 512,
      publishedAt: '2026-12-01T00:00:00Z',
    });
    recordRecentlyViewed({
      id: 'mat-b',
      title: 'Doc B',
      category: 'answers',
      subjectName: 'Physics',
      subjectSlug: 'physics',
      fileSize: 512,
      publishedAt: '2026-12-02T00:00:00Z',
    });
    recordRecentlyViewed({
      id: 'mat-a',
      title: 'Doc A',
      category: 'notes',
      subjectName: 'Physics',
      subjectSlug: 'physics',
      fileSize: 512,
      publishedAt: '2026-12-01T00:00:00Z',
    });

    const list = getRecentlyViewed();
    expect(list.map((x) => x.id)).toEqual(['mat-a', 'mat-b']);

    const pruned = pruneRecentlyViewed(new Set(['mat-a']));
    expect(pruned.map((x) => x.id)).toEqual(['mat-a']);
  });
});
