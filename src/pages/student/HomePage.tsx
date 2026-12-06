import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  History,
  Library,
  Search,
  Snowflake,
} from 'lucide-react';
import { SearchBar } from '../../components/SearchBar';
import { FrostCorners } from '../../components/FrostCorners';
import { TOOLS_CATALOG } from '../../data/toolsCatalog';
import { SubjectList } from '../../components/SubjectList';
import { MaterialRow } from '../../components/MaterialRow';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SupabaseConfigNotice,
} from '../../components/StateViews';
import { categoryIconBoxClass } from '../../lib/format';
import { getRecentlyViewed, pruneRecentlyViewed, type StoredMaterialRef } from '../../lib/localLibrary';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  fetchActiveSubjects,
  fetchPublishedMaterialsByIds,
  fetchRecentlyAddedMaterials,
} from '../../services/publicLibrary';
import type { MaterialWithSubject, SubjectWithCount } from '../../types/database';

function SectionHeader({
  index,
  title,
  subtitle,
  actionTo,
  actionLabel,
}: {
  index: string;
  title: string;
  subtitle?: string;
  actionTo?: string;
  actionLabel?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-6 shrink-0 items-center rounded-md border border-border-neutral bg-bg-subtle px-2 font-mono text-[11px] font-semibold text-text-secondary">
          {index}
        </span>
        <h2 className="font-serif-heading text-2xl font-semibold text-text-primary">{title}</h2>
        <div className="hidden h-px flex-1 bg-border-neutral sm:block" aria-hidden="true" />
        {actionTo && actionLabel && (
          <Link
            to={actionTo}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border-neutral bg-bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-accent"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
      {subtitle && <p className="text-sm text-text-secondary">{subtitle}</p>}
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<SubjectWithCount[]>([]);
  const [recentMaterials, setRecentMaterials] = useState<MaterialWithSubject[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<StoredMaterialRef[]>(() =>
    getRecentlyViewed()
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadHomeData = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const localViewed = getRecentlyViewed();
      const [activeSubjects, latestMaterials, verifiedViewed] = await Promise.all([
        fetchActiveSubjects(),
        fetchRecentlyAddedMaterials(5),
        localViewed.length > 0
          ? fetchPublishedMaterialsByIds(localViewed.map((item) => item.id))
          : Promise.resolve([]),
      ]);

      setSubjects(activeSubjects);
      setRecentMaterials(latestMaterials);

      if (localViewed.length > 0) {
        const validSet = new Set(verifiedViewed.map((m) => m.id));
        const pruned = pruneRecentlyViewed(validSet);
        setRecentlyViewed(pruned);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load library content.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomeData();
  }, []);

  const handleSearch = (query: string) => {
    const q = query.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const totalPublishedCount = subjects.reduce((sum, s) => sum + s.published_count, 0);

  return (
    <div className="space-y-11">
      {/* Unboxed Airy 2-Column Editorial Hero */}
      <section className="pt-2 pb-2 lg:pt-4">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left Hero Column — directly on canvas, zero nested outer box */}
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-bg-surface px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-secondary shadow-subtle">
                <Snowflake className="h-3 w-3 text-accent" aria-hidden="true" />
                <span>YOUR STUDY MATERIALS, ALL IN ONE PLACE</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-bg-surface px-2.5 py-1 text-[11px] font-medium text-text-secondary shadow-subtle">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                <span>No account needed</span>
              </span>
            </div>

            <div className="space-y-3.5">
              <h1 className="font-serif-heading text-4xl font-semibold leading-[1.08] tracking-tight text-text-primary sm:text-5xl">
                Everything you need to prepare,{' '}
                <span className="inline-block rounded-lg bg-highlight-bg px-3 py-0.5 text-highlight-text">
                  all in one place.
                </span>
              </h1>

              <p className="font-serif-heading text-lg font-medium leading-snug text-text-secondary sm:text-xl">
                Find your notes. Explore exam answers. Learn at your own pace.
              </p>

              <p className="max-w-xl text-sm leading-relaxed text-text-secondary sm:text-base">
                Browse academic materials by subject, read PDFs directly in your browser, and
                download them whenever you need. No student account required.
              </p>
            </div>

            <div className="max-w-xl pt-1">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onSubmit={handleSearch}
                placeholder="Search notes, exam answers or subjects..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/library"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-accent-text shadow-subtle transition-colors hover:bg-accent-hover"
              >
                <Library className="h-4 w-4" aria-hidden="true" />
                <span>Browse Library</span>
              </Link>

              <Link
                to="/#browse-subjects"
                onClick={() => {
                  document
                    .getElementById('browse-subjects')
                    ?.scrollIntoView?.({ behavior: 'smooth' });
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border-neutral bg-bg-surface px-5 py-2.5 text-sm font-medium text-text-primary shadow-subtle transition-colors hover:border-border-strong hover:bg-bg-subtle"
              >
                <span>Explore Subjects</span>
                <ArrowRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right Elevated Overview Card with subtle frost corner filigree */}
          <div className="lg:col-span-5">
            <div className="frost-surface relative overflow-hidden rounded-2xl border border-border-neutral bg-bg-surface shadow-subtle">
              <FrostCorners />
              <div className="relative z-10">
                <div className="flex items-center justify-between border-b border-border-neutral bg-bg-subtle/50 px-5 py-3.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Library Overview
                  </span>
                  <span className="font-mono text-[11px] text-text-muted">Public Access</span>
                </div>

                {/* Live DB Counts */}
                <div className="grid grid-cols-2 divide-x divide-border-neutral border-b border-border-neutral">
                  <Link
                    to="/library"
                    className="group p-5 transition-colors hover:bg-bg-subtle/50"
                  >
                    <p className="text-xs font-medium text-text-muted">Active Subjects</p>
                    <p className="mt-1 font-serif-heading text-3xl font-semibold text-text-primary group-hover:text-accent">
                      {loading ? '—' : subjects.length}
                    </p>
                  </Link>

                  <Link
                    to="/recent"
                    className="group p-5 transition-colors hover:bg-bg-subtle/50"
                  >
                    <p className="text-xs font-medium text-text-muted">Published PDFs</p>
                    <p className="mt-1 font-serif-heading text-3xl font-semibold text-text-primary group-hover:text-accent">
                      {loading ? '—' : totalPublishedCount}
                    </p>
                  </Link>
                </div>

                {/* Study Formats */}
                <div className="divide-y divide-border-neutral">
                  <Link
                    to="/search?q=notes"
                    className="group flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-bg-subtle/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent-soft text-accent">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary group-hover:text-accent">
                          Lecture Notes
                        </p>
                        <p className="text-xs text-text-muted">Study guides &amp; topic notes</p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    to="/search?q=answers"
                    className="group flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-bg-subtle/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ice-text/20 bg-ice-soft text-ice-text">
                        <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary group-hover:text-accent">
                          Exam Answers
                        </p>
                        <p className="text-xs text-text-muted">Solved papers &amp; solutions</p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    to="/search?q=prev_answers"
                    className="group flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-bg-subtle/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                        <History className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary group-hover:text-accent">
                          Previous Sem Answers
                        </p>
                        <p className="text-xs text-text-muted">Past semester solutions &amp; archive</p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>
                </div>

                <Link
                  to="/favorites"
                  className="flex items-center justify-between border-t border-border-neutral bg-bg-subtle/40 px-5 py-3 text-xs font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-accent"
                >
                  <span className="flex items-center gap-2">
                    <Bookmark className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Open saved favorites</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isSupabaseConfigured && <SupabaseConfigNotice />}
      {error && <ErrorState message={error} onRetry={loadHomeData} />}

      {loading ? (
        <LoadingState message="Loading subjects and recent materials..." />
      ) : (
        <>
          {/* 01 Browse Subjects */}
          <section id="browse-subjects" className="space-y-4 scroll-mt-20">
            <SectionHeader
              index="01"
              title="Browse Subjects"
              subtitle="Select a subject to explore verified lecture notes and exam answers."
              actionTo="/library"
              actionLabel="All subjects"
            />

            <SubjectList
              subjects={subjects.slice(0, 6)}
              emptyTitle="No active subjects yet"
              emptyDescription="Subjects added and activated by administrators will appear here."
            />
          </section>

          {/* 02 Recently Added (5 latest published materials) */}
          <section className="space-y-4">
            <SectionHeader
              index="02"
              title="Recently Added"
              subtitle="The five latest published study materials across all subjects."
              actionTo="/recent"
              actionLabel="View all"
            />

            {recentMaterials.length === 0 ? (
              <EmptyState
                title="No published materials yet"
                description="Published notes and exam answers will appear here as soon as an administrator publishes them."
                icon={<Clock className="h-5 w-5" aria-hidden="true" />}
              />
            ) : (
              <div className="space-y-3">
                {recentMaterials.slice(0, 5).map((material) => (
                  <MaterialRow key={material.id} material={material} showSubject />
                ))}
              </div>
            )}
          </section>

          {/* 03 Student Tools */}
          <section className="space-y-4">
            <SectionHeader
              index="03"
              title="Student Tools"
              subtitle="Prepare, combine, or shrink study PDFs directly in your browser."
              actionTo="/tools"
              actionLabel="All tools"
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {TOOLS_CATALOG.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link
                    key={tool.id}
                    to={tool.to}
                    className="group flex items-center justify-between gap-4 rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle transition-colors hover:border-border-strong hover:bg-bg-subtle/40 sm:p-5"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${tool.tintClass}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-serif-heading text-lg font-medium text-text-primary group-hover:text-accent">
                          {tool.title}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-text-secondary sm:text-sm">
                          {tool.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </div>
          </section>

          {/* 04 Recently Viewed (from localStorage) */}
          <section className="space-y-4">
            <SectionHeader
              index="04"
              title="Recently Viewed"
              subtitle="Documents you opened on this device."
            />

            {recentlyViewed.length === 0 ? (
              <div className="winter-hatch flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-bg-surface px-6 py-10 text-center">
                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-bg-subtle text-text-muted">
                  <Eye className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="font-serif-heading text-lg font-medium text-text-primary">
                  Nothing viewed on this device yet
                </p>
                <p className="mt-1 max-w-md text-sm text-text-secondary">
                  Open any PDF in the built-in reader and it will appear here for quick access.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {recentlyViewed.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    to={`/reader/${item.id}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border-neutral bg-bg-surface p-4 shadow-subtle transition-colors hover:border-border-strong hover:bg-bg-subtle/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${categoryIconBoxClass(
                          item.category
                        )}`}
                      >
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-serif-heading text-base font-medium text-text-primary group-hover:text-accent">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-text-muted">{item.subjectName}</p>
                      </div>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* 05 How to Use */}
      <section className="space-y-4">
        <SectionHeader index="05" title="How to Use jappdf" />

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
            <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-accent/20 bg-accent-soft text-accent">
              <Search className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-text-primary">1. Find your subject</h3>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Browse active subjects or press{' '}
              <kbd className="rounded border border-border-neutral bg-bg-subtle px-1 py-0.5 font-mono text-[11px]">
                Ctrl K
              </kbd>{' '}
              to jump straight to notes or exam answers.
            </p>
          </div>

          <div className="rounded-xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
            <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ice-text/20 bg-ice-soft text-ice-text">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-text-primary">2. Read right away</h3>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Click View PDF to read documents directly inside jappdf with zoom, page jump, and
              text search.
            </p>
          </div>

          <div className="rounded-xl border border-border-neutral bg-bg-surface p-5 shadow-subtle">
            <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-neutral bg-bg-subtle text-text-primary">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-text-primary">3. Save or download</h3>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Bookmark favorites locally on your device or download PDFs whenever you need offline
              copies.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
