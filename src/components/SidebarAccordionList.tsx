import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';

export interface SidebarAccordionItem {
  to: string;
  label: string;
  badge?: string | number;
}

interface SidebarAccordionListProps {
  title: string;
  count: number;
  icon: LucideIcon;
  tintClass: string;
  isGroupRouteActive: boolean;
  isExpanded: boolean;
  items: SidebarAccordionItem[];
  allHref: string;
  onToggle: () => void;
  onNavigate: () => void;
}

/**
 * Shared collapsible accordion section used for Subjects and Tools groups in the sidebar.
 */
export function SidebarAccordionList({
  title,
  count,
  icon: Icon,
  tintClass,
  isGroupRouteActive,
  isExpanded,
  items,
  allHref,
  onToggle,
  onNavigate,
}: SidebarAccordionListProps) {
  const { pathname, search } = useLocation();
  const currentUrl = `${pathname}${search}`;
  const showParentActive = isGroupRouteActive && !isExpanded;

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        className={`group flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
          showParentActive
            ? 'bg-nav-active-bg font-semibold text-nav-active-text shadow-subtle'
            : isExpanded
              ? 'bg-bg-hover/70 font-semibold text-text-primary'
              : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
              showParentActive
                ? 'border-nav-active-text/25 bg-nav-active-text/10 text-nav-active-text'
                : tintClass
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="truncate">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            className={`font-mono text-xs ${
              showParentActive ? 'text-nav-active-text/80' : 'text-text-muted'
            }`}
          >
            {count}
          </span>
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-text-primary" aria-hidden="true" />
          ) : (
            <ChevronRight
              className={`h-3.5 w-3.5 ${
                showParentActive
                  ? 'text-nav-active-text'
                  : 'text-text-muted group-hover:text-text-primary'
              }`}
              aria-hidden="true"
            />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="ml-[21px] mt-1 mb-1.5 space-y-0.5 border-l border-border-neutral pl-3.5 py-0.5">
          {items.map((item) => {
            const active = pathname === item.to || currentUrl === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                title={item.label}
                className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors ${
                  active
                    ? 'bg-nav-active-bg font-semibold text-nav-active-text shadow-subtle'
                    : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                }`}
              >
                <span className="truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`shrink-0 font-mono text-[11px] ${
                      active ? 'text-nav-active-text/80' : 'text-text-muted'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          <Link
            to={allHref}
            onClick={onNavigate}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[12.5px] font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <span>All {count}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
