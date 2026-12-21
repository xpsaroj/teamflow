import Link from 'next/link';

export function Brand({
  href = '/',
  onNavigate,
  iconOnly = false,
}: {
  href?: string;
  iconOnly?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onNavigate={onNavigate}
      className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg text-xl min-[360px]:text-[1.35rem] font-extrabold tracking-[-.055em] text-ink"
    >
      <svg
        viewBox="0 0 48 48"
        aria-hidden="true"
        className="size-8 min-[360px]:size-9 rounded-[11px] bg-primary fill-on-primary"
      >
        <path d="M5 19 43 8 27 40l-6-12 15-15-19 12zM17 28l4 5-4 4z" />
      </svg>
      <span className={iconOnly ? 'sr-only' : undefined}>TeamFlow</span>
    </Link>
  );
}
