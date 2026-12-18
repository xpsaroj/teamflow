import { Sprout } from 'lucide-react';
import Link from 'next/link';

export function Brand({
  href = '/',
  onNavigate,
}: {
  href?: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onNavigate={onNavigate}
      className="inline-flex w-fit shrink-0 items-center gap-2.5 rounded-lg text-xl font-bold tracking-tight text-ink"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-primary text-on-primary">
        <Sprout size={20} aria-hidden="true" />
      </span>
      TeamFlow
    </Link>
  );
}
