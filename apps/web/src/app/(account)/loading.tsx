export default function LoadingWorkspace() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading workspace">
      <div aria-hidden="true" className="h-8 w-44 rounded-md bg-strong" />
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-xl bg-muted" />
        <div className="h-36 rounded-xl bg-muted" />
      </div>
    </div>
  );
}
