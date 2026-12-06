import { Link } from 'react-router-dom';
import { getToolCategoryLabel, type ToolCatalogEntry } from '../data/toolsCatalog';

interface ToolsDirectoryCardProps {
  tools: ToolCatalogEntry[];
  showDescription?: boolean;
}

/**
 * Numbered 2-column directory card presenting tools cleanly (01, 02, ...).
 */
export function ToolsDirectoryCard({
  tools,
  showDescription = false,
}: ToolsDirectoryCardProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-neutral bg-bg-surface px-4 py-2 shadow-subtle sm:px-6">
      <div className="grid sm:grid-cols-2 sm:gap-x-8">
        {tools.map((tool, index) => {
          const Icon = tool.icon;
          const indexLabel = String(index + 1).padStart(2, '0');
          const categoryLabel = getToolCategoryLabel(tool.category);

          return (
            <Link
              key={tool.id}
              to={tool.to}
              className="group flex items-center gap-3.5 border-b border-border-neutral py-4 transition-colors last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0 hover:bg-bg-subtle/35 sm:rounded-xl sm:px-2"
            >
              <span className="w-6 shrink-0 font-mono text-xs font-semibold text-text-muted">
                {indexLabel}
              </span>

              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${tool.tintClass}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text-primary group-hover:text-accent">
                  {tool.title}
                </p>
                <p className="truncate text-xs text-text-muted">
                  {showDescription ? `${categoryLabel} · ${tool.tag}` : categoryLabel}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
