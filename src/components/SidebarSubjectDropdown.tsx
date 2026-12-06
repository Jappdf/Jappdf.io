import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronDown, ChevronRight } from 'lucide-react';
import type { SubjectWithCount } from '../types/database';

interface SidebarSubjectDropdownProps {
  subjects: SubjectWithCount[];
  isSubjectRoute: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}

/**
 * Single collapsible "Subjects" dropdown row for the student sidebar.
 * Keeps individual subjects tucked inside the dropdown until clicked,
 * matching the compact accordion tree style with an "All <count> ->" link.
 */
export function SidebarSubjectDropdown({
  subjects,
  isSubjectRoute,
  isExpanded,
  onToggle,
  onNavigate,
}: SidebarSubjectDropdownProps) {
  const showParentActive = isSubjectRoute && !isExpanded;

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
                : 'border-accent/20 bg-accent-soft text-accent'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="truncate">Subjects</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            className={`font-mono text-xs ${
              showParentActive ? 'text-nav-active-text/80' : 'text-text-muted'
            }`}
          >
            {subjects.length}
          </span>
          {isExpanded ? (
            <ChevronDown
              className="h-3.5 w-3.5 text-text-primary"
              aria-hidden="true"
            />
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
          {subjects.map((subj) => (
            <NavLink
              key={subj.id}
              to={`/library/${subj.slug}`}
              onClick={onNavigate}
              title={subj.name}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors ${
                  isActive
                    ? 'bg-nav-active-bg font-semibold text-nav-active-text shadow-subtle'
                    : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="truncate">{subj.name}</span>
                  <span
                    className={`shrink-0 font-mono text-[11px] ${
                      isActive ? 'text-nav-active-text/80' : 'text-text-muted'
                    }`}
                  >
                    {subj.published_count}
                  </span>
                </>
              )}
            </NavLink>
          ))}

          <Link
            to="/library"
            onClick={onNavigate}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[12.5px] font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <span>All {subjects.length}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
