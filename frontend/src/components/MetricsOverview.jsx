import { Activity, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { formatDuration } from '../utils/formatters';

export function MetricsOverview({ metrics }) {
  if (!metrics) return null;

  return (
    <>
      <section className="metrics-grid" aria-label="Operational metrics">
        <div className="metric-card">
          <div className="metric-label">
            <span>Active Incidents</span>
            <Activity size={16} color="#38bdf8" />
          </div>
          <div className="metric-value">{metrics.activeIncidents}</div>
          <div className="metric-sub">{metrics.totalIncidents} total logged</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">
            <span>Critical Active</span>
            <AlertTriangle size={16} color="#f43f5e" />
          </div>
          <div className="metric-value" style={{ color: metrics.criticalActive > 0 ? '#fda4af' : 'inherit' }}>
            {metrics.criticalActive}
          </div>
          <div className="metric-sub">Requires immediate triage</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">
            <span>Avg MTTR</span>
            <Clock size={16} color="#f59e0b" />
          </div>
          <div className="metric-value">{formatDuration(metrics.avgMttrMinutes)}</div>
          <div className="metric-sub">Mean time to resolve</div>
        </div>

        <div className="metric-card">
          <div className="metric-label">
            <span>Resolution Rate</span>
            <CheckCircle2 size={16} color="#10b981" />
          </div>
          <div className="metric-value">{metrics.resolutionRate}%</div>
          <div className="metric-sub">
            {metrics.resolvedIncidents} resolved • {metrics.totalRunbooks} runbooks
          </div>
        </div>
      </section>

      {metrics.topServices?.length > 0 && (
        <div className="services-strip">
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Affected Services:</span>
          {metrics.topServices.map((item) => (
            <span key={item.service} className="service-chip">
              <strong>{item.service}</strong>
              <span style={{ color: 'var(--text-muted)' }}>
                {item.active} active / {item.total} total
              </span>
            </span>
          ))}
        </div>
      )}
    </>
  );
}
