import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';
import { useSidebar } from '../context/SidebarContext';

interface HeaderProps {
  title?: string;
  brandTo?: string;
  portalLabel?: string;
  rightSlot?: ReactNode;
}

export function Header({ title, brandTo = '/', portalLabel, rightSlot }: HeaderProps) {
  const { openMobile, isMobileOpen } = useSidebar();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border-neutral bg-bg-surface/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={openMobile}
          aria-label="Open navigation menu"
          aria-expanded={isMobileOpen}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border-neutral bg-bg-surface text-text-primary transition-colors hover:bg-bg-subtle lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="lg:hidden">
          <BrandMark to={brandTo} subtitle={portalLabel} />
        </div>

        {title && (
          <span className="hidden truncate text-sm font-medium text-text-secondary lg:inline">
            {title}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {rightSlot}
        <div className="lg:hidden">
          <ThemeToggle compact />
        </div>
      </div>
    </header>
  );
}
