import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { getSubjectTintClass } from '../lib/subjectTint';
import type { SubjectWithCount } from '../types/database';

interface SubjectRowProps {
  subject: SubjectWithCount;
}

export function SubjectRow({ subject }: SubjectRowProps) {
  const countLabel =
    subject.published_count === 1 ? '1 PDF' : `${subject.published_count} PDFs`;
  const trimmedDescription = subject.description?.trim() ?? '';
  const hasDescription = trimmedDescription.length > 0;

  return (
    <Link
      to={`/library/${subject.slug}`}
      className="group flex flex-col justify-between gap-3 rounded-xl border border-border-neutral bg-bg-surface p-5 shadow-subtle transition-colors hover:border-border-strong hover:bg-bg-subtle/40 sm:flex-row sm:items-center"
    >
      <div className={`flex min-w-0 gap-3.5 ${hasDescription ? 'items-start' : 'items-center'}`}>
        <div
          className={`${hasDescription ? 'mt-0.5 ' : ''}flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${getSubjectTintClass(
            subject.slug
          )}`}
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="font-serif-heading text-lg font-medium text-text-primary group-hover:text-accent">
            {subject.name}
          </h3>
          {hasDescription && (
            <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-text-secondary">
              {trimmedDescription}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 pl-12 sm:justify-end sm:pl-0">
        <span className="rounded-full border border-border-neutral bg-bg-subtle px-3 py-1 text-xs font-medium text-text-secondary">
          {countLabel}
        </span>
        <ArrowRight
          className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
