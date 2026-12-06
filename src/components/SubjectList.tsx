import type { SubjectWithCount } from '../types/database';
import { SubjectRow } from './SubjectRow';
import { EmptyState } from './StateViews';

interface SubjectListProps {
  subjects: SubjectWithCount[];
  emptyTitle?: string;
  emptyDescription?: string;
}

export function SubjectList({
  subjects,
  emptyTitle = 'No subjects available yet',
  emptyDescription = 'Subjects will appear here once an administrator adds and activates them.',
}: SubjectListProps) {
  if (subjects.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="space-y-3">
      {subjects.map((subject) => (
        <SubjectRow key={subject.id} subject={subject} />
      ))}
    </div>
  );
}
