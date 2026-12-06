import type { MaterialCategory } from '../types/database';

const FAVORITES_KEY = 'jappdf_favorites_v1';
const RECENTLY_VIEWED_KEY = 'jappdf_recently_viewed_v1';
const MAX_RECENTLY_VIEWED = 12;

export interface StoredMaterialRef {
  id: string;
  title: string;
  category: MaterialCategory;
  subjectName: string;
  subjectSlug: string;
  fileSize: number | null;
  publishedAt: string | null;
  savedAt: string;
}

function readList(key: string): StoredMaterialRef[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredMaterialRef =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
    );
  } catch {
    return [];
  }
}

function writeList(key: string, items: StoredMaterialRef[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function getFavorites(): StoredMaterialRef[] {
  return readList(FAVORITES_KEY);
}

export function isFavorite(materialId: string): boolean {
  return getFavorites().some((item) => item.id === materialId);
}

export function toggleFavorite(ref: Omit<StoredMaterialRef, 'savedAt'>): boolean {
  const existing = getFavorites();
  const exists = existing.some((item) => item.id === ref.id);
  if (exists) {
    writeList(
      FAVORITES_KEY,
      existing.filter((item) => item.id !== ref.id)
    );
    return false;
  }
  const next: StoredMaterialRef[] = [
    { ...ref, savedAt: new Date().toISOString() },
    ...existing,
  ];
  writeList(FAVORITES_KEY, next);
  return true;
}

export function removeFavorite(materialId: string): void {
  const existing = getFavorites();
  writeList(
    FAVORITES_KEY,
    existing.filter((item) => item.id !== materialId)
  );
}

export function pruneFavorites(validIds: Set<string>): StoredMaterialRef[] {
  const existing = getFavorites();
  const filtered = existing.filter((item) => validIds.has(item.id));
  if (filtered.length !== existing.length) {
    writeList(FAVORITES_KEY, filtered);
  }
  return filtered;
}

export function getRecentlyViewed(): StoredMaterialRef[] {
  return readList(RECENTLY_VIEWED_KEY);
}

export function recordRecentlyViewed(ref: Omit<StoredMaterialRef, 'savedAt'>): void {
  const existing = getRecentlyViewed().filter((item) => item.id !== ref.id);
  const next: StoredMaterialRef[] = [
    { ...ref, savedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, MAX_RECENTLY_VIEWED);
  writeList(RECENTLY_VIEWED_KEY, next);
}

export function pruneRecentlyViewed(validIds: Set<string>): StoredMaterialRef[] {
  const existing = getRecentlyViewed();
  const filtered = existing.filter((item) => validIds.has(item.id));
  if (filtered.length !== existing.length) {
    writeList(RECENTLY_VIEWED_KEY, filtered);
  }
  return filtered;
}
