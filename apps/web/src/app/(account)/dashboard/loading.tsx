export default function LoadingDashboard() {
  return (
    <div
      data-workspace-page
      className="grid min-w-0 gap-4"
      role="status"
      aria-label="Loading dashboard"
    >
      <div className="h-24 rounded-xl bg-slate-200" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="h-24 rounded-xl bg-slate-100" />
        <div className="h-24 rounded-xl bg-slate-100" />
        <div className="h-24 rounded-xl bg-slate-100" />
        <div className="h-24 rounded-xl bg-slate-100" />
      </div>
      <div className="h-56 rounded-xl bg-slate-200" />
    </div>
  );
}
