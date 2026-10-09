from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import cloud, auth, iam, s3, audit, security

app = FastAPI(
    title="Simulated AWS Cloud Environment API",
    description=(
        "A standalone, realistic-looking AWS-like stateful cloud laboratory. "
        "Provides simulated IAM, S3, STS, CloudTrail audit logs, and security containment APIs "
        "for subsequent CDR integration. Uses entirely synthetic local data."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Enable CORS for local Next.js frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include sub-routers
app.include_router(cloud.router)
app.include_router(auth.router)
app.include_router(iam.router)
app.include_router(s3.router)
app.include_router(audit.router)
app.include_router(security.router)


@app.get("/")
def root():
    return {
        "system": "Simulated AWS Cloud Environment",
        "organization": "AcmeCloud Labs",
        "status": "ONLINE",
        "api_docs": "/docs",
        "version": "1.0.0",
        "simulated": True,
    }
