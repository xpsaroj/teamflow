export default function LoadingBoard() {
  return (
    <div
      data-board-page
      role="status"
      aria-label="Loading board"
      className="grid min-w-0 gap-4"
    >
      <div className="h-24 rounded-xl bg-slate-200" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="h-48 rounded-xl bg-slate-100" />
        <div className="h-48 rounded-xl bg-slate-100" />
        <div className="hidden h-48 rounded-xl bg-slate-100 sm:block" />
        <div className="hidden h-48 rounded-xl bg-slate-100 sm:block" />
        <div className="hidden h-48 rounded-xl bg-slate-100 sm:block" />
      </div>
    </div>
  );
}
