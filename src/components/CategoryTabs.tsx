import type { MaterialCategory } from '../types/database';

export type CategoryFilter = MaterialCategory;

interface CategoryTabsProps {
  active: CategoryFilter;
  onChange: (category: CategoryFilter) => void;
  notesCount: number;
  answersCount: number;
  prevAnswersCount?: number;
  showPrevAnswers?: boolean;
}

export function CategoryTabs({
  active,
  onChange,
  notesCount,
  answersCount,
  prevAnswersCount = 0,
  showPrevAnswers = false,
}: CategoryTabsProps) {
  const tabs: { id: CategoryFilter; label: string; count: number }[] = [
    { id: 'notes', label: 'Notes', count: notesCount },
    { id: 'answers', label: 'Exam Answers', count: answersCount },
    ...(showPrevAnswers
      ? [{ id: 'prev_answers' as const, label: 'Previous Sem Answers', count: prevAnswersCount }]
      : []),
  ];

  return (
    <div
      role="tablist"
      aria-label="Material categories"
      className="inline-flex flex-wrap gap-1 rounded-xl border border-border-neutral bg-bg-subtle p-1"
    >
      {tabs.map((tab) => {
        const selected = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={`${tab.label} (${tab.count})`}
            onClick={() => onChange(tab.id)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              selected
                ? 'bg-bg-surface text-text-primary shadow-subtle'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                selected ? 'bg-accent-soft text-accent' : 'bg-bg-page text-text-muted'
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
