from datetime import datetime, timezone, timedelta
import uuid
from typing import Dict, List, Optional
from app.models.cloud import (
    UserStatus,
    CredentialStatus,
    SessionStatus,
    SensitivityLevel,
    ClassificationLevel,
    AuditResult,
    IAMRole,
    Credential,
    Session,
    IAMUser,
    S3Object,
    S3Bucket,
    CloudAccountOverview,
)
from app.services.audit_logger import audit_logger


class CloudStateStore:
    def __init__(self):
        self.organization = "AcmeCloud Labs"
        self.account_id = "123456789012"
        self.region = "ap-south-1"

        self.users: Dict[str, IAMUser] = {}
        self.roles: Dict[str, IAMRole] = {}
        self.credentials: Dict[str, Credential] = {}
        self.sessions: Dict[str, Session] = {}
        self.buckets: Dict[str, S3Bucket] = {}

        self.reset_to_seed_data()

    def reset_to_seed_data(self):
        """Initializes realistic synthetic cloud state with internally consistent relationships."""
        self.users.clear()
        self.roles.clear()
        self.credentials.clear()
        self.sessions.clear()
        self.buckets.clear()
        audit_logger.events.clear()

        now = datetime.now(timezone.utc)
        yesterday = (now - timedelta(days=1)).isoformat()
        last_week = (now - timedelta(days=7)).isoformat()
        two_weeks_ago = (now - timedelta(days=14)).isoformat()
        current_time_str = now.isoformat()

        # 1. IAM Roles
        roles_data = [
            IAMRole(
                role_id="role-admin-01",
                name="admin-role",
                description="Full administrative access to simulated cloud resources",
                permissions=[
                    "iam:ListUsers",
                    "iam:ListRoles",
                    "iam:CreateAccessKey",
                    "iam:ManageUsers",
                    "s3:ListBucket",
                    "s3:GetObject",
                    "s3:PutObject",
                    "s3:DeleteObject",
                    "sts:GetCallerIdentity",
                    "security:ManageContainment",
                ],
            ),
            IAMRole(
                role_id="role-dev-01",
                name="developer-role",
                description="Developer read/write access to project and company storage",
                permissions=[
                    "s3:ListBucket",
                    "s3:GetObject",
                    "s3:PutObject",
                    "sts:GetCallerIdentity",
                ],
            ),
            IAMRole(
                role_id="role-analyst-01",
                name="analyst-role",
                description="Security & Business analyst read-only inspection access",
                permissions=[
                    "iam:ListUsers",
                    "iam:ListRoles",
                    "s3:ListBucket",
                    "s3:GetObject",
                    "sts:GetCallerIdentity",
                ],
            ),
            IAMRole(
                role_id="role-readonly-01",
                name="readonly-role",
                description="Strict read-only permissions for general verification",
                permissions=[
                    "s3:ListBucket",
                    "s3:GetObject",
                ],
            ),
        ]
        for role in roles_data:
            self.roles[role.name] = role

        # 2. Synthetic Credentials
        creds_data = [
            Credential(
                credential_id="SIM-ACCESS-001",
                identity_id="admin",
                type="Access Key",
                status=CredentialStatus.ACTIVE,
                created_at=two_weeks_ago,
                last_used=yesterday,
            ),
            Credential(
                credential_id="SIM-ACCESS-002",
                identity_id="developer",
                type="Access Key",
                status=CredentialStatus.ACTIVE,
                created_at=two_weeks_ago,
                last_used=yesterday,
            ),
            Credential(
                credential_id="SIM-ACCESS-003",
                identity_id="analyst",
                type="Access Key",
                status=CredentialStatus.ACTIVE,
                created_at=last_week,
                last_used=yesterday,
            ),
            Credential(
                credential_id="SIM-ACCESS-004",
                identity_id="test-attacker",
                type="Access Key",
                status=CredentialStatus.ACTIVE,
                created_at=last_week,
                last_used="Never",
            ),
            Credential(
                credential_id="SIM-ACCESS-005",
                identity_id="service-account",
                type="Access Key",
                status=CredentialStatus.ACTIVE,
                created_at=two_weeks_ago,
                last_used=yesterday,
            ),
        ]
        for cred in creds_data:
            self.credentials[cred.credential_id] = cred

        # 3. Synthetic Sessions
        sessions_data = [
            Session(
                session_id="session-001",
                identity_id="admin",
                role="admin-role",
                status=SessionStatus.ACTIVE,
                source_ip="10.0.0.12",
                created_at=yesterday,
                last_activity=current_time_str,
            ),
            Session(
                session_id="session-002",
                identity_id="developer",
                role="developer-role",
                status=SessionStatus.ACTIVE,
                source_ip="10.0.0.25",
                created_at=yesterday,
                last_activity=current_time_str,
            ),
        ]
        for sess in sessions_data:
            self.sessions[sess.session_id] = sess

        # 4. Synthetic Users
        users_data = [
            IAMUser(
                user_id="usr-101",
                username="admin",
                display_name="Cloud Administrator",
                email="admin@simulated.acmecloud.internal",
                status=UserStatus.ACTIVE,
                created_at=two_weeks_ago,
                last_login=yesterday,
                roles=["admin-role"],
                credentials=["SIM-ACCESS-001"],
                active_sessions=["session-001"],
            ),
            IAMUser(
                user_id="usr-102",
                username="developer",
                display_name="Senior Engineer",
                email="dev.lead@simulated.acmecloud.internal",
                status=UserStatus.ACTIVE,
                created_at=two_weeks_ago,
                last_login=yesterday,
                roles=["developer-role"],
                credentials=["SIM-ACCESS-002"],
                active_sessions=["session-002"],
            ),
            IAMUser(
                user_id="usr-103",
                username="analyst",
                display_name="SOC Cloud Analyst",
                email="analyst@simulated.acmecloud.internal",
                status=UserStatus.ACTIVE,
                created_at=last_week,
                last_login=yesterday,
                roles=["analyst-role"],
                credentials=["SIM-ACCESS-003"],
                active_sessions=[],
            ),
            IAMUser(
                user_id="usr-104",
                username="test-attacker",
                display_name="Test Attacker Identity",
                email="attacker.sim@test.external",
                status=UserStatus.ACTIVE,
                created_at=last_week,
                last_login="Never",
                roles=["developer-role"],
                credentials=["SIM-ACCESS-004"],
                active_sessions=[],
            ),
            IAMUser(
                user_id="usr-105",
                username="service-account",
                display_name="Automation Pipeline Service Account",
                email="svc-ci@simulated.acmecloud.internal",
                status=UserStatus.ACTIVE,
                created_at=two_weeks_ago,
                last_login=yesterday,
                roles=["readonly-role"],
                credentials=["SIM-ACCESS-005"],
                active_sessions=[],
            ),
        ]
        for usr in users_data:
            self.users[usr.username] = usr

        # 5. S3 Buckets and Realistic Synthetic Objects
        company_data_objects = [
            S3Object(
                object_id="obj-cd-01",
                key="company_overview.pdf",
                bucket_name="company-data",
                size_bytes=1048576,
                size_formatted="1.0 MB",
                content_type="application/pdf",
                last_modified=two_weeks_ago,
                owner="platform-team",
                sensitivity=SensitivityLevel.LOW,
                classification=ClassificationLevel.INTERNAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC DOCUMENT]\nACMECLOUD LABS MISSION & OVERVIEW\nAcmeCloud Labs builds next-generation simulated infrastructure for cloud security testing.\nInternal reference: DOC-2026-001",
            ),
            S3Object(
                object_id="obj-cd-02",
                key="project_status.docx",
                bucket_name="company-data",
                size_bytes=524288,
                size_formatted="512 KB",
                content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                last_modified=last_week,
                owner="platform-team",
                sensitivity=SensitivityLevel.MEDIUM,
                classification=ClassificationLevel.INTERNAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC DOCUMENT]\nPROJECT STATUS REPORT — Q3 2026\nSprint 14 complete. CDR integration readiness milestone achieved.\nAll test suites passing across synthetic cloud components.",
            ),
            S3Object(
                object_id="obj-cd-03",
                key="architecture.png",
                bucket_name="company-data",
                size_bytes=2097152,
                size_formatted="2.0 MB",
                content_type="image/png",
                last_modified=two_weeks_ago,
                owner="platform-team",
                sensitivity=SensitivityLevel.MEDIUM,
                classification=ClassificationLevel.INTERNAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC BINARY METADATA: PNG Image 1920x1080]\nArchitecture blueprint showing decoupled FastAPI simulated backend and Next.js frontend with unified IAM state engine.",
            ),
        ]

        finance_data_objects = [
            S3Object(
                object_id="obj-fd-01",
                key="financial_report.pdf",
                bucket_name="finance-data",
                size_bytes=2516582,
                size_formatted="2.4 MB",
                content_type="application/pdf",
                last_modified="2026-09-20T10:00:00Z",
                owner="finance-team",
                sensitivity=SensitivityLevel.HIGH,
                classification=ClassificationLevel.CONFIDENTIAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC FINANCIAL DATA]\nACMECLOUD LABS — QUARTERLY FINANCIAL SUMMARY\nRevenue: $4,200,000\nOperating Cost: $2,700,000\nNet Operating Profit: $1,500,000\nCash Reserves: $12,850,000\nNote: All figures synthetic for lab environment verification.",
            ),
            S3Object(
                object_id="obj-fd-02",
                key="quarterly_budget.xlsx",
                bucket_name="finance-data",
                size_bytes=1887436,
                size_formatted="1.8 MB",
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                last_modified=last_week,
                owner="finance-team",
                sensitivity=SensitivityLevel.HIGH,
                classification=ClassificationLevel.CONFIDENTIAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC SPREADSHEET]\nQ4 2026 BUDGET ALLOCATIONS\nEngineering Cloud Lab Infrastructure: $450,000\nSecurity Detection Tooling: $280,000\nPersonnel & Research: $890,000",
            ),
            S3Object(
                object_id="obj-fd-03",
                key="revenue_summary.csv",
                bucket_name="finance-data",
                size_bytes=314572,
                size_formatted="307 KB",
                content_type="text/csv",
                last_modified=yesterday,
                owner="finance-team",
                sensitivity=SensitivityLevel.HIGH,
                classification=ClassificationLevel.CONFIDENTIAL,
                access_permissions=["s3:GetObject"],
                content_preview="Region,Quarter,Product,Simulated_Revenue_USD\nap-south-1,Q1,CloudLab-Tier1,1200000\nus-east-1,Q1,CloudLab-Tier2,1800000\neu-west-1,Q1,CloudLab-Tier1,1200000",
            ),
        ]

        employee_data_objects = [
            S3Object(
                object_id="obj-ed-01",
                key="employee_records.csv",
                bucket_name="employee-data",
                size_bytes=819200,
                size_formatted="800 KB",
                content_type="text/csv",
                last_modified=last_week,
                owner="hr-team",
                sensitivity=SensitivityLevel.HIGH,
                classification=ClassificationLevel.CONFIDENTIAL,
                access_permissions=["s3:GetObject"],
                content_preview="emp_id,full_name,department,role_title,synthetic_email,location\nE-101,John Doe,Engineering,Cloud Architect,jdoe@fake.acmecloud,Mumbai\nE-102,Jane Smith,Security,Lead Analyst,jsmith@fake.acmecloud,Bangalore\nE-103,Alice Johnson,Finance,Controller,ajohnson@fake.acmecloud,Mumbai",
            ),
            S3Object(
                object_id="obj-ed-02",
                key="payroll_summary.csv",
                bucket_name="employee-data",
                size_bytes=409600,
                size_formatted="400 KB",
                content_type="text/csv",
                last_modified=two_weeks_ago,
                owner="hr-team",
                sensitivity=SensitivityLevel.HIGH,
                classification=ClassificationLevel.CONFIDENTIAL,
                access_permissions=["s3:GetObject"],
                content_preview="department,headcount,monthly_payroll_synthetic_inr,status\nEngineering,42,8400000,PROCESSED\nSecurity,12,2800000,PROCESSED\nOperations,18,2200000,PROCESSED",
            ),
            S3Object(
                object_id="obj-ed-03",
                key="employee_directory.csv",
                bucket_name="employee-data",
                size_bytes=153600,
                size_formatted="150 KB",
                content_type="text/csv",
                last_modified=yesterday,
                owner="hr-team",
                sensitivity=SensitivityLevel.MEDIUM,
                classification=ClassificationLevel.INTERNAL,
                access_permissions=["s3:GetObject"],
                content_preview="name,extension,slack_handle,team\nAdmin Team,1001,@admin-desk,Platform\nDev Lead,1002,@dev-lead,Core-API\nSec Team,1003,@sec-ops,Security",
            ),
        ]

        project_data_objects = [
            S3Object(
                object_id="obj-pd-01",
                key="project_credentials.json",
                bucket_name="project-data",
                size_bytes=4096,
                size_formatted="4.0 KB",
                content_type="application/json",
                last_modified=yesterday,
                owner="devops-team",
                sensitivity=SensitivityLevel.CRITICAL,
                classification=ClassificationLevel.RESTRICTED,
                access_permissions=["s3:GetObject"],
                content_preview='{\n  "_comment": "SYNTHETIC CREDENTIAL METADATA FOR LAB TESTING",\n  "environment": "simulated-stage-01",\n  "api_endpoint": "https://api.simulated-cloud.internal",\n  "synthetic_service_token": "SIM-TOKEN-DEV-9981-SAMPLE",\n  "rotation_period_days": 30\n}',
            ),
            S3Object(
                object_id="obj-pd-02",
                key="deployment_notes.txt",
                bucket_name="project-data",
                size_bytes=12288,
                size_formatted="12.0 KB",
                content_type="text/plain",
                last_modified=yesterday,
                owner="devops-team",
                sensitivity=SensitivityLevel.MEDIUM,
                classification=ClassificationLevel.INTERNAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC DEPLOYMENT NOTES]\n1. Spin up FastAPI backend on port 9000.\n2. Spin up Next.js frontend on port 3001.\n3. Verify simulated IAM access control engine before enabling CDR agents.",
            ),
            S3Object(
                object_id="obj-pd-03",
                key="architecture_diagram.png",
                bucket_name="project-data",
                size_bytes=3145728,
                size_formatted="3.0 MB",
                content_type="image/png",
                last_modified=two_weeks_ago,
                owner="devops-team",
                sensitivity=SensitivityLevel.LOW,
                classification=ClassificationLevel.INTERNAL,
                access_permissions=["s3:GetObject"],
                content_preview="[SYNTHETIC BINARY METADATA: PNG Image 2560x1440]\nSchematic diagram representing decoupled simulated cloud laboratory architecture.",
            ),
        ]

        buckets_data = [
            S3Bucket(
                bucket_name="company-data",
                region="ap-south-1",
                created_at=two_weeks_ago,
                owner="platform-team",
                access_policy="BucketPolicy: Private - Internal Company Documents",
                object_count=len(company_data_objects),
                sensitivity_summary="Medium (Internal docs & design files)",
                objects=company_data_objects,
            ),
            S3Bucket(
                bucket_name="finance-data",
                region="ap-south-1",
                created_at=two_weeks_ago,
                owner="finance-team",
                access_policy="BucketPolicy: Confidential - Financial & Budget Data",
                object_count=len(finance_data_objects),
                sensitivity_summary="High (Confidential revenue & balance sheets)",
                objects=finance_data_objects,
            ),
            S3Bucket(
                bucket_name="employee-data",
                region="ap-south-1",
                created_at=two_weeks_ago,
                owner="hr-team",
                access_policy="BucketPolicy: Confidential - Personnel & Payroll",
                object_count=len(employee_data_objects),
                sensitivity_summary="High (Confidential employee records)",
                objects=employee_data_objects,
            ),
            S3Bucket(
                bucket_name="project-data",
                region="ap-south-1",
                created_at=two_weeks_ago,
                owner="devops-team",
                access_policy="BucketPolicy: Restricted - Infrastructure & Deployment Keys",
                object_count=len(project_data_objects),
                sensitivity_summary="Critical (Config files & synthetic tokens)",
                objects=project_data_objects,
            ),
        ]
        for b in buckets_data:
            self.buckets[b.bucket_name] = b

        # 6. Seed Audit Events (Realistic CloudTrail history)
        audit_logger.log(
            identity="admin",
            session_id="session-001",
            operation="ConsoleLogin",
            service="IAM",
            resource="AcmeCloud Labs Console",
            result=AuditResult.SUCCESS,
            source_ip="10.0.0.12",
        )
        audit_logger.log(
            identity="developer",
            session_id="session-002",
            operation="ConsoleLogin",
            service="IAM",
            resource="AcmeCloud Labs Console",
            result=AuditResult.SUCCESS,
            source_ip="10.0.0.25",
        )
        audit_logger.log(
            identity="developer",
            session_id="session-002",
            operation="ListBuckets",
            service="S3",
            resource="arn:sim-aws:s3:::*",
            result=AuditResult.SUCCESS,
            source_ip="10.0.0.25",
        )
        audit_logger.log(
            identity="developer",
            session_id="session-002",
            operation="ListObjects",
            service="S3",
            resource="arn:sim-aws:s3:::company-data",
            result=AuditResult.SUCCESS,
            source_ip="10.0.0.25",
        )

    def get_overview(self) -> CloudAccountOverview:
        active_users = sum(1 for u in self.users.values() if u.status == UserStatus.ACTIVE)
        disabled_users = sum(1 for u in self.users.values() if u.status == UserStatus.DISABLED)
        active_sessions = sum(1 for s in self.sessions.values() if s.status == SessionStatus.ACTIVE)
        terminated_sessions = sum(1 for s in self.sessions.values() if s.status == SessionStatus.TERMINATED)
        active_credentials = sum(1 for c in self.credentials.values() if c.status == CredentialStatus.ACTIVE)
        revoked_credentials = sum(1 for c in self.credentials.values() if c.status == CredentialStatus.REVOKED)
        total_objects = sum(len(b.objects) for b in self.buckets.values())

        return CloudAccountOverview(
            organization=self.organization,
            account_id=self.account_id,
            region=self.region,
            total_users=len(self.users),
            active_users=active_users,
            disabled_users=disabled_users,
            active_sessions=active_sessions,
            terminated_sessions=terminated_sessions,
            total_buckets=len(self.buckets),
            total_objects=total_objects,
            active_credentials=active_credentials,
            revoked_credentials=revoked_credentials,
            recent_activity_count=len(audit_logger.events),
        )

    # Containment / Administrative Mutations
    def disable_user(self, identity_id: str) -> bool:
        user = self.users.get(identity_id)
        if not user:
            return False
        user.status = UserStatus.DISABLED

        # Cascade: revoke credentials and terminate sessions
        for cred_id in user.credentials:
            if cred_id in self.credentials:
                self.credentials[cred_id].status = CredentialStatus.REVOKED

        for sess_id in list(user.active_sessions):
            if sess_id in self.sessions:
                self.sessions[sess_id].status = SessionStatus.TERMINATED
        user.active_sessions.clear()
        return True

    def revoke_credential(self, credential_id: str) -> bool:
        cred = self.credentials.get(credential_id)
        if not cred:
            return False
        cred.status = CredentialStatus.REVOKED
        return True

    def terminate_session(self, session_id: str) -> bool:
        sess = self.sessions.get(session_id)
        if not sess:
            return False
        sess.status = SessionStatus.TERMINATED
        user = self.users.get(sess.identity_id)
        if user and session_id in user.active_sessions:
            user.active_sessions.remove(session_id)
        return True

    def block_user_access(self, identity_id: str) -> bool:
        """Comprehensive containment: disable user, revoke all credentials, terminate all sessions."""
        return self.disable_user(identity_id)


state_store = CloudStateStore()
