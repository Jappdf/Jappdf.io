import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SidebarNavGroup, type SidebarNavItem } from './SidebarNavGroup';
import { useSidebar } from '../context/SidebarContext';

interface MobileNavigationDrawerProps {
  items: SidebarNavItem[];
  brandTo?: string;
  portalLabel?: string;
  topSlot?: ReactNode;
  secondarySection?: ReactNode;
  footer?: ReactNode;
}

export function MobileNavigationDrawer({
  items,
  brandTo = '/',
  portalLabel,
  topSlot,
  secondarySection,
  footer,
}: MobileNavigationDrawerProps) {
  const { isMobileOpen, closeMobile } = useSidebar();
  const { pathname } = useLocation();

  useEffect(() => {
    closeMobile();
  }, [pathname, closeMobile]);

  return (
    <div
      className={`fixed inset-0 z-50 lg:hidden ${
        isMobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      aria-hidden={!isMobileOpen}
    >
      {/* Backdrop */}
      <div
        onClick={closeMobile}
        className={`fixed inset-0 bg-black/45 transition-opacity duration-200 ${
          isMobileOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Slide-in Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={portalLabel ? `${portalLabel} mobile navigation` : 'Mobile navigation'}
        className={`fixed inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-border-neutral bg-bg-sidebar shadow-elevated transition-transform duration-200 ease-out ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border-neutral px-4">
          <BrandMark to={brandTo} subtitle={portalLabel} />
          <button
            type="button"
            onClick={closeMobile}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {topSlot && <div className="border-b border-border-neutral px-3 py-3">{topSlot}</div>}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map((item) => {
            if (item.children && item.children.length > 0) {
              return (
                <SidebarNavGroup
                  key={item.to}
                  item={item}
                  size="mobile"
                  onNavigate={closeMobile}
                />
              );
            }

            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={closeMobile}
                className={({ isActive }) =>
                  `flex min-h-[46px] items-center gap-3 rounded-lg px-3.5 text-base font-medium transition-colors ${
                    isActive
                      ? 'bg-nav-active-bg text-nav-active-text shadow-subtle'
                      : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-bg-subtle px-2 py-0.5 font-mono text-xs font-medium text-text-muted">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}

          {secondarySection && <div className="pt-4">{secondarySection}</div>}
        </nav>

        {footer && <div className="border-t border-border-neutral p-4">{footer}</div>}
      </aside>
    </div>
  );
}
