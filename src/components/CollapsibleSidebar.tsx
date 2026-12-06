import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SidebarNavGroup, type SidebarNavItem } from './SidebarNavGroup';
import { useSidebar } from '../context/SidebarContext';

export type { SidebarNavItem, SidebarNavChild } from './SidebarNavGroup';

interface CollapsibleSidebarProps {
  items: SidebarNavItem[];
  brandTo?: string;
  portalLabel?: string;
  topSlot?: (collapsed: boolean) => ReactNode;
  secondarySection?: (collapsed: boolean) => ReactNode;
  footer?: (collapsed: boolean) => ReactNode;
}

export function CollapsibleSidebar({
  items,
  brandTo = '/',
  portalLabel,
  topSlot,
  secondarySection,
  footer,
}: CollapsibleSidebarProps) {
  const { isCollapsed, toggleCollapsed } = useSidebar();

  return (
    <aside
      aria-label={portalLabel ? `${portalLabel} navigation` : 'Primary navigation'}
      className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-border-neutral bg-bg-sidebar transition-[width] duration-200 ease-in-out ${
        isCollapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'
      }`}
    >
      <div className="sticky top-0 flex h-screen flex-col">
        {/* Top brand + collapse toggle */}
        <div
          className={`flex h-16 items-center border-b border-border-neutral ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!isCollapsed && <BrandMark to={brandTo} subtitle={portalLabel} />}
          {isCollapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="group relative flex h-10 w-10 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-bg-subtle hover:text-text-primary"
              aria-label="Expand sidebar"
              aria-expanded={false}
            >
              <PanelLeftOpen className="h-5 w-5" />
              <span className="pointer-events-none absolute left-full z-50 ml-2.5 whitespace-nowrap rounded-md border border-border-neutral bg-bg-surface px-2.5 py-1 text-xs font-medium text-text-primary opacity-0 shadow-elevated transition-opacity group-hover:opacity-100">
                Expand sidebar
              </span>
            </button>
          )}
          {!isCollapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="flex h-8 w-8 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg-subtle hover:text-text-primary"
              aria-label="Collapse sidebar"
              aria-expanded={true}
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Optional Top Search / Action Slot */}
        {topSlot && (
          <div className="border-b border-border-neutral px-3 py-2.5">{topSlot(isCollapsed)}</div>
        )}

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map((item) => {
            if (!isCollapsed && item.children && item.children.length > 0) {
              return <SidebarNavGroup key={item.to} item={item} size="desktop" />;
            }

            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `group relative flex min-h-[42px] items-center rounded-lg text-sm font-medium transition-colors ${
                    isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-nav-active-bg text-nav-active-text shadow-subtle'
                      : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        isActive
                          ? 'text-nav-active-text'
                          : 'text-text-muted group-hover:text-text-primary'
                      }`}
                      aria-hidden="true"
                    />
                    {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {!isCollapsed && item.badge !== undefined && (
                      <span className="rounded-full bg-bg-subtle px-2 py-0.5 font-mono text-xs font-medium text-text-muted">
                        {item.badge}
                      </span>
                    )}
                    {isCollapsed && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md border border-border-neutral bg-bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary opacity-0 shadow-elevated transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                      >
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}

          {secondarySection && (
            <div className="pt-4">{secondarySection(isCollapsed)}</div>
          )}
        </nav>

        {/* Footer slot */}
        {footer && (
          <div className="border-t border-border-neutral p-3">{footer(isCollapsed)}</div>
        )}
      </div>
    </aside>
  );
}
