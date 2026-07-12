export default function LeadsLoading() {
  return (
    <section className="space-y-6" aria-busy="true" aria-label="Loading leads">
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
        <div className="h-3 w-20 animate-pulse rounded bg-white/10" />
        <div className="mt-4 h-8 w-64 animate-pulse rounded bg-white/10" />
        <div className="mt-4 h-4 w-96 max-w-full animate-pulse rounded bg-white/10" />
        <p className="mt-4 text-xs text-slate-500">Fetching live leads from HUB Likha…</p>
      </div>
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-6">
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-white/5" />
          ))}
        </div>
      </div>
    </section>
  );
}
