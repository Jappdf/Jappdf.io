import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Bookmark,
  BookOpen,
  ChevronRight,
  Clock,
  Home,
  Library,
  Search,
  ShieldCheck,
  Snowflake,
} from 'lucide-react';
import { CollapsibleSidebar, type SidebarNavItem } from '../components/CollapsibleSidebar';
import { MobileNavigationDrawer } from '../components/MobileNavigationDrawer';
import { Header } from '../components/Header';
import { ThemeToggle } from '../components/ThemeToggle';
import { QuickSearchModal } from '../components/QuickSearchModal';
import { SnowfallOverlay } from '../components/SnowfallOverlay';
import { TOOLS_CATALOG } from '../data/toolsCatalog';
import { useSidebar } from '../context/SidebarContext';
import { getSubjectTintClass } from '../lib/subjectTint';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchActiveSubjects } from '../services/publicLibrary';
import type { SubjectWithCount } from '../types/database';

export function StudentLayout() {
  const { closeMobile } = useSidebar();
  const [subjects, setSubjects] = useState<SubjectWithCount[]>([]);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(() => {
    try {
      return window.localStorage.getItem('jappdf_snow') !== 'off';
    } catch {
      return true;
    }
  });

  const toggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('jappdf_snow', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { to: '/', label: 'Home', icon: Home, end: true },
      { to: '/library', label: 'Browse Library', icon: Library },
      { to: '/recent', label: 'Recently Added', icon: Clock },
      { to: '/favorites', label: 'Favorites', icon: Bookmark },
    ],
    []
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    fetchActiveSubjects()
      .then((list) => {
        if (active) setSubjects(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const renderSidebarSubjects = (collapsed: boolean) => {
    if (collapsed) {
      return (
        <div className="space-y-3 border-t border-border-neutral pt-3">
          <div className="space-y-1">
            {TOOLS_CATALOG.map((tool) => {
              const Icon = tool.icon;
              return (
                <NavLink
                  key={tool.id}
                  to={tool.to}
                  className={({ isActive }) =>
                    `group relative flex h-9 w-full items-center justify-center rounded-lg transition-colors ${
                      isActive ? 'bg-nav-active-bg' : 'hover:bg-bg-hover'
                    }`
                  }
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md border ${tool.tintClass}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md border border-border-neutral bg-bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary opacity-0 shadow-elevated transition-opacity group-hover:opacity-100"
                  >
                    {tool.shortTitle}
                  </span>
                </NavLink>
              );
            })}
          </div>

          {subjects.length > 0 && (
            <div className="space-y-1 border-t border-border-neutral pt-3">
              {subjects.slice(0, 6).map((subj) => (
                <NavLink
                  key={subj.id}
                  to={`/library/${subj.slug}`}
                  className={({ isActive }) =>
                    `group relative flex h-9 w-full items-center justify-center rounded-lg transition-colors ${
                      isActive ? 'bg-nav-active-bg' : 'hover:bg-bg-hover'
                    }`
                  }
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md border text-[11px] font-semibold ${getSubjectTintClass(
                      subj.slug
                    )}`}
                  >
                    {subj.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md border border-border-neutral bg-bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary opacity-0 shadow-elevated transition-opacity group-hover:opacity-100"
                  >
                    {subj.name} ({subj.published_count})
                  </span>
                </NavLink>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="space-y-1.5 border-t border-border-neutral pt-3">
          <div className="flex items-center justify-between px-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Tools
            </span>
            <Link
              to="/tools"
              onClick={closeMobile}
              className="text-[11px] font-medium text-accent hover:underline"
            >
              All
            </Link>
          </div>
          <div className="space-y-0.5">
            {TOOLS_CATALOG.map((tool) => {
              const Icon = tool.icon;
              return (
                <NavLink
                  key={tool.id}
                  to={tool.to}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `group flex min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-nav-active-bg text-nav-active-text shadow-subtle'
                        : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${tool.tintClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="truncate">{tool.shortTitle}</span>
                      </span>
                      <ChevronRight
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive
                            ? 'text-nav-active-text'
                            : 'text-text-muted group-hover:text-text-primary'
                        }`}
                        aria-hidden="true"
                      />
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>

        {subjects.length > 0 && (
          <div className="space-y-1.5 border-t border-border-neutral pt-3">
            <div className="flex items-center justify-between px-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Subjects
              </span>
              <Link to="/library" className="text-[11px] font-medium text-accent hover:underline">
                All
              </Link>
            </div>
            <div className="space-y-0.5">
              {subjects.slice(0, 8).map((subj) => (
                <NavLink
                  key={subj.id}
                  to={`/library/${subj.slug}`}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `group flex min-h-[38px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-nav-active-bg text-nav-active-text shadow-subtle'
                        : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-semibold ${getSubjectTintClass(
                            subj.slug
                          )}`}
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="truncate">{subj.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`font-mono text-xs ${
                            isActive ? 'text-nav-active-text/80' : 'text-text-muted'
                          }`}
                        >
                          {subj.published_count}
                        </span>
                        <ChevronRight
                          className={`h-3.5 w-3.5 ${
                            isActive
                              ? 'text-nav-active-text'
                              : 'text-text-muted group-hover:text-text-primary'
                          }`}
                          aria-hidden="true"
                        />
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-bg-page text-text-primary">
      <SnowfallOverlay enabled={snowEnabled} />
      <CollapsibleSidebar
        items={navItems}
        brandTo="/"
        topSlot={(collapsed) =>
          collapsed ? (
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              aria-label="Quick search"
              title="Quick search (Ctrl+K)"
              className="flex h-10 w-full items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
            >
              <Search className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border border-border-neutral bg-bg-surface px-3 py-1.5 text-xs font-medium text-text-muted shadow-subtle transition-colors hover:border-border-strong hover:text-text-primary"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Search library</span>
              </span>
              <kbd className="rounded border border-border-neutral bg-bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                Ctrl K
              </kbd>
            </button>
          )
        }
        secondarySection={renderSidebarSubjects}
        footer={(collapsed) => (
          <div className="space-y-2">
            <ThemeToggle compact={collapsed} />
            {!collapsed ? (
              <Link
                to="/admin"
                className="flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:bg-bg-subtle hover:text-text-primary"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Portal</span>
              </Link>
            ) : (
              <Link
                to="/admin"
                title="Admin Portal"
                aria-label="Admin Portal"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-neutral bg-bg-page text-text-muted transition-colors hover:bg-bg-subtle hover:text-text-primary"
              >
                <ShieldCheck className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
      />

      <MobileNavigationDrawer
        items={navItems}
        brandTo="/"
        topSlot={
          <button
            type="button"
            onClick={() => {
              closeMobile();
              setQuickSearchOpen(true);
            }}
            className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-border-neutral bg-bg-page px-3 text-sm text-text-secondary"
          >
            <span className="flex items-center gap-2">
              <Search className="h-4 w-4 text-text-muted" aria-hidden="true" />
              <span>Search notes &amp; subjects...</span>
            </span>
          </button>
        }
        secondarySection={renderSidebarSubjects(false)}
        footer={
          <div className="space-y-2.5">
            <ThemeToggle />
            <Link
              to="/admin"
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-border-neutral bg-bg-page px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Admin Portal</span>
            </Link>
          </div>
        }
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title="Notes and exam answers, shared so we can prepare together."
          brandTo="/"
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSnow}
                aria-pressed={snowEnabled}
                title={snowEnabled ? 'Pause snowfall effect' : 'Enable snowfall effect'}
                className={`hidden h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors sm:inline-flex ${
                  snowEnabled
                    ? 'border-border-neutral bg-ice-soft text-ice-text hover:border-border-strong'
                    : 'border-border-neutral bg-bg-page text-text-muted hover:text-text-primary'
                }`}
              >
                <Snowflake className="h-3 w-3" aria-hidden="true" />
                <span>{snowEnabled ? 'Snow On' : 'Snow Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickSearchOpen(true)}
                aria-label="Open quick search"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-neutral bg-bg-page px-2.5 text-xs font-medium text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Quick search</span>
              </button>
            </div>
          }
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <Outlet />
        </main>

        <footer className="border-t border-border-neutral bg-bg-surface/70 px-4 py-5 sm:px-6 lg:px-10">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2">
              <span className="font-serif-heading text-sm font-semibold text-text-primary">
                jappdf
              </span>
              <span>— Notes and exam answers, shared so we can prepare together.</span>
            </p>
            <div className="flex items-center gap-4">
              <Link to="/library" className="hover:text-text-primary">
                Browse Library
              </Link>
              <Link to="/search" className="hover:text-text-primary">
                Search
              </Link>
              <Link to="/admin" className="hover:text-text-primary">
                Admin Portal
              </Link>
            </div>
          </div>
        </footer>
      </div>

      <QuickSearchModal
        open={quickSearchOpen}
        onClose={() => setQuickSearchOpen(false)}
        subjects={subjects}
      />
    </div>
  );
}
