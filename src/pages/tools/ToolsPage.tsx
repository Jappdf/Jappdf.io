import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { TOOLS_CATALOG } from '../../data/toolsCatalog';

export function ToolsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-border-neutral pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border-neutral bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>100% browser-based · files never leave your device</span>
          </div>
          <h1 className="font-serif-heading text-3xl font-semibold text-text-primary">
            Student Tools
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-text-secondary sm:text-base">
            Fast everyday PDF utilities built right into Jappdf so you can prepare, combine, and
            compress study documents without ads or signups.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS_CATALOG.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.id}
              to={tool.to}
              className="group flex flex-col justify-between gap-5 rounded-2xl border border-border-neutral bg-bg-surface p-6 shadow-subtle transition-colors hover:border-border-strong hover:bg-bg-subtle/40"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${tool.tintClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-border-neutral bg-bg-subtle px-2.5 py-0.5 font-mono text-[11px] font-medium text-text-muted">
                    {tool.tag}
                  </span>
                </div>

                <div>
                  <h2 className="font-serif-heading text-xl font-semibold text-text-primary group-hover:text-accent">
                    {tool.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                    {tool.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-border-neutral pt-3 text-xs font-semibold text-accent">
                <span>Open tool</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
