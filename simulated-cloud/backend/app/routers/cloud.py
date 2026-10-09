from fastapi import APIRouter
from app.models.api_schemas import CloudStateResponse
from app.models.cloud import CloudAccountOverview
from app.services.state_store import state_store
from app.services.audit_logger import audit_logger

router = APIRouter(prefix="/api/cloud", tags=["Cloud State"])


@router.get("/state", response_model=CloudStateResponse)
def get_cloud_state():
    """Returns the single authoritative snapshot of the simulated AWS cloud environment."""
    return CloudStateResponse(
        overview=state_store.get_overview(),
        users=list(state_store.users.values()),
        roles=list(state_store.roles.values()),
        credentials=list(state_store.credentials.values()),
        sessions=list(state_store.sessions.values()),
        buckets=list(state_store.buckets.values()),
        audit_events=audit_logger.get_events(limit=200),
    )


@router.get("/overview", response_model=CloudAccountOverview)
def get_cloud_overview():
    """Returns top-level metric counters for the dashboard."""
    return state_store.get_overview()


@router.post("/reset")
def reset_cloud_state():
    """Resets the in-memory cloud environment to initial seed state."""
    state_store.reset_to_seed_data()
    return {"message": "Simulated cloud state reset to initial seed values successfully."}
