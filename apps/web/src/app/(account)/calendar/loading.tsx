export default function LoadingCalendar() {
  return (
    <div
      data-workspace-page
      className="grid min-w-0 gap-4"
      role="status"
      aria-label="Loading calendar"
    >
      <div className="h-24 rounded-xl bg-strong" />
      <div className="h-80 rounded-xl bg-muted" />
    </div>
  );
}
