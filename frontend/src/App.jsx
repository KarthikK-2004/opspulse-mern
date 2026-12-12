import { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  Clock,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Server,
  User,
  X,
} from 'lucide-react';
import { api } from './api/client';
import { IncidentDetailDrawer } from './components/IncidentDetailDrawer';
import { IncidentFormModal } from './components/IncidentFormModal';
import { MetricsOverview } from './components/MetricsOverview';
import { RunbookManager } from './components/RunbookManager';
import {
  ENVIRONMENTS,
  SEVERITIES,
  STATUSES,
  formatRelativeTime,
} from './utils/formatters';

export default function App() {
  const [activeTab, setActiveTab] = useState('incidents');
  const [health, setHealth] = useState('checking');
  const [metrics, setMetrics] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [runbooks, setRunbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    severity: '',
    status: '',
    environment: '',
  });

  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, metricsRes, incidentsRes, runbooksRes] = await Promise.all([
        api.getHealth().catch(() => ({ success: false })),
        api.getMetrics(),
        api.listIncidents(filters),
        api.listRunbooks(),
      ]);
      setHealth(healthRes.success ? 'online' : 'offline');
      setMetrics(metricsRes.data);
      setIncidents(incidentsRes.data);
      setRunbooks(runbooksRes.data);
    } catch (err) {
      setHealth('offline');
      setError(err.message || 'Unable to connect to OpsPulse API.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadWorkspace();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadWorkspace]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (incidentModalOpen) {
        setIncidentModalOpen(false);
        setEditingIncident(null);
      } else if (selectedIncident) {
        setSelectedIncident(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [incidentModalOpen, selectedIncident]);

  const openIncidentDetails = async (id) => {
    try {
      const res = await api.getIncident(id);
      setSelectedIncident(res.data);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleCreateOrUpdateIncident = async (payload) => {
    if (editingIncident) {
      const res = await api.updateIncident(editingIncident._id, payload);
      if (selectedIncident?._id === editingIncident._id) {
        setSelectedIncident(res.data);
      }
      showToast(`Updated ${res.data.incidentKey}`);
    } else {
      const res = await api.createIncident(payload);
      showToast(`Created ${res.data.incidentKey}`);
    }
    setEditingIncident(null);
    await loadWorkspace();
  };

  const handleTransitionStatus = async (id, payload) => {
    const res = await api.transitionIncidentStatus(id, payload);
    setSelectedIncident(res.data);
    showToast(`Status updated to ${res.data.status}`);
    await loadWorkspace();
  };

  const handleAddNote = async (id, payload) => {
    const res = await api.addIncidentNote(id, payload);
    setSelectedIncident(res.data);
    showToast('Timeline update added');
  };

  const handleDeleteIncident = async (id) => {
    try {
      await api.deleteIncident(id);
      setSelectedIncident(null);
      showToast('Incident deleted');
      await loadWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to delete incident');
    }
  };

  const handleCreateRunbook = async (payload) => {
    await api.createRunbook(payload);
    showToast('Runbook created');
    await loadWorkspace();
  };

  const handleUpdateRunbook = async (id, payload) => {
    await api.updateRunbook(id, payload);
    showToast('Runbook updated');
    await loadWorkspace();
  };

  const handleDeleteRunbook = async (id) => {
    try {
      await api.deleteRunbook(id);
      showToast('Runbook deleted');
      await loadWorkspace();
    } catch (err) {
      showToast(err.message || 'Failed to delete runbook');
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <AlertOctagon size={20} />
            </div>
            <div>
              <h1>OpsPulse</h1>
              <p>Cloud Incident &amp; Runbook Tracker</p>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'incidents' ? 'active' : ''}`}
              onClick={() => setActiveTab('incidents')}
            >
              <Layers size={15} /> Incidents ({incidents.length})
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'runbooks' ? 'active' : ''}`}
              onClick={() => setActiveTab('runbooks')}
            >
              <BookOpen size={15} /> Runbooks ({runbooks.length})
            </button>
          </nav>

          <div className="topbar-actions">
            <span className="health-pill" title="Backend & MongoDB connection status">
              <span className={`health-dot ${health}`} />
              API {health}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={loadWorkspace}
              title="Refresh data"
            >
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingIncident(null);
                setIncidentModalOpen(true);
              }}
            >
              <Plus size={15} /> Report Incident
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <MetricsOverview metrics={metrics} />

        {error && (
          <div className="error-banner" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {activeTab === 'incidents' ? (
          <section>
            <div className="toolbar">
              <div className="search-box">
                <Search size={16} />
                <input
                  className="input"
                  placeholder="Search by key (INC-0001), title, service, or assignee..."
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                />
              </div>

              <select
                aria-label="Filter by severity"
                className="select"
                value={filters.severity}
                onChange={(e) => setFilters((f) => ({ ...f, severity: e.target.value }))}
              >
                <option value="">All Severities</option>
                {SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by status"
                className="select"
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="">All Statuses</option>
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by environment"
                className="select"
                value={filters.environment}
                onChange={(e) => setFilters((f) => ({ ...f, environment: e.target.value }))}
              >
                <option value="">All Environments</option>
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>

              {filters.search || filters.severity || filters.status || filters.environment ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setFilters({ search: '', severity: '', status: '', environment: '' })}
                  aria-label="Clear all filters"
                  title="Clear all filters"
                >
                  <X size={14} /> Clear Filters
                </button>
              ) : null}
            </div>

            {loading ? (
              <div className="empty-state">Loading incidents...</div>
            ) : incidents.length === 0 ? (
              <div className="empty-state">
                <p>No incidents found for the selected filters.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setIncidentModalOpen(true)}
                >
                  <Plus size={16} /> Report First Incident
                </button>
              </div>
            ) : (
              <div className="incident-list">
                {incidents.map((inc) => (
                  <article
                    key={inc._id}
                    className="incident-card"
                    onClick={() => openIncidentDetails(inc._id)}
                  >
                    <div className="incident-card-top">
                      <div>
                        <span className="incident-key">{inc.incidentKey}</span>
                        <h2 className="incident-title">{inc.title}</h2>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <span className={`badge sev-${inc.severity}`}>{inc.severity}</span>
                        <span className={`badge status-${inc.status}`}>{inc.status}</span>
                      </div>
                    </div>

                    <p className="incident-desc">{inc.description}</p>

                    <div className="incident-meta">
                      <span>
                        <Server size={13} /> {inc.service} ({inc.environment})
                      </span>
                      <span>
                        <User size={13} /> {inc.assignee}
                      </span>
                      <span>
                        <Clock size={13} /> Opened {formatRelativeTime(inc.createdAt)}
                      </span>
                      {inc.runbook && (
                        <span style={{ color: 'var(--primary)' }}>
                          <BookOpen size={13} /> {inc.runbook.title}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <RunbookManager
            runbooks={runbooks}
            onCreate={handleCreateRunbook}
            onUpdate={handleUpdateRunbook}
            onDelete={handleDeleteRunbook}
          />
        )}
      </main>

      {incidentModalOpen && (
        <IncidentFormModal
          runbooks={runbooks}
          initialData={editingIncident}
          onClose={() => {
            setIncidentModalOpen(false);
            setEditingIncident(null);
          }}
          onSubmit={handleCreateOrUpdateIncident}
        />
      )}

      {selectedIncident && (
        <IncidentDetailDrawer
          incident={selectedIncident}
          onClose={() => setSelectedIncident(null)}
          onEdit={(inc) => {
            setEditingIncident(inc);
            setIncidentModalOpen(true);
          }}
          onTransition={handleTransitionStatus}
          onAddNote={handleAddNote}
          onDelete={handleDeleteIncident}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
