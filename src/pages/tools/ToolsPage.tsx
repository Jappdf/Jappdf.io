import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import {
  getToolsByCategory,
  TOOL_CATEGORIES,
  TOOLS_CATALOG,
  type ToolCategoryId,
} from '../../data/toolsCatalog';
import { ToolsDirectoryCard } from '../../components/ToolsDirectoryCard';

type CategoryFilter = 'all' | ToolCategoryId;

export function ToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const catParam = searchParams.get('category');
  const activeCategory: CategoryFilter =
    catParam === 'images' || catParam === 'pdf' || catParam === 'word' ? catParam : 'all';

  const filteredTools =
    activeCategory === 'all' ? TOOLS_CATALOG : getToolsByCategory(activeCategory);

  const handleSelectCategory = (next: CategoryFilter) => {
    if (next === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ category: next });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border-neutral pb-5">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>100% browser-based · files never leave your device</span>
          </div>
          <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
            Student Tools
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-text-secondary sm:text-base">
            Fast image, PDF, and Word utilities built right into Jappdf so you can convert, edit,
            merge, and compress study files locally without ads or uploads.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Tool categories"
          className="inline-flex w-fit flex-wrap gap-1 rounded-xl border border-border-neutral bg-bg-subtle p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={() => handleSelectCategory('all')}
            className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              activeCategory === 'all'
                ? 'bg-bg-surface text-text-primary shadow-subtle'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <span>All Tools</span>
            <span className="rounded-full bg-bg-page px-2 py-0.5 text-xs text-text-muted">
              {TOOLS_CATALOG.length}
            </span>
          </button>

          {TOOL_CATEGORIES.map((cat) => {
            const count = getToolsByCategory(cat.id).length;
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleSelectCategory(cat.id)}
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  selected
                    ? 'bg-bg-surface text-text-primary shadow-subtle'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>{cat.label}</span>
                <span className="rounded-full bg-bg-page px-2 py-0.5 text-xs text-text-muted">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <ToolsDirectoryCard tools={filteredTools} showDescription />

      <div className="grid gap-4 sm:grid-cols-2">
        {filteredTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.id}
              to={tool.to}
              className="group flex flex-col justify-between gap-4 rounded-2xl border border-border-neutral bg-bg-surface p-5 shadow-subtle transition-colors hover:border-border-strong hover:bg-bg-subtle/40"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${tool.tintClass}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-border-neutral bg-bg-subtle px-2.5 py-0.5 font-mono text-[11px] font-medium text-text-muted">
                    {tool.tag}
                  </span>
                </div>
                <div>
                  <h2 className="font-serif-heading text-lg font-semibold text-text-primary group-hover:text-accent">
                    {tool.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                    {tool.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border-neutral pt-3 text-xs font-semibold text-accent">
                <span>Open tool</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
