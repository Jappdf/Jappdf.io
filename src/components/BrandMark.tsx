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
      className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none"
      aria-label="Jappdf home"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-neutral bg-accent shadow-subtle transition-transform group-hover:scale-[1.03]">
        <img
          src={`${import.meta.env.BASE_URL}app-icon.png`}
          alt=""
          width={32}
          height={32}
          className="h-full w-full object-cover"
        />
      </span>
      {!collapsed && (
        <span className="flex min-w-0 items-center gap-2">
          <span className="font-sans text-[19px] font-extrabold leading-none tracking-[-0.025em] text-text-primary">
            Jappdf
          </span>
          {subtitle && (
            <span className="rounded border border-border-neutral bg-bg-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
