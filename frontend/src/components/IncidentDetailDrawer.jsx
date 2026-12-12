import { useEffect, useState } from 'react';
import { BookOpen, Check, Copy, Edit3, Send, Trash2, X } from 'lucide-react';
import { formatApiError } from '../api/client';
import {
  ALLOWED_TRANSITIONS,
  formatDateTime,
  formatDuration,
} from '../utils/formatters';

export function IncidentDetailDrawer({
  incident,
  onClose,
  onEdit,
  onTransition,
  onAddNote,
  onDelete,
}) {
  const allowedNext = ALLOWED_TRANSITIONS[incident.status] || [];
  const [targetStatus, setTargetStatus] = useState(allowedNext[0] || '');
  const [statusNote, setStatusNote] = useState('');
  const [rootCause, setRootCause] = useState(incident.rootCause || '');
  const [resolutionNotes, setResolutionNotes] = useState(incident.resolutionNotes || '');
  const [timelineNote, setTimelineNote] = useState('');
  const [actor, setActor] = useState('Karthik K');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Sync workflow fields whenever incident selection or status updates
  useEffect(() => {
    const nextOptions = ALLOWED_TRANSITIONS[incident.status] || [];
    setTargetStatus(nextOptions[0] || '');
    setRootCause(incident.rootCause || '');
    setResolutionNotes(incident.resolutionNotes || '');
    setConfirmDelete(false);
    setError(null);
  }, [incident._id, incident.status, incident.rootCause, incident.resolutionNotes]);

  const handleTransitionSubmit = async (e) => {
    e.preventDefault();
    if (!targetStatus) return;
    setError(null);
    setBusy(true);
    try {
      await onTransition(incident._id, {
        status: targetStatus,
        actor,
        note: statusNote.trim() || undefined,
        rootCause: rootCause.trim() || undefined,
        resolutionNotes: resolutionNotes.trim() || undefined,
      });
      setStatusNote('');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddNoteSubmit = async (e) => {
    e.preventDefault();
    if (timelineNote.trim().length < 3) {
      setError('Timeline note must be at least 3 characters.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onAddNote(incident._id, { note: timelineNote.trim(), actor });
      setTimelineNote('');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const copyRollback = async () => {
    if (!incident.runbook?.rollbackCommand) return;
    await navigator.clipboard.writeText(incident.runbook.rollbackCommand);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="backdrop drawer-backdrop" role="dialog" aria-modal="true" aria-label="Incident details">
      <div className="drawer">
        <div className="modal-header">
          <div>
            <span className="incident-key">{incident.incidentKey}</span>
            <h2 style={{ marginTop: '0.15rem' }}>{incident.title}</h2>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button type="button" className="icon-btn" onClick={() => onEdit(incident)} title="Edit incident">
              <Edit3 size={15} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close drawer">
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
          <span className={`badge sev-${incident.severity}`}>{incident.severity}</span>
          <span className={`badge status-${incident.status}`}>{incident.status}</span>
          <span className="badge" style={{ background: 'var(--surface-elevated)' }}>
            {incident.service} ({incident.environment})
          </span>
        </div>

        <p style={{ color: '#cbd5e1', marginTop: 0 }}>{incident.description}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          <div>Assignee: <strong style={{ color: 'var(--text)' }}>{incident.assignee}</strong></div>
          <div>Opened: <strong style={{ color: 'var(--text)' }}>{formatDateTime(incident.createdAt)}</strong></div>
          <div>Resolved: <strong style={{ color: 'var(--text)' }}>{formatDateTime(incident.resolvedAt)}</strong></div>
          <div>MTTR: <strong style={{ color: 'var(--text)' }}>{formatDuration(incident.mttrMinutes)}</strong></div>
        </div>

        {error && (
          <div className="error-banner" style={{ marginTop: '0.9rem' }}>
            {error}
          </div>
        )}

        {incident.runbook && (
          <div className="section-box">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <BookOpen size={15} /> Linked Runbook: {incident.runbook.title}
            </h3>
            <p style={{ margin: '0 0 0.6rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {incident.runbook.summary}
            </p>
            <ol style={{ margin: '0 0 0.7rem', paddingLeft: '1.2rem', fontSize: '0.86rem' }}>
              {incident.runbook.steps?.map((step, idx) => (
                <li key={idx} style={{ marginBottom: '0.25rem' }}>
                  {step}
                </li>
              ))}
            </ol>
            {incident.runbook.rollbackCommand && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <code className="code-block" style={{ flex: 1 }}>
                  {incident.runbook.rollbackCommand}
                </code>
                <button type="button" className="btn btn-secondary btn-sm" onClick={copyRollback}>
                  {copiedCmd ? <Check size={14} /> : <Copy size={14} />}
                  {copiedCmd ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>
        )}

        <form className="section-box form-grid" onSubmit={handleTransitionSubmit}>
          <h3>Workflow Transition</h3>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="next-status">Next Status</label>
              <select
                id="next-status"
                className="select"
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value)}
              >
                {allowedNext.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="actor-name">Responder</label>
              <input
                id="actor-name"
                className="input"
                value={actor}
                onChange={(e) => setActor(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="root-cause">Root Cause (optional)</label>
            <input
              id="root-cause"
              className="input"
              placeholder="Identified root cause..."
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
            />
          </div>

          {targetStatus === 'RESOLVED' && (
            <div className="field">
              <label htmlFor="resolution-notes">Resolution Notes (required to resolve) *</label>
              <textarea
                id="resolution-notes"
                className="textarea"
                rows={2}
                placeholder="How was the incident resolved and verified?"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="transition-note">Transition Note</label>
            <input
              id="transition-note"
              className="input"
              placeholder="Summary of actions taken..."
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !targetStatus}>
            Update Status to {targetStatus}
          </button>
        </form>

        <div className="section-box">
          <h3>Activity Timeline ({incident.timeline?.length || 0})</h3>
          <div className="timeline">
            {[...(incident.timeline || [])].reverse().map((entry, idx) => (
              <div key={idx} className="timeline-item">
                <div className="timeline-item-head">
                  <strong>{entry.action}</strong>
                  <span>
                    {entry.actor} • {formatDateTime(entry.timestamp)}
                  </span>
                </div>
                <div style={{ fontSize: '0.86rem', marginTop: '0.15rem' }}>{entry.note}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddNoteSubmit} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem' }}>
            <input
              className="input"
              placeholder="Add investigation update..."
              value={timelineNote}
              onChange={(e) => setTimelineNote(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary btn-sm" disabled={busy}>
              <Send size={14} /> Post
            </button>
          </form>
        </div>

        <div style={{ marginTop: '1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {!confirmDelete ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={14} /> Delete Incident
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', color: '#fda4af' }}>Confirm permanent delete?</span>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={() => onDelete(incident._id)}
              >
                Yes, Delete
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
