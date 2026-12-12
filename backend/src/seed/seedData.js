import { connectDB, disconnectDB } from '../config/db.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { getNextSequence } from '../models/Counter.js';
import mongoose from 'mongoose';

const SAMPLE_RUNBOOKS = [
  {
    title: 'API Gateway 502 Bad Gateway Spike',
    service: 'api-gateway',
    severity: 'CRITICAL',
    summary:
      'Diagnose and mitigate elevated HTTP 502 responses caused by upstream pod exhaustion or connection pool timeouts.',
    steps: [
      'Check upstream target group health and pod readiness probes in Kubernetes.',
      'Inspect nginx/envoy upstream timeout logs for connection reset spikes.',
      'Scale upstream deployment replicas by +50% or drain unhealthy AZ nodes.',
      'Verify error rate drops below 0.5% for 5 consecutive minutes.',
    ],
    rollbackCommand: 'kubectl rollout undo deployment/api-gateway -n production',
    owner: 'Core Platform SRE',
    tags: ['gateway', '502', 'kubernetes'],
  },
  {
    title: 'MongoDB Primary Replication Lag & High CPU',
    service: 'billing-db',
    severity: 'HIGH',
    summary:
      'Mitigate elevated query latency caused by unindexed collection scans or replication lag on secondary nodes.',
    steps: [
      'Run db.currentOp() to locate long-running aggregation or unindexed queries.',
      'Check replica set status (rs.status()) and oplog window capacity.',
      'Temporarily throttle non-critical background batch jobs.',
      'Add missing compound index in background mode or kill offending op.',
    ],
    rollbackCommand: 'kubectl scale deployment/billing-batch-worker --replicas=0 -n production',
    owner: 'Database Reliability',
    tags: ['mongodb', 'latency', 'replication'],
  },
  {
    title: 'Redis Session Cache Eviction Storm',
    service: 'auth-service',
    severity: 'MEDIUM',
    summary:
      'Resolve unexpected user logouts triggered by Redis maxmemory eviction policy under traffic bursts.',
    steps: [
      'Check Redis INFO memory and evicted_keys rate.',
      'Verify TTL values on ephemeral rate-limiter keys.',
      'Increase cluster memory tier or flush non-essential analytics cache keys.',
    ],
    rollbackCommand: 'helm rollback auth-service 14 -n production',
    owner: 'Identity & Auth Team',
    tags: ['redis', 'cache', 'auth'],
  },
];

async function seed() {
  const forceReset = process.argv.includes('--reset');
  await connectDB();

  const existingIncidents = await Incident.countDocuments();
  if (existingIncidents > 0 && !forceReset) {
    console.log(
      `[Seed] Database already contains ${existingIncidents} incidents. Pass --reset to re-seed cleanly.`
    );
    await disconnectDB();
    return;
  }

  if (forceReset) {
    await Promise.all([
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      mongoose.connection.collection('counters').deleteMany({}),
    ]);
  }

  const createdRunbooks = await Runbook.insertMany(SAMPLE_RUNBOOKS);
  const now = Date.now();
  const minutesAgo = (m) => new Date(now - m * 60000);

  const sampleIncidents = [
    {
      incidentKey: `INC-${String(await getNextSequence('incident')).padStart(4, '0')}`,
      title: 'Elevated 502 error rate on EU-West API Gateway',
      description:
        'Synthetic probes and customer traffic report 14% HTTP 502 responses after release v2.18.0 rolled out to EU-West.',
      service: 'api-gateway',
      environment: 'production',
      severity: 'CRITICAL',
      status: 'INVESTIGATING',
      assignee: 'Karthik K',
      runbook: createdRunbooks[0]._id,
      investigatedAt: minutesAgo(18),
      createdAt: minutesAgo(26),
      updatedAt: minutesAgo(10),
      timeline: [
        {
          action: 'INCIDENT_CREATED',
          note: 'Incident opened (CRITICAL) on api-gateway [production]',
          actor: 'Alertmanager',
          timestamp: minutesAgo(26),
        },
        {
          action: 'STATUS_INVESTIGATING',
          note: 'Correlated 502 spike with release v2.18.0 worker keepalive mismatch',
          actor: 'Karthik K',
          timestamp: minutesAgo(18),
        },
      ],
    },
    {
      incidentKey: `INC-${String(await getNextSequence('incident')).padStart(4, '0')}`,
      title: 'Invoice export query timing out on billing-db',
      description:
        'Monthly PDF invoice batch job triggered full collection scans on invoices collection, raising p99 read latency to 4.2s.',
      service: 'billing-db',
      environment: 'production',
      severity: 'HIGH',
      status: 'MITIGATED',
      assignee: 'Priya Nair',
      runbook: createdRunbooks[1]._id,
      rootCause: 'Missing compound index on { tenantId: 1, billingCycle: -1 }',
      investigatedAt: minutesAgo(80),
      mitigatedAt: minutesAgo(52),
      createdAt: minutesAgo(95),
      updatedAt: minutesAgo(45),
      timeline: [
        {
          action: 'INCIDENT_CREATED',
          note: 'Incident opened (HIGH) on billing-db [production]',
          actor: 'PagerDuty',
          timestamp: minutesAgo(95),
        },
        {
          action: 'STATUS_INVESTIGATING',
          note: 'Identified unindexed aggregation in db.currentOp()',
          actor: 'Priya Nair',
          timestamp: minutesAgo(80),
        },
        {
          action: 'STATUS_MITIGATED',
          note: 'Paused batch export worker; p99 latency returned to 180ms',
          actor: 'Priya Nair',
          timestamp: minutesAgo(52),
        },
      ],
    },
    {
      incidentKey: `INC-${String(await getNextSequence('incident')).padStart(4, '0')}`,
      title: 'Intermittent session drops in staging auth-service',
      description:
        'QA reported unexpected token invalidation during load test due to Redis maxmemory eviction.',
      service: 'auth-service',
      environment: 'staging',
      severity: 'MEDIUM',
      status: 'RESOLVED',
      assignee: 'Karthik K',
      runbook: createdRunbooks[2]._id,
      rootCause: 'Rate-limiter keys lacked TTL and filled Redis memory quota.',
      resolutionNotes: 'Applied 15-minute TTL on rate-limiter keys and verified zero evictions under 2x load.',
      investigatedAt: minutesAgo(210),
      mitigatedAt: minutesAgo(185),
      resolvedAt: minutesAgo(165),
      mttrMinutes: 55.0,
      createdAt: minutesAgo(220),
      updatedAt: minutesAgo(165),
      timeline: [
        {
          action: 'INCIDENT_CREATED',
          note: 'Incident opened (MEDIUM) on auth-service [staging]',
          actor: 'QA Automation',
          timestamp: minutesAgo(220),
        },
        {
          action: 'STATUS_RESOLVED',
          note: 'Deployed TTL fix and confirmed zero key evictions',
          actor: 'Karthik K',
          timestamp: minutesAgo(165),
        },
      ],
    },
  ];

  await Incident.insertMany(sampleIncidents);
  console.log(`[Seed] Inserted ${createdRunbooks.length} runbooks and ${sampleIncidents.length} incidents.`);
  await disconnectDB();
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
