export default function LoadingBoard() {
  return (
    <div
      role="status"
      aria-label="Loading board"
      className="grid min-w-0 gap-4"
    >
      <div className="h-24 rounded-xl bg-strong" />
      <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5">
        <div className="h-48 rounded-xl bg-muted" />
        <div className="hidden h-48 rounded-xl bg-muted @sm:block" />
        <div className="hidden h-48 rounded-xl bg-muted @xl:block" />
        <div className="hidden h-48 rounded-xl bg-muted @3xl:block" />
        <div className="hidden h-48 rounded-xl bg-muted @5xl:block" />
      </div>
    </div>
  );
}
