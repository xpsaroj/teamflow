import { CircleAlert, RotateCw } from 'lucide-react';
import { AuthButton } from './auth-button';

export function RouteError({ retry }: { retry: () => void }) {
  return (
    <section className="grid content-start justify-items-start gap-3 rounded-xl border border-line bg-surface p-5 sm:p-7">
      <span className="grid size-10 place-items-center rounded-lg bg-danger-soft text-danger">
        <CircleAlert size={20} aria-hidden="true" />
      </span>
      <h1 className="text-xl font-semibold">This page couldn’t load</h1>
      <p role="alert" className="text-sm text-quiet">
        Try loading the page again.
      </p>
      <AuthButton type="button" className="mt-1 gap-2" onClick={retry}>
        <RotateCw size={15} aria-hidden="true" /> Try again
      </AuthButton>
    </section>
  );
}
