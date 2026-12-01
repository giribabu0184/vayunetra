"""Low-exposure route recommendation endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import RouteRequest, RouteResponse
from app.services.route_service import check_osrm_status, compute_route_alternatives

router = APIRouter(prefix="/api/routes", tags=["Low-Exposure Routes"])


@router.get("/status")
async def get_routing_status() -> dict:
    """Check OSRM road routing service availability."""
    return await check_osrm_status()


@router.post("/alternatives", response_model=RouteResponse)
async def get_route_alternatives(
    payload: RouteRequest, db: Session = Depends(get_db)
) -> RouteResponse:
    """Calculate road alternatives with exposure cost ranking and data coverage disclosures."""
    return await compute_route_alternatives(db, payload)
