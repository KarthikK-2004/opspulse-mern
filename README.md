# OpsPulse — Cloud Incident & Runbook Tracker

**OpsPulse** is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) application built to help Cloud & DevOps teams triage production incidents faster, enforce structured incident lifecycle transitions, measure Mean Time To Resolution (MTTR), and link reusable troubleshooting runbooks directly to active incidents.

---

## Problem Statement

During cloud outages, on-call engineers often waste critical minutes searching scattered docs for mitigation commands, manually tracking incident status changes, and reconstructing timelines for post-mortems. **OpsPulse** centralizes incident tracking, standard operating runbooks, workflow guardrails, and live operational metrics in one focused interface.

---

## Core Features & Workflows

1. **Incident Lifecycle & State Machine**
   - Create, search, filter (by severity, status, environment), edit, and delete incidents.
   - Auto-generated atomic incident keys (`INC-0001`, `INC-0002`, ...) using a MongoDB counter collection.
   - Enforced status transitions (`OPEN` → `INVESTIGATING` → `MITIGATED` → `RESOLVED`, plus controlled reopening).
   - Mandatory resolution notes before an incident can be marked `RESOLVED`, with automatic **MTTR (minutes)** calculation.
   - Immutable audit timeline capturing status transitions, field updates, and responder comments.

2. **Linked Runbook Library**
   - Create, edit, search, and delete reusable troubleshooting runbooks with ordered mitigation steps, owner team, tags, and copy-ready rollback commands.
   - Link any runbook to an incident so responders see mitigation steps and rollback commands inside the incident drawer.
   - Automatic reference cleanup if a linked runbook is deleted.

3. **Operational Dashboard & Metrics**
   - Real-time MongoDB aggregation metrics: Active Incidents, Critical Active Count, Average MTTR, Resolution Rate, and Top Affected Services.
   - Live `/api/health` endpoint verifying Express + MongoDB connectivity.

4. **Validation & Error Handling**
   - Schema-based request validation using **Zod** with structured field-level error responses (`400 Bad Request`).
   - Centralized Express error middleware handling Mongoose `CastError`, `ValidationError`, duplicate keys (`409`), missing resources (`404`), and unexpected errors (`500`).

---

## Tech Stack

- **Frontend:** React 19, Vite, Lucide Icons, custom CSS design system
- **Backend:** Node.js, Express.js, Zod, Helmet, CORS, Morgan
- **Database:** MongoDB + Mongoose ODM (aggregation pipelines, indexes, atomic counters)
- **Testing:** Vitest, Supertest, React Testing Library, jsdom

---

## Application Architecture

```mermaid
flowchart LR
  UI["React Frontend (Vite :5173)"] -->|"/api/* (JSON)"| API["Express.js REST API (:5000)"]
  API --> MW["Validation (Zod) & Error Middleware"]
  MW --> SVC["Service Layer (State Machine, MTTR, Aggregations)"]
  SVC --> DB[("MongoDB (:27017) - incidents, runbooks, counters")]
```

### Project Structure

```text
opspulse-mern/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment variables & MongoDB connection
│   │   ├── constants/       # Shared domain enums & allowed state transitions
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── middleware/      # Zod validation & centralized error handler
│   │   ├── models/          # Mongoose schemas (Incident, Runbook, Counter)
│   │   ├── routes/          # Express API route definitions
│   │   ├── seed/            # Sample data seed script
│   │   ├── services/        # Business logic & MongoDB aggregations
│   │   ├── utils/           # Async error wrapper
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # Server entrypoint with graceful shutdown
│   └── tests/               # Supertest + Vitest API integration tests
└── frontend/
    └── src/
        ├── api/             # Fetch API client with normalized ApiError
        ├── components/      # MetricsOverview, IncidentFormModal, IncidentDetailDrawer, RunbookManager
        ├── utils/           # Date, duration, and status helpers
        ├── App.jsx          # Main application state & views
        └── App.test.jsx     # Vitest + React Testing Library tests
```

---

## Setup & Installation

### Prerequisites
- **Node.js** >= 20
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 1. Clone & Configure Backend
```bash
cd backend
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
```
Update `backend/.env` if using a custom MongoDB URI.

### 2. Seed Sample Data (Optional)
```bash
cd backend
npm run seed
# Or reset and re-seed:
node src/seed/seedData.js --reset
```

### 3. Install Frontend Dependencies
```bash
cd frontend
npm install
```

---

## Running the Application

Open two terminals:

**Terminal 1 — Start Backend API (`http://localhost:5000`):**
```bash
cd backend
npm run dev
```

**Terminal 2 — Start React Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm run dev
```

---

## Running Tests

**Backend API Integration Tests** (uses `opspulse_test` database):
```bash
cd backend
npm test
```

**Frontend Component Tests:**
```bash
cd frontend
npm test
```

**Frontend Production Build:**
```bash
cd frontend
npm run build
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Check API and MongoDB status |
| `GET` | `/api/incidents/metrics` | Aggregated KPIs & top affected services |
| `GET` | `/api/incidents` | List incidents with search/filter/pagination |
| `GET` | `/api/incidents/:id` | Get full incident details & linked runbook |
| `POST` | `/api/incidents` | Create incident (`INC-XXXX` auto-generated) |
| `PATCH` | `/api/incidents/:id` | Update incident metadata |
| `PATCH` | `/api/incidents/:id/status` | Transition status with workflow validation & MTTR |
| `POST` | `/api/incidents/:id/notes` | Append a timeline comment |
| `DELETE` | `/api/incidents/:id` | Delete an incident |
| `GET` | `/api/runbooks` | List runbooks with optional search |
| `POST` | `/api/runbooks` | Create a new runbook |
| `PATCH` | `/api/runbooks/:id` | Update a runbook |
| `DELETE` | `/api/runbooks/:id` | Delete a runbook & detach incident links |

---

## Known Limitations

- **Single-tenant / No Authentication:** Designed as a focused operations console without user login or RBAC; responder names are entered directly on actions.
- **Polling vs. Real-Time Push:** Dashboard refreshes on actions and manual refresh rather than WebSocket/SSE live push.
- **Pagination UI:** Backend supports `page` and `limit` query parameters (default 20 items); frontend currently renders the first page of filtered incidents.

---

## AI Development Experience (Code0)

During development, the **Code0 / CodeZero (`frigga.code0`)** VS Code extension was used for codebase understanding, feature enhancement, validation debugging, and automated testing.

### Documented Code0 Activities

1. **Activity 1 — Incident Lifecycle & Edge-Case Analysis**
   - *How Code0 helped:* Prompted Code0 to trace incident creation, status transitions, MTTR calculation, and reopening behavior across `backend/src/routes/incidentRoutes.js`, `backend/src/validators/incidentValidator.js`, `backend/src/services/incidentService.js`, and `backend/src/models/Incident.js`.
   - *What I independently verified:* Checked `transitionIncidentStatus` in `incidentService.js` and confirmed MTTR is computed in minutes rounded to 1 decimal place (`(resolvedAt - createdAt) / 60000`) when transitioning to `RESOLVED`, and that reopening a `RESOLVED` incident clears both `resolvedAt` and `mttrMinutes`.
   - *Outcome:* Confirmed end-to-end validation boundaries and MTTR reset behavior without unnecessary schema changes.

2. **Activity 2 — Frontend "Clear Filters" Enhancement & Component Testing**
   - *How Code0 helped:* Used Code0 to implement a conditional `Clear Filters` button in `frontend/src/App.jsx` (using the existing `btn btn-secondary btn-sm` styles from `frontend/src/index.css`) that appears only when at least one filter (`search`, `severity`, `status`, or `environment`) is active, and to add a corresponding component test in `frontend/src/App.test.jsx`.
   - *What I independently verified:* Ran `npm test` and `npm run build` inside `frontend/` and verified all 5 React Testing Library tests pass and the Vite production bundle compiles cleanly.
   - *Outcome:* Improved filter usability on the Incident Board with automated regression coverage (`5/5` frontend tests passing).

3. **Activity 3 — Backend Pagination, Multi-Filter Testing & Empty Update Validation Fix**
   - *How Code0 helped:* Prompted Code0 to add integration tests in `backend/tests/api.test.js` covering pagination (`page` and `limit`), multi-filter queries (`severity` + `environment`), and rejecting empty `PATCH /api/incidents/:id` (`{}`) requests. While adding the test, Code0 caught and fixed a subtle bug in `updateIncidentSchema` inside `backend/src/validators/incidentValidator.js` where `optionalObjectId` turned `runbook: undefined` into `null`, causing `Object.keys(data)` to pass on an empty `{}` body.
   - *What I independently verified:* Reviewed the updated `.refine()` check in `incidentValidator.js` (checking non-empty, non-null field values excluding `actor`) and ran `npm test` inside `backend/` against MongoDB `opspulse_test`.
   - *Outcome:* Fixed empty-body `PATCH` validation to properly return HTTP `400` and expanded the backend integration suite to `6/6` passing tests.

---

## Screenshots & Demo

### 1. Incident Dashboard & Operational Metrics
![OpsPulse Incident Dashboard](docs/screenshots/01-incident-dashboard.png)

### 2. Incident Detail Drawer & Linked Runbook
![OpsPulse Incident Detail Drawer](docs/screenshots/02-incident-detail-drawer.png)

### 3. Runbook Library
![OpsPulse Runbook Library](docs/screenshots/03-runbook-library.png)

### 4. Report New Incident Workflow
![OpsPulse Report Incident Modal](docs/screenshots/04-report-incident-modal.png)
#   o p s p u l s e - m e r n  
 