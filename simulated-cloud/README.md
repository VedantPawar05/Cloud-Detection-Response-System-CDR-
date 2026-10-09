# PROJECT 1: Stateful Simulated AWS Cloud Environment (`simulated-cloud-environment`)

A standalone, realistic-looking, and stateful AWS-like cloud management laboratory built to be monitored and defended by a Cloud Detection & Response (CDR) platform.

> [!IMPORTANT]
> **SIMULATED LAB ENVIRONMENT**: This project uses **100% synthetic local data** and in-memory cloud state. It does **not** connect to real AWS, does **not** use real AWS credentials, and does **not** access real cloud resources.

---

## 1. Project Architecture

```
                               ┌─────────────────────────────────────────┐
                               │       Simulated Cloud Laboratory        │
                               └────────────────────┬────────────────────┘
                                                    │
                      ┌─────────────────────────────┴────────────────────────────┐
                      │                                                          │
         ┌────────────▼─────────────┐                              ┌─────────────▼────────────┐
         │     FastAPI Backend      │                              │     Next.js Frontend     │
         │       (Port 9000)        │                              │       (Port 3001)        │
         │ - In-Memory State Store  │                              │ - "CloudLab Console" UI  │
         │ - Access Control Engine  │◄──────── HTTP REST API ──────┤ - IAM & S3 Navigators    │
         │ - CloudTrail Logger      │                              │ - Identity Switcher      │
         │ - Containment Endpoints  │                              │ - Containment Console    │
         └──────────────────────────┘                              └──────────────────────────┘
```

---

## 2. Directory Structure

```
AWS Interface/
├── backend/
│   ├── app/
│   │   ├── models/
│   │   │   ├── cloud.py            # Core Pydantic data models (IAM, S3, Audit, Sessions)
│   │   │   └── api_schemas.py      # Request & Response schemas
│   │   ├── services/
│   │   │   ├── state_store.py      # Authoritative in-memory state & cascade mutations
│   │   │   ├── access_control.py   # Centralized IAM evaluation engine
│   │   │   └── audit_logger.py     # CloudTrail-like event generation & filtering
│   │   ├── routers/
│   │   │   ├── cloud.py            # /api/cloud/state & overview endpoints
│   │   │   ├── auth.py             # /api/auth/login & logout session provisioning
│   │   │   ├── iam.py              # /api/iam/users, roles, credentials, sessions, STS
│   │   │   ├── s3.py               # /api/s3/buckets & stateful get-object operation
│   │   │   ├── audit.py            # /api/audit/events CloudTrail stream
│   │   │   └── security.py         # /api/security/block-user-access containment APIs
│   │   ├── main.py                 # FastAPI application entry with CORS middleware
│   │   └── __init__.py
│   ├── tests/
│   │   └── test_backend.py         # Pytest test suite with stateful containment lifecycle
│   ├── pytest.ini
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── src/
│   │   ├── types/
│   │   │   └── cloud.ts            # TypeScript definitions matching backend
│   │   ├── lib/
│   │   │   └── api.ts              # Fetch client wrapper for :9000
│   │   ├── context/
│   │   │   └── CloudContext.tsx    # Global React state, identity switching & polling
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── TopNav.tsx      # AWS console bar, account info, identity switcher
│   │   │   │   └── Sidebar.tsx     # Cloud navigation (IAM, S3, Activity, Security)
│   │   │   ├── views/
│   │   │   │   ├── DashboardView.tsx   # Metric overview, S3 summary & recent activity
│   │   │   │   ├── UsersView.tsx       # IAM users table & interactive details
│   │   │   │   ├── RolesView.tsx       # IAM roles, policies & permission badges
│   │   │   │   ├── CredentialsView.tsx # Access keys table with revoke action
│   │   │   │   ├── SessionsView.tsx    # Live & terminated sessions with terminate action
│   │   │   │   ├── S3View.tsx          # Buckets & objects viewer with live GetObject
│   │   │   │   ├── ActivityView.tsx    # CloudTrail table with multi-field filtering
│   │   │   │   └── SecurityView.tsx    # Containment hub & manual test triggers
│   │   │   └── modals/
│   │   │       ├── UserDetailModal.tsx   # Detailed user profile & inline containment
│   │   │       └── ObjectDetailModal.tsx # GetObject permission checker & preview
│   │   └── app/
│   │       ├── layout.tsx
│   │       ├── page.tsx
│   │       └── globals.css
│   ├── package.json
│   └── tsconfig.json
├── CDR_INTEGRATION_CONTRACT.md     # API contract for Project 2 CDR connection
└── README.md
```

---

## 3. Seeded Synthetic Data

The laboratory is initialized with internally consistent synthetic data:

- **Organization:** `AcmeCloud Labs`
- **Region:** `ap-south-1` (Mumbai)
- **Account ID:** `123456789012`

### IAM Users
| Username | Display Name | Assigned Role | Initial Status |
|---|---|---|---|
| `admin` | Cloud Administrator | `admin-role` | `ACTIVE` |
| `developer` | Senior Engineer | `developer-role` | `ACTIVE` |
| `analyst` | SOC Cloud Analyst | `analyst-role` | `ACTIVE` |
| `test-attacker` | Test Attacker Identity | `developer-role` | `ACTIVE` |
| `service-account` | Automation Pipeline Account | `readonly-role` | `ACTIVE` |

### IAM Roles & Permissions
- `admin-role`: Full permissions (`iam:*`, `s3:*`, `sts:*`, `security:*`)
- `developer-role`: Developer storage read/write (`s3:ListBucket`, `s3:GetObject`, `s3:PutObject`, `sts:GetCallerIdentity`)
- `analyst-role`: Read & audit access (`iam:ListUsers`, `iam:ListRoles`, `s3:ListBucket`, `s3:GetObject`, `sts:GetCallerIdentity`)
- `readonly-role`: Basic inspection access (`s3:ListBucket`, `s3:GetObject`)

### S3 Storage Buckets & Sensitive Synthetic Objects
- `company-data`: `company_overview.pdf`, `project_status.docx`, `architecture.png`
- `finance-data`: `financial_report.pdf` (Confidential), `quarterly_budget.xlsx`, `revenue_summary.csv`
- `employee-data`: `employee_records.csv` (Confidential), `payroll_summary.csv`, `employee_directory.csv`
- `project-data`: `project_credentials.json` (Critical), `deployment_notes.txt`, `architecture_diagram.png`

---

## 4. How the Access Control Engine & Statefulness Work

Every simulated cloud operation routes through the centralized `AccessControlEngine`:
1. **Identity Status Check:** If the requesting user's status is `DISABLED`, access is immediately rejected with reason `identity_disabled`.
2. **Session Status Check:** If a session ID is provided, validates that the session exists and is `ACTIVE`.
3. **Role & Permission Check:** Resolves the effective roles attached to the user/session and verifies permission containment (e.g. `s3:GetObject`).
4. **CloudTrail Audit Logging:** Records every access attempt (both `SUCCESS` and `DENIED` with reason) into the audit stream.

---

## 5. Security & Containment APIs (For CDR Defense)

The platform provides administrative simulation endpoints that CDR agents can trigger:

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/security/block-user-access` | `POST` | **Full containment:** Disables user, revokes all credentials, terminates active sessions |
| `/api/security/disable-user` | `POST` | Sets user status to `DISABLED` |
| `/api/security/revoke-credential` | `POST` | Marks specific credential as `REVOKED` |
| `/api/security/terminate-session` | `POST` | Invalidates active session as `TERMINATED` |
| `/api/cloud/reset` | `POST` | Resets the lab back to default seed data |

---

## 6. Testing

### Run Backend Pytest Suite
```bash
cd backend
pytest -v
```

**Results:**
```
tests/test_backend.py::test_root_endpoint PASSED                         [ 10%]
tests/test_backend.py::test_cloud_state_and_overview PASSED              [ 20%]
tests/test_backend.py::test_iam_users_and_details PASSED                 [ 30%]
tests/test_backend.py::test_iam_roles PASSED                             [ 40%]
tests/test_backend.py::test_auth_login_and_logout PASSED                 [ 50%]
tests/test_backend.py::test_s3_buckets_and_objects PASSED                [ 60%]
tests/test_backend.py::test_stateful_get_object_success PASSED           [ 70%]
tests/test_backend.py::test_permission_denied_for_unprivileged_operation PASSED [ 80%]
tests/test_backend.py::test_security_containment_apis PASSED             [ 90%]
tests/test_backend.py::test_critical_stateful_cdr_containment_lifecycle PASSED [100%]
======================== 10 passed in 1.06s ========================
```

---

## 7. How to Run Locally

### Start Backend (Port 9000)
```bash
cd backend
python -m uvicorn app.main:app --port 9000 --reload
```
- **Backend Root:** `http://localhost:9000`
- **Swagger Documentation:** `http://localhost:9000/docs`

### Start Frontend (Port 3001 or 3000)
```bash
cd frontend
npm run dev -- -p 3001
```
- **Web Console:** `http://localhost:3001`

---

## 8. Verified Stateful Containment Demonstration Flow

1. Open the web interface at `http://localhost:3001`.
2. Select **`test-attacker`** in the top navigation identity switcher.
3. Navigate to **S3 Buckets** -> **`finance-data`** -> click **`financial_report.pdf`**.
4. The modal shows **`ACCESS GRANTED (200 OK)`** along with synthetic financial metadata and document preview. A `SUCCESS` event is added to CloudTrail.
5. Navigate to **Containment Console** (or IAM user detail for `test-attacker`) and click **`Execute Block`** (`POST /api/security/block-user-access`).
6. Observe that `test-attacker` immediately switches to **`DISABLED`** across the header badge, IAM users table, and details drawer.
7. Return to S3 and attempt to open `financial_report.pdf` again as `test-attacker`.
8. The modal immediately displays **`403 ACCESS DENIED`** with reason **`identity_disabled`**.
9. Open **CloudTrail / Activity Log** to see the newly logged denied access event.
