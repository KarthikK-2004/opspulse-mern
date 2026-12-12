import { useState } from 'react';
import { X } from 'lucide-react';
import { formatApiError } from '../api/client';
import { ENVIRONMENTS, SEVERITIES } from '../utils/formatters';

export function IncidentFormModal({ runbooks, initialData = null, onClose, onSubmit }) {
  const isEdit = Boolean(initialData);
  const [form, setForm] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    service: initialData?.service || '',
    environment: initialData?.environment || 'production',
    severity: initialData?.severity || 'HIGH',
    assignee: initialData?.assignee || 'Unassigned',
    runbook: initialData?.runbook?._id || initialData?.runbook || '',
    actor: 'On-Call Engineer',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (form.title.trim().length < 4) {
      setError('Incident title must be at least 4 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }
    if (form.service.trim().length < 2) {
      setError('Affected service is required.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        runbook: form.runbook || null,
      });
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="incident-modal-title">
      <div className="modal">
        <div className="modal-header">
          <h2 id="incident-modal-title">{isEdit ? `Edit ${initialData.incidentKey}` : 'Report New Incident'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          {error && <div className="error-banner">{error}</div>}

          <div className="field">
            <label htmlFor="inc-title">Title *</label>
            <input
              id="inc-title"
              className="input"
              placeholder="e.g., Elevated 502 error rate on EU-West API Gateway"
              value={form.title}
              onChange={handleChange('title')}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="inc-service">Affected Service *</label>
              <input
                id="inc-service"
                className="input"
                placeholder="e.g., api-gateway"
                value={form.service}
                onChange={handleChange('service')}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="inc-env">Environment</label>
              <select
                id="inc-env"
                className="select"
                value={form.environment}
                onChange={handleChange('environment')}
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="inc-severity">Severity</label>
              <select
                id="inc-severity"
                className="select"
                value={form.severity}
                onChange={handleChange('severity')}
              >
                {SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="inc-assignee">Assignee</label>
              <input
                id="inc-assignee"
                className="input"
                placeholder="On-call engineer name"
                value={form.assignee}
                onChange={handleChange('assignee')}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="inc-runbook">Linked Runbook</label>
            <select
              id="inc-runbook"
              className="select"
              value={form.runbook}
              onChange={handleChange('runbook')}
            >
              <option value="">No runbook linked</option>
              {runbooks.map((rb) => (
                <option key={rb._id} value={rb._id}>
                  [{rb.service}] {rb.title}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="inc-description">Impact & Symptoms *</label>
            <textarea
              id="inc-description"
              className="textarea"
              rows={4}
              placeholder="Describe observed impact, error rates, and affected regions..."
              value={form.description}
              onChange={handleChange('description')}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.4rem' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
