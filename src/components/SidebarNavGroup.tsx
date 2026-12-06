import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';

export interface SidebarNavChild {
  to: string;
  label: string;
}

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: string | number;
  children?: SidebarNavChild[];
}

function isChildActive(childTo: string, pathname: string, search: string): boolean {
  const [targetPath, targetQuery] = childTo.split('?');
  if (pathname !== targetPath) return false;
  if (targetQuery) {
    return search === `?${targetQuery}`;
  }
  return search === '' || !search.includes('tab=');
}

interface SidebarNavGroupProps {
  item: SidebarNavItem;
  size?: 'desktop' | 'mobile';
  onNavigate?: () => void;
}

/**
 * Shared expandable dropdown navigation group used by both desktop and mobile sidebars.
 */
export function SidebarNavGroup({
  item,
  size = 'desktop',
  onNavigate,
}: SidebarNavGroupProps) {
  const { pathname, search } = useLocation();
  const children = item.children ?? [];
  const Icon = item.icon;
  const hasActiveChild = children.some((child) => isChildActive(child.to, pathname, search));
  const [open, setOpen] = useState(
    () => hasActiveChild || pathname.startsWith(`${item.to}/`)
  );

  const isTriggerActive =
    !open && (hasActiveChild || pathname === item.to || pathname.startsWith(`${item.to}/`));

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`group flex w-full items-center justify-between gap-2 rounded-lg transition-colors ${
          size === 'mobile'
            ? 'min-h-[46px] px-3.5 text-base'
            : 'min-h-[42px] px-3 text-sm'
        } ${
          isTriggerActive
            ? 'bg-nav-active-bg font-medium text-nav-active-text shadow-subtle'
            : open
              ? 'bg-bg-hover/70 font-medium text-text-primary'
              : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon
            className={`shrink-0 ${size === 'mobile' ? 'h-5 w-5' : 'h-[18px] w-[18px]'} ${
              isTriggerActive
                ? 'text-nav-active-text'
                : open
                  ? 'text-text-primary'
                  : 'text-text-muted group-hover:text-text-primary'
            }`}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
        </span>
        {open ? (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 ${
              isTriggerActive ? 'text-nav-active-text' : 'text-text-primary'
            }`}
            aria-hidden="true"
          />
        ) : (
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 ${
              isTriggerActive
                ? 'text-nav-active-text'
                : 'text-text-muted group-hover:text-text-primary'
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div
          className={`mt-1 mb-1.5 space-y-0.5 border-l border-border-neutral pl-3.5 py-0.5 ${
            size === 'mobile' ? 'ml-[24px]' : 'ml-[21px]'
          }`}
        >
          {children.map((child) => {
            const active = isChildActive(child.to, pathname, search);
            return (
              <Link
                key={child.to}
                to={child.to}
                onClick={onNavigate}
                className={`block truncate rounded-md px-2.5 py-1.5 transition-colors ${
                  size === 'mobile' ? 'text-[14px]' : 'text-[13px]'
                } ${
                  active
                    ? 'bg-nav-active-bg font-semibold text-nav-active-text shadow-subtle'
                    : 'font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                }`}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
