import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid min-h-44 content-center justify-items-center gap-2 rounded-xl border border-dashed border-control bg-subtle p-5 text-center sm:p-7">
      <span className="mb-1 grid size-10 place-items-center rounded-lg bg-accent-soft text-accent">
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && (
        <p className="max-w-sm text-sm text-quiet">{description}</p>
      )}
      {action}
    </div>
  );
}
