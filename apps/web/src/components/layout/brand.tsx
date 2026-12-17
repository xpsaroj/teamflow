import { Layers3 } from 'lucide-react';
import Link from 'next/link';

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit shrink-0 items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight text-ink"
    >
      <span className="grid size-9 place-items-center rounded-lg bg-brand text-brand-ink">
        <Layers3 size={20} aria-hidden="true" />
      </span>
      TeamFlow
    </Link>
  );
}
