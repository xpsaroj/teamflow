export default function LoadingTasks() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading tasks">
      <div className="h-36 rounded-xl bg-strong" />
      <div className="h-24 rounded-xl bg-strong" />
      <div className="h-24 rounded-xl bg-strong" />
    </div>
  );
}
