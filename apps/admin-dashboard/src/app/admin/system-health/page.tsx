import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { getSystemHealth, getEventStatistics } from '@/lib/logging';

export default async function SystemHealthPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const health = await getSystemHealth(60000);
  const stats = await getEventStatistics(24);

  const statusColor = (status: string) => {
    switch (status) {
      case 'optimal': return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
      case 'healthy': return 'text-sky-400 border-sky-500/30 bg-sky-500/10';
      case 'degraded': return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      default: return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="max-w-3xl space-y-3">
        <p className="text-xs uppercase tracking-[0.3em] text-accent-200">System</p>
        <h1 className="text-4xl font-bold text-white">System Health</h1>
        <p className="text-sm leading-6 text-slate-300">
          Infrastructure, database, and integration status for the LikhaOps control plane.
        </p>
      </div>

      {/* Status card */}
      <div className={`rounded-2xl border p-6 ${statusColor(health.status)}`}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider opacity-70">Overall Status</p>
            <p className="text-3xl font-bold mt-1 capitalize">{health.status}</p>
          </div>
          <div className="text-right text-sm opacity-70">
            <p>Window: {(health as any).windowMs / 1000}s</p>
            <p>{new Date().toISOString()}</p>
          </div>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Total Events</p>
          <p className="text-3xl font-bold text-white mt-1">{(health as any).totalEvents ?? '—'}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Error Rate</p>
          <p className="text-3xl font-bold text-white mt-1">{(health as any).errorRate ?? '—'}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Error Count</p>
          <p className="text-3xl font-bold text-white mt-1">{(health as any).errorCount ?? '—'}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Critical Events</p>
          <p className="text-3xl font-bold text-white mt-1">{(health as any).criticalEvents?.length ?? '—'}</p>
        </div>
      </div>

      {/* Statistics */}
      {stats && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Event Statistics (past {stats.period})</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider">Total</p>
              <p className="text-2xl font-bold text-white">{stats.total}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider">Info</p>
              <p className="text-2xl font-bold text-sky-400">{stats.bySeverity.info}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider">Warning</p>
              <p className="text-2xl font-bold text-amber-400">{stats.bySeverity.warning}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider">Critical</p>
              <p className="text-2xl font-bold text-rose-400">{stats.bySeverity.critical}</p>
            </div>
          </div>

          {/* By type breakdown */}
          {Object.keys(stats.byType).length > 0 && (
            <div className="mt-6">
              <p className="text-sm text-slate-400 mb-3">Breakdown by event type</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(stats.byType).map(([type, count]) => (
                  <div key={type} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm">
                    <span className="text-slate-400">{type}:</span>{' '}
                    <span className="text-white font-medium">{String(count)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Auth failures */}
      {(health as any).recentAuthFailures?.length > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
          <h2 className="text-lg font-semibold text-amber-300 mb-3">Recent Authentication Failures</h2>
          <div className="space-y-2">
            {(health as any).recentAuthFailures.map((f: any, i: number) => (
              <div key={i} className="rounded-lg border border-white/5 bg-white/5 px-4 py-2 text-sm text-slate-300">
                <span className="text-slate-500">{f.created_at}</span>
                {f.payload?.reason && <span className="ml-2">— {f.payload.reason}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Duplicate detections */}
      {(health as any).recentDuplicates?.length > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
          <h2 className="text-lg font-semibold text-amber-300 mb-3">Recent Duplicate Detections</h2>
          <div className="space-y-2">
            {(health as any).recentDuplicates.map((d: any, i: number) => (
              <div key={i} className="rounded-lg border border-white/5 bg-white/5 px-4 py-2 text-sm text-slate-300">
                <span className="text-slate-500">{d.created_at}</span>
                {d.payload?.key && <span className="ml-2">— key: {d.payload.key}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
