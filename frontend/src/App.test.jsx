import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { api } from './api/client';

vi.mock('./api/client', () => ({
  formatApiError: (err) => err?.message || 'Unexpected error',
  api: {
    getHealth: vi.fn(),
    getMetrics: vi.fn(),
    listIncidents: vi.fn(),
    listRunbooks: vi.fn(),
    getIncident: vi.fn(),
    createIncident: vi.fn(),
    updateIncident: vi.fn(),
    transitionIncidentStatus: vi.fn(),
    addIncidentNote: vi.fn(),
    deleteIncident: vi.fn(),
    createRunbook: vi.fn(),
    updateRunbook: vi.fn(),
    deleteRunbook: vi.fn(),
  },
}));

const mockMetrics = {
  totalIncidents: 2,
  activeIncidents: 1,
  resolvedIncidents: 1,
  criticalActive: 1,
  avgMttrMinutes: 35,
  resolutionRate: 50,
  totalRunbooks: 1,
  topServices: [{ service: 'api-gateway', total: 2, active: 1 }],
};

const mockIncidents = [
  {
    _id: 'inc-1',
    incidentKey: 'INC-0001',
    title: 'Gateway 502 spike in EU-West',
    description: 'Elevated 502 responses from upstream pods.',
    service: 'api-gateway',
    environment: 'production',
    severity: 'CRITICAL',
    status: 'OPEN',
    assignee: 'Karthik K',
    createdAt: new Date().toISOString(),
    runbook: { _id: 'rb-1', title: 'Gateway 502 Recovery', service: 'api-gateway' },
    timeline: [],
  },
];

const mockRunbooks = [
  {
    _id: 'rb-1',
    title: 'Gateway 502 Recovery',
    service: 'api-gateway',
    severity: 'CRITICAL',
    summary: 'Mitigate 502 spikes on ingress.',
    steps: ['Check pod readiness', 'Rollback deployment'],
    rollbackCommand: 'kubectl rollout undo deployment/api-gateway',
    owner: 'Core SRE',
  },
];

describe('OpsPulse App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getHealth.mockResolvedValue({ success: true });
    api.getMetrics.mockResolvedValue({ data: mockMetrics });
    api.listIncidents.mockResolvedValue({ data: mockIncidents });
    api.listRunbooks.mockResolvedValue({ data: mockRunbooks });
    api.createIncident.mockResolvedValue({
      data: { ...mockIncidents[0], _id: 'inc-2', incidentKey: 'INC-0002' },
    });
  });

  it('renders dashboard metrics and incident list', async () => {
    render(<App />);

    expect(await screen.findByText('INC-0001')).toBeInTheDocument();
    expect(screen.getByText('Gateway 502 spike in EU-West')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('35m')).toBeInTheDocument();
  });

  it('switches to Runbooks tab and displays runbook steps', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('INC-0001');
    await user.click(screen.getByRole('button', { name: /Runbooks/i }));

    expect(await screen.findByText('Gateway 502 Recovery')).toBeInTheDocument();
    expect(screen.getByText('kubectl rollout undo deployment/api-gateway')).toBeInTheDocument();
  });

  it('submits a new incident from Report Incident modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('INC-0001');
    await user.click(screen.getByRole('button', { name: /Report Incident/i }));

    await user.type(screen.getByLabelText(/Title/i), 'Redis cache eviction surge');
    await user.type(screen.getByLabelText(/Affected Service/i), 'auth-service');
    await user.type(
      screen.getByLabelText(/Impact & Symptoms/i),
      'Session keys evicting under high traffic load.'
    );

    await user.click(screen.getByRole('button', { name: /Create Incident/i }));

    await waitFor(() => {
      expect(api.createIncident).toHaveBeenCalledTimes(1);
    });
  });

  it('opens incident detail drawer and transitions status cleanly', async () => {
    const user = userEvent.setup();
    api.getIncident.mockResolvedValue({ data: mockIncidents[0] });
    api.transitionIncidentStatus.mockResolvedValue({
      data: { ...mockIncidents[0], status: 'INVESTIGATING' },
    });

    render(<App />);
    await screen.findByText('INC-0001');
    await user.click(screen.getByText('Gateway 502 spike in EU-West'));

    expect(await screen.findByText(/Linked Runbook: Gateway 502 Recovery/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Update Status to INVESTIGATING/i }));

    await waitFor(() => {
      expect(api.transitionIncidentStatus).toHaveBeenCalledWith(
        'inc-1',
        expect.objectContaining({ status: 'INVESTIGATING' })
      );
    });
  });

  it('shows Clear Filters button when filters are active and resets all filters when clicked', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('INC-0001');

    // Initially no Clear Filters button
    expect(screen.queryByRole('button', { name: /Clear all filters/i })).not.toBeInTheDocument();

    // Fill in search filter
    const searchInput = screen.getByPlaceholderText(/Search by key/i);
    await user.type(searchInput, 'gateway');

    // Clear Filters button should now appear
    const clearBtn = await screen.findByRole('button', { name: /Clear all filters/i });
    expect(clearBtn).toBeInTheDocument();

    // Also test with severity filter
    await user.clear(searchInput);
    await user.clear(searchInput);
    await user.selectOptions(screen.getByLabelText(/Filter by severity/i), 'CRITICAL');

    expect(await screen.findByRole('button', { name: /Clear all filters/i })).toBeInTheDocument();

    // Click Clear Filters
    await user.click(screen.getByRole('button', { name: /Clear all filters/i }));

    // All filters should be reset - search should be empty
    expect(searchInput).toHaveValue('');

    // Severity dropdown should be back to "All Severities"
    expect(screen.getByLabelText(/Filter by severity/i)).toHaveValue('');

    // Status dropdown should be back to "All Statuses"
    expect(screen.getByLabelText(/Filter by status/i)).toHaveValue('');

    // Environment dropdown should be back to "All Environments"
    expect(screen.getByLabelText(/Filter by environment/i)).toHaveValue('');
  });
});
