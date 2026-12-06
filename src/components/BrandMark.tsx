import { Link } from 'react-router-dom';

interface BrandMarkProps {
  to?: string;
  collapsed?: boolean;
  subtitle?: string;
}

export function BrandMark({ to = '/', collapsed = false, subtitle }: BrandMarkProps) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-3 rounded-lg focus-visible:outline-none"
      aria-label="jappdf home"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-neutral bg-accent shadow-subtle transition-transform group-hover:scale-[1.03]">
        <img
          src={`${import.meta.env.BASE_URL}app-icon.png`}
          alt=""
          width={36}
          height={36}
          className="h-full w-full object-cover"
        />
      </span>
      {!collapsed && (
        <span className="flex min-w-0 flex-col">
          <span className="font-serif-heading text-xl font-semibold leading-none tracking-tight text-text-primary">
            jappdf
          </span>
          {subtitle && (
            <span className="mt-1 truncate text-[11px] font-medium uppercase tracking-wider text-text-muted">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
