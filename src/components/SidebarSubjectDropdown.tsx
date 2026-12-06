import { BookOpen } from 'lucide-react';
import { SidebarAccordionList } from './SidebarAccordionList';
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
 */
export function SidebarSubjectDropdown({
  subjects,
  isSubjectRoute,
  isExpanded,
  onToggle,
  onNavigate,
}: SidebarSubjectDropdownProps) {
  return (
    <SidebarAccordionList
      title="Subjects"
      count={subjects.length}
      icon={BookOpen}
      tintClass="border-accent/20 bg-accent-soft text-accent"
      isGroupRouteActive={isSubjectRoute}
      isExpanded={isExpanded}
      items={subjects.map((subj) => ({
        to: `/library/${subj.slug}`,
        label: subj.name,
        badge: subj.published_count,
      }))}
      allHref="/library"
      onToggle={onToggle}
      onNavigate={onNavigate}
    />
  );
}
