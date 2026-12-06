import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronDown, ChevronRight } from 'lucide-react';
import { getSubjectTintClass } from '../lib/subjectTint';
import type { MaterialWithSubject, SubjectWithCount } from '../types/database';

export interface SubjectMaterialsEntry {
  loading: boolean;
  error: boolean;
  materials: MaterialWithSubject[];
}

interface SidebarSubjectDropdownProps {
  subject: SubjectWithCount;
  isActiveRoute: boolean;
  isExpanded: boolean;
  materialsEntry?: SubjectMaterialsEntry;
  onToggle: (subject: SubjectWithCount) => void;
  onNavigate: () => void;
}

const MAX_DROPDOWN_MATERIALS = 4;

/**
 * Accordion dropdown item for a subject in the student sidebar, showing recent PDFs
 * and a direct "All <count>" link inside a subtle vertical guide rail.
 */
export function SidebarSubjectDropdown({
  subject,
  isActiveRoute,
  isExpanded,
  materialsEntry,
  onToggle,
  onNavigate,
}: SidebarSubjectDropdownProps) {
  const materials = materialsEntry?.materials ?? [];
  const isLoading = Boolean(materialsEntry?.loading);
  const previewMaterials = materials.slice(0, MAX_DROPDOWN_MATERIALS);

  return (
    <div>
      <button
        type="button"
        onClick={() => onToggle(subject)}
        aria-expanded={isExpanded}
        className={`group flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
          isActiveRoute
            ? 'bg-nav-active-bg font-semibold text-nav-active-text shadow-subtle'
            : isExpanded
              ? 'bg-bg-hover/70 font-semibold text-text-primary'
              : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-semibold ${getSubjectTintClass(
              subject.slug
            )}`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="truncate">{subject.name}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            className={`font-mono text-xs ${
              isActiveRoute ? 'text-nav-active-text/80' : 'text-text-muted'
            }`}
          >
            {subject.published_count}
          </span>
          {isExpanded ? (
            <ChevronDown
              className={`h-3.5 w-3.5 ${
                isActiveRoute ? 'text-nav-active-text' : 'text-text-primary'
              }`}
              aria-hidden="true"
            />
          ) : (
            <ChevronRight
              className={`h-3.5 w-3.5 ${
                isActiveRoute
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
          {isLoading ? (
            <p className="px-2 py-1.5 text-xs text-text-muted">Loading PDFs...</p>
          ) : previewMaterials.length > 0 ? (
            previewMaterials.map((mat) => (
              <NavLink
                key={mat.id}
                to={`/reader/${mat.id}`}
                onClick={onNavigate}
                title={`${mat.title} (${
                  mat.category === 'notes' ? 'Lecture Notes' : 'Exam Answers'
                })`}
                className={({ isActive }) =>
                  `block truncate rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-nav-active-bg text-nav-active-text shadow-subtle'
                      : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  }`
                }
              >
                {mat.title}
              </NavLink>
            ))
          ) : (
            <>
              <Link
                to={`/library/${subject.slug}?tab=notes`}
                onClick={onNavigate}
                className="block truncate rounded-md px-2 py-1.5 text-[13px] font-medium text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
              >
                Lecture Notes
              </Link>
              <Link
                to={`/library/${subject.slug}?tab=answers`}
                onClick={onNavigate}
                className="block truncate rounded-md px-2 py-1.5 text-[13px] font-medium text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
              >
                Exam Answers
              </Link>
            </>
          )}

          <Link
            to={`/library/${subject.slug}`}
            onClick={onNavigate}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[12.5px] font-medium text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            <span>All {subject.published_count}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
