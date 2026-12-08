import asyncio
import logging
from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from math import asin, cos, radians, sin, sqrt
from time import monotonic
from typing import Literal

import httpx2
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, TypeAdapter


logger = logging.getLogger("uvicorn.error")
DEMO_ID = "lembah-ranu"
DEMO_SCOPE = "Skenario demo Kota Bandung"
BANDUNG_BBOX = "107.55,-6.97,107.70,-6.85"
PARTNER_TIMEOUT = 4.0
FAILURE_COOLDOWN = 5.0


class Hazard(BaseModel):
    id: int
    incident_type: str
    severity: int = Field(ge=1, le=5)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    status: Literal["Aktif", "Mereda"]
    last_report_at: datetime | None


class HazardList(BaseModel):
    city: str
    hazards: list[Hazard]


class Facility(BaseModel):
    id: str
    name: str
    facility_type: str
    district: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    services: list[str]
    operating_hours: str
    readiness_status: str


class NearbyFacility(Facility):
    distance_m: int


class Feed[T](BaseModel):
    status: Literal["ready", "empty", "stale", "unavailable"]
    items: list[T]
    fetched_at: datetime | None = None


class VisitContext(BaseModel):
    scope: str = DEMO_SCOPE
    demo: bool = True
    hazards: Feed[Hazard] | None = None
    facilities: Feed[NearbyFacility] | None = None


class CachedFeed[T]:
    def __init__(
        self,
        name: str,
        fetch: Callable[[], Awaitable[list[T]]],
        ttl: int,
        max_age: int,
        clock: Callable[[], float],
    ):
        self.name = name
        self.fetch = fetch
        self.ttl = ttl
        self.max_age = max_age
        self.clock = clock
        self.cached: Feed[T] | None = None
        self.cached_at = 0.0
        self.retry_at = 0.0
        self.lock = asyncio.Lock()

    async def read(self) -> Feed[T]:
        async with self.lock:
            age = self.clock() - self.cached_at
            if self.cached is not None and age < self.ttl:
                return self.cached

            if self.clock() >= self.retry_at:
                try:
                    async with asyncio.timeout(PARTNER_TIMEOUT):
                        items = await self.fetch()
                except (httpx2.HTTPError, ValueError, TimeoutError) as error:
                    self.retry_at = self.clock() + FAILURE_COOLDOWN
                    logger.warning("Visit context provider %s unavailable (%s)", self.name, type(error).__name__)
                else:
                    logger.info("Visit context provider %s succeeded (%d items)", self.name, len(items))
                    self.cached = Feed[T](
                        status="ready" if items else "empty", items=items, fetched_at=datetime.now(UTC)
                    )
                    self.cached_at = self.clock()
                    return self.cached

            age = self.clock() - self.cached_at
            if self.cached is not None and self.cached.items and age < self.max_age:
                return self.cached.model_copy(update={"status": "stale"})
            return Feed[T](status="unavailable", items=[])


MIN_LON, MIN_LAT, MAX_LON, MAX_LAT = map(float, BANDUNG_BBOX.split(","))
FACILITY_LIST = TypeAdapter(list[Facility])


def in_demo_area(latitude: float, longitude: float) -> bool:
    return MIN_LAT <= latitude <= MAX_LAT and MIN_LON <= longitude <= MAX_LON


def distance_from_demo(facility: Facility) -> float:
    start_lat = radians(-6.9)
    end_lat = radians(facility.latitude)
    lon_delta = radians(facility.longitude - 107.6)
    half_chord = sin((end_lat - start_lat) / 2) ** 2 + cos(start_lat) * cos(end_lat) * sin(lon_delta / 2) ** 2
    return 12_742_000 * asin(sqrt(min(1, half_chord)))


def create_app(
    transport: httpx2.AsyncBaseTransport | None = None, clock: Callable[[], float] = monotonic
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with httpx2.AsyncClient(transport=transport, timeout=PARTNER_TIMEOUT) as client:
            async def fetch_hazards() -> list[Hazard]:
                response = await client.get(
                    "https://lululala.stei.fun/api/hazards", params={"bbox": BANDUNG_BBOX}
                )
                data = HazardList.model_validate_json(response.raise_for_status().content)
                if data.city.casefold() != "bandung":
                    raise ValueError("Unexpected hazard coverage")
                return [hazard for hazard in data.hazards if in_demo_area(hazard.lat, hazard.lon)]

            async def fetch_facilities() -> list[NearbyFacility]:
                response = await client.get(
                    "https://jinpachi.stei.fun/api/facilities", params={"bbox": BANDUNG_BBOX}
                )
                facilities = FACILITY_LIST.validate_json(response.raise_for_status().content)
                nearby = [
                    (distance_from_demo(facility), facility)
                    for facility in facilities
                    if in_demo_area(facility.latitude, facility.longitude)
                ]
                nearby.sort(key=lambda entry: entry[0])
                return [
                    NearbyFacility(**facility.model_dump(), distance_m=round(distance))
                    for distance, facility in nearby[:3]
                ]

            app.state.hazards = CachedFeed("LintasSiaga", fetch_hazards, 60, 300, clock)
            app.state.facilities = CachedFeed("SetaraSehat", fetch_facilities, 900, 3600, clock)
            yield

    app = FastAPI(title="JejakNusantara Visit Context", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET"])

    @app.get("/api/health")
    async def health():
        return {"status": "ok"}

    @app.get("/api/visit-context/{destination_id}", response_model_exclude_none=True)
    async def visit_context(
        destination_id: str,
        request: Request,
        section: Literal["hazards", "facilities"] | None = None,
    ) -> VisitContext:
        if destination_id != DEMO_ID:
            raise HTTPException(status_code=404, detail="Destinasi belum tercakup oleh data mitra.")

        hazards: CachedFeed[Hazard] = request.app.state.hazards
        facilities: CachedFeed[NearbyFacility] = request.app.state.facilities
        if section == "hazards":
            return VisitContext(hazards=await hazards.read())
        if section == "facilities":
            return VisitContext(facilities=await facilities.read())

        road_feed, facility_feed = await asyncio.gather(hazards.read(), facilities.read())
        return VisitContext(hazards=road_feed, facilities=facility_feed)

    return app
