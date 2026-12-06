const WINTER_SUBJECT_TINTS = [
  'bg-accent-soft text-accent border-accent/20',
  'bg-ice-soft text-ice-text border-ice-text/20',
  'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
  'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20',
  'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20',
  'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
] as const;

export function getSubjectTintClass(indexOrSlug: number | string): string {
  if (typeof indexOrSlug === 'number') {
    return WINTER_SUBJECT_TINTS[Math.abs(indexOrSlug) % WINTER_SUBJECT_TINTS.length];
  }
  let hash = 0;
  for (let i = 0; i < indexOrSlug.length; i += 1) {
    hash = (hash * 31 + indexOrSlug.charCodeAt(i)) | 0;
  }
  return WINTER_SUBJECT_TINTS[Math.abs(hash) % WINTER_SUBJECT_TINTS.length];
}
