import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { NotificationsBell } from '@/components/notifications-bell';

interface PageShellProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
  showNotifications?: boolean;
  children: React.ReactNode;
}

export function PageShell({
  title,
  subtitle,
  backHref,
  backLabel = 'Dashboard',
  actions,
  showNotifications = true,
  children,
}: PageShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4">
          <div className="min-w-0">
            <h1 className="font-serif text-xl sm:text-2xl font-medium tracking-tight text-foreground leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="font-mono text-xs text-muted-foreground mt-1 truncate">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {showNotifications && <NotificationsBell />}
            {backHref && (
              <Link
                href={backHref}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-[var(--marker)]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                <span>{backLabel}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[960px] flex-1 px-4 sm:px-6 py-8 space-y-8">
        {children}
      </main>
    </div>
  );
}

/**
 * Shared bordered list container with 1px row dividers (no floating cards or box-shadows).
 */
export function GroupedList({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[6px] border border-border bg-surface divide-y divide-border ${className}`}
    >
      {children}
    </div>
  );
}