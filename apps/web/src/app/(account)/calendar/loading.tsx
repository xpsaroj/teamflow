export default function LoadingCalendar() {
  return (
    <div
      data-workspace-page
      className="grid min-w-0 gap-4"
      role="status"
      aria-label="Loading calendar"
    >
      <div className="h-24 rounded-xl bg-slate-200" />
      <div className="h-80 rounded-xl bg-slate-100" />
    </div>
  );
}
