export function PageLoading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded bg-line/60" />
      <div className="h-64 animate-pulse rounded-xl bg-line/40" />
    </div>
  );
}
