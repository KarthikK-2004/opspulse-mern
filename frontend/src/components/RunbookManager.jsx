import { useState } from 'react';
import { Edit3, Plus, Search, Terminal, Trash2, X } from 'lucide-react';
import { formatApiError } from '../api/client';
import { SEVERITIES } from '../utils/formatters';

function RunbookFormModal({ initialData = null, onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: initialData?.title || '',
    service: initialData?.service || '',
    severity: initialData?.severity || 'HIGH',
    summary: initialData?.summary || '',
    stepsText: initialData?.steps?.join('\n') || '',
    rollbackCommand: initialData?.rollbackCommand || '',
    owner: initialData?.owner || 'Platform SRE',
    tagsText: initialData?.tags?.join(', ') || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const steps = form.stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (steps.length === 0) {
      setError('Add at least one actionable troubleshooting step (one per line).');
      return;
    }

    const tags = form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title,
        service: form.service,
        severity: form.severity,
        summary: form.summary,
        steps,
        rollbackCommand: form.rollbackCommand,
        owner: form.owner,
        tags,
      });
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="rb-modal-title">
      <div className="modal">
        <div className="modal-header">
          <h2 id="rb-modal-title">{initialData ? 'Edit Runbook' : 'Create Runbook'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          {error && <div className="error-banner">{error}</div>}

          <div className="field">
            <label htmlFor="rb-title">Runbook Title *</label>
            <input
              id="rb-title"
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="rb-service">Service *</label>
              <input
                id="rb-service"
                className="input"
                placeholder="e.g., api-gateway"
                value={form.service}
                onChange={(e) => setForm({ ...form, service: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="rb-severity">Default Severity</label>
              <select
                id="rb-severity"
                className="select"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                {SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="rb-summary">Summary *</label>
            <textarea
              id="rb-summary"
              className="textarea"
              rows={2}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="rb-steps">Mitigation Steps (one per line) *</label>
            <textarea
              id="rb-steps"
              className="textarea"
              rows={4}
              placeholder="Check pod readiness&#10;Inspect upstream timeout logs&#10;Roll back recent deployment"
              value={form.stepsText}
              onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="rb-rollback">Rollback / Mitigation Command</label>
            <input
              id="rb-rollback"
              className="input"
              placeholder="kubectl rollout undo deployment/api-gateway -n production"
              value={form.rollbackCommand}
              onChange={(e) => setForm({ ...form, rollbackCommand: e.target.value })}
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="rb-owner">Owner Team</label>
              <input
                id="rb-owner"
                className="input"
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="rb-tags">Tags (comma separated)</label>
              <input
                id="rb-tags"
                className="input"
                placeholder="kubernetes, 502, gateway"
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : initialData ? 'Save Runbook' : 'Create Runbook'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RunbookManager({ runbooks, onCreate, onUpdate, onDelete }) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const filtered = runbooks.filter((rb) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      rb.title.toLowerCase().includes(q) ||
      rb.service.toLowerCase().includes(q) ||
      rb.summary.toLowerCase().includes(q)
    );
  });

  return (
    <section>
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="input"
            placeholder="Search runbooks by title, service, or summary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus size={16} /> New Runbook
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>No runbooks match your search. Create a standard operating procedure for on-call responders.</p>
        </div>
      ) : (
        <div className="runbook-grid">
          {filtered.map((rb) => (
            <article key={rb._id} className="runbook-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div>
                  <span className={`badge sev-${rb.severity}`}>{rb.severity}</span>
                  <span style={{ marginLeft: '0.45rem', fontSize: '0.8rem', color: 'var(--primary)' }}>
                    {rb.service}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Edit runbook"
                    onClick={() => {
                      setEditing(rb);
                      setModalOpen(true);
                    }}
                  >
                    <Edit3 size={14} />
                  </button>
                  {confirmDeleteId === rb._id ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDelete(rb._id);
                        }}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Delete runbook"
                      onClick={() => setConfirmDeleteId(rb._id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{rb.title}</h3>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>{rb.summary}</p>

              <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.84rem', color: '#cbd5e1' }}>
                {rb.steps.map((step, i) => (
                  <li key={i} style={{ marginBottom: '0.2rem' }}>
                    {step}
                  </li>
                ))}
              </ol>

              {rb.rollbackCommand && (
                <div className="code-block">
                  <Terminal size={12} style={{ marginRight: '0.4rem', verticalAlign: 'middle' }} />
                  {rb.rollbackCommand}
                </div>
              )}

              <div style={{ marginTop: 'auto', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Owner: {rb.owner}
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <RunbookFormModal
          initialData={editing}
          onClose={() => setModalOpen(false)}
          onSubmit={(payload) => (editing ? onUpdate(editing._id, payload) : onCreate(payload))}
        />
      )}
    </section>
  );
}
