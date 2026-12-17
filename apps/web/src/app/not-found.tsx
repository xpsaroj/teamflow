import { FileQuestion } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '../components/layout/brand';
import { primaryLink } from '../components/ui/auth-button';
import { EmptyState } from '../components/ui/empty-state';

export default function NotFound() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto grid min-h-dvh max-w-xl content-center gap-5 px-5 py-10"
    >
      <Brand />
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={FileQuestion}
        title="Page not found"
        description="The link may be outdated, or you may need access from a project member."
        action={
          <Link href="/dashboard" className={primaryLink + ' mt-2'}>
            Go to dashboard
          </Link>
        }
      />
    </main>
  );
}
