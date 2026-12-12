import asyncio
import logging
import os
from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone
from math import asin, cos, radians, sin, sqrt
from pathlib import Path
from time import monotonic
from typing import Literal

import httpx2
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, TypeAdapter


logger = logging.getLogger("uvicorn.error")
PARTNER_TIMEOUT = 4.0
FAILURE_COOLDOWN = 5.0
DEFAULT_WEATHER_CACHE_TTL = 1200  # 20 menit (hemat kuota OpenWeatherMap free tier)
OPENWEATHER_CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather"
WIB = timezone(timedelta(hours=7))

DestinationType = Literal["nature", "cultural"]
CrowdLevel = Literal["low", "moderate", "high", "very_high"]


@dataclass(frozen=True)
class VisitArea:
    scope: str
    latitude: float
    longitude: float
    bbox: str | None = None
    destination_type: DestinationType = "cultural"
    demo: bool = False
    radius_m: int | None = None


VISIT_AREAS = {
    # Demo
    "lembah-ranu": VisitArea(
        "Skenario demo Kota Bandung",
        -6.9,
        107.6,
        "107.55,-6.97,107.70,-6.85",
        destination_type="nature",
        demo=True,
    ),
    "padepokan-sora": VisitArea(
        "Skenario demo Kota Bandung",
        -6.91,
        107.61,
        "107.55,-6.97,107.70,-6.85",
        destination_type="cultural",
        demo=True,
    ),
    # Katalog Budaya — Kota Bandung (tercakup mitra LintasSiaga & SetaraSehat + cuaca/keramaian)
    "gedung-merdeka": VisitArea(
        "Sekitar Gedung Merdeka, Kota Bandung (radius 5 km)",
        -6.921217,
        107.609178,
        "107.5638,-6.9662,107.6545,-6.8762",
        destination_type="cultural",
        radius_m=5_000,
    ),
    "hotel-savoy-homann": VisitArea(
        "Sekitar Hotel Savoy Homann, Kota Bandung (radius 5 km)",
        -6.921836,
        107.610346,
        "107.5650,-6.9668,107.6557,-6.8768",
        destination_type="cultural",
        radius_m=5_000,
    ),
    # Katalog Budaya — Jawa Tengah & DI Yogyakarta (cuaca, keramaian & peringatan)
    "candi-borobudur": VisitArea(
        "Kawasan Candi Borobudur, Magelang, Jawa Tengah",
        -7.607778,
        110.203861,
        destination_type="cultural",
    ),
    "candi-mendut": VisitArea(
        "Kawasan Candi Mendut, Magelang, Jawa Tengah",
        -7.604861,
        110.230111,
        destination_type="cultural",
    ),
    "candi-pawon": VisitArea(
        "Kawasan Candi Pawon, Magelang, Jawa Tengah",
        -7.606083,
        110.219611,
        destination_type="cultural",
    ),
    "candi-prambanan": VisitArea(
        "Kawasan Candi Prambanan, Sleman, DI Yogyakarta",
        -7.752000,
        110.491222,
        destination_type="cultural",
    ),
    "candi-sewu": VisitArea(
        "Kawasan Candi Sewu, Klaten, Jawa Tengah",
        -7.743930,
        110.492844,
        destination_type="cultural",
    ),
    "candi-kalasan": VisitArea(
        "Kawasan Candi Kalasan, Sleman, DI Yogyakarta",
        -7.767365,
        110.472558,
        destination_type="cultural",
    ),
    # Katalog Alam — Bandung Utara (tercakup mitra Bandung + cuaca/keramaian)
    "tahura-djuanda": VisitArea(
        "Sekitar Tahura Ir. H. Djuanda, Bandung Utara (radius 5 km)",
        -6.858870,
        107.630732,
        "107.5854,-6.9039,107.6761,-6.8139",
        destination_type="nature",
        radius_m=5_000,
    ),
    "tebing-keraton": VisitArea(
        "Sekitar Tebing Keraton, Bandung Utara (radius 5 km)",
        -6.834167,
        107.663333,
        "107.6180,-6.8792,107.7087,-6.7892",
        destination_type="nature",
        radius_m=5_000,
    ),
    # Katalog Alam — Bandung Selatan, Dieng, Gunungkidul (cuaca, keramaian & peringatan)
    "kawah-putih": VisitArea(
        "Kawasan Kawah Putih, Rancabali, Kabupaten Bandung",
        -7.166189,
        107.402432,
        destination_type="nature",
    ),
    "ranca-upas": VisitArea(
        "Kawasan Ranca Upas, Rancabali, Kabupaten Bandung",
        -7.138489,
        107.391742,
        destination_type="nature",
    ),
    "situ-patenggang": VisitArea(
        "Kawasan Situ Patenggang, Rancabali, Kabupaten Bandung",
        -7.166965,
        107.357534,
        destination_type="nature",
    ),
    "telaga-warna-pengilon": VisitArea(
        "Kawasan Telaga Warna & Pengilon, Dieng, Jawa Tengah",
        -7.215141,
        109.915275,
        destination_type="nature",
    ),
    "kawah-sikidang": VisitArea(
        "Kawasan Kawah Sikidang, Dieng, Jawa Tengah",
        -7.220070,
        109.904010,
        destination_type="nature",
    ),
    "goa-pindul": VisitArea(
        "Kawasan Goa Pindul, Gunungkidul, DI Yogyakarta",
        -7.929194,
        110.653861,
        destination_type="nature",
    ),
    "sungai-oyo-bejiharjo": VisitArea(
        "Kawasan Sungai Oyo Bejiharjo, Gunungkidul, DI Yogyakarta",
        -7.927000,
        110.649000,
        destination_type="nature",
    ),
    "air-terjun-sri-gethuk": VisitArea(
        "Kawasan Air Terjun Sri Gethuk, Gunungkidul, DI Yogyakarta",
        -7.943180,
        110.489240,
        destination_type="nature",
    ),
}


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


class WeatherInfo(BaseModel):
    temperature_c: float
    feels_like_c: float | None = None
    humidity: int | None = Field(default=None, ge=0, le=100)
    condition: str
    description: str
    icon: str
    weather_code: int
    wind_speed_ms: float | None = None
    source: Literal["openweathermap", "fallback"]
    fetched_at: datetime | None = None


class Feed[T](BaseModel):
    status: Literal["ready", "empty", "stale", "unavailable"]
    items: list[T]
    fetched_at: datetime | None = None


class VisitContext(BaseModel):
    scope: str
    demo: bool
    hazards: Feed[Hazard] | None = None
    facilities: Feed[NearbyFacility] | None = None
    weather: WeatherInfo | None = None
    crowd_level: CrowdLevel | None = None
    best_visit_time: str | None = None
    warnings: list[str] | None = None


def _env_value(key: str, default: str = "") -> str:
    if key in os.environ and os.environ[key].strip():
        return os.environ[key].strip()
    env_file = Path(__file__).with_name(".env")
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            name, _, val = stripped.partition("=")
            if name.strip() == key:
                return val.strip().strip('"').strip("'")
    return default


def parse_weather_cache_ttl(raw: str | None = None) -> int:
    value = _env_value("WEATHER_CACHE_TTL") if raw is None else raw
    if not value:
        return DEFAULT_WEATHER_CACHE_TTL
    try:
        parsed = int(value)
    except ValueError:
        return DEFAULT_WEATHER_CACHE_TTL
    return max(60, parsed)


def fallback_weather(area: VisitArea) -> WeatherInfo:
    if area.destination_type == "nature":
        return WeatherInfo(
            temperature_c=21.0,
            feels_like_c=20.5,
            humidity=78,
            condition="Clouds",
            description="berawan sejuk (data estimasi)",
            icon="03d",
            weather_code=802,
            wind_speed_ms=2.6,
            source="fallback",
            fetched_at=datetime.now(UTC),
        )
    return WeatherInfo(
        temperature_c=26.0,
        feels_like_c=27.0,
        humidity=68,
        condition="Clouds",
        description="berawan cerah (data estimasi)",
        icon="02d",
        weather_code=801,
        wind_speed_ms=2.1,
        source="fallback",
        fetched_at=datetime.now(UTC),
    )


def estimate_crowd_level(destination_type: DestinationType, visit_dt: datetime) -> CrowdLevel:
    local_dt = visit_dt.astimezone(WIB) if visit_dt.tzinfo else visit_dt.replace(tzinfo=WIB)
    is_weekend = local_dt.weekday() >= 5  # 5 = Sabtu, 6 = Minggu
    hour = local_dt.hour

    if is_weekend:
        if destination_type == "nature":
            if 8 <= hour < 15:
                return "very_high"
            if 6 <= hour < 8 or 15 <= hour < 17:
                return "high"
            if 17 <= hour < 19:
                return "moderate"
            return "low"
        # cultural
        if 10 <= hour < 16:
            return "very_high"
        if 8 <= hour < 10 or 16 <= hour < 18:
            return "high"
        if 18 <= hour < 20:
            return "moderate"
        return "low"

    # weekday (Senin–Jumat)
    if destination_type == "nature":
        if 9 <= hour < 15:
            return "moderate"
        return "low"
    # cultural
    if 10 <= hour < 15:
        return "high"
    if 8 <= hour < 10 or 15 <= hour < 17:
        return "moderate"
    return "low"


def best_visit_recommendation(destination_type: DestinationType) -> str:
    if destination_type == "nature":
        return "Hari kerja pukul 06.30–09.00 WIB saat udara segar dan pengunjung masih lengang."
    return "Hari kerja pukul 08.00–10.00 WIB atau sore hari pukul 15.30–17.00 WIB."


def build_visit_warnings(
    area: VisitArea,
    weather: WeatherInfo,
    crowd_level: CrowdLevel,
) -> list[str]:
    warnings: list[str] = []
    code = weather.weather_code

    if 200 <= code < 300:
        warnings.append(
            "Peringatan hujan petir di area destinasi. Tunda aktivitas luar ruang hingga cuaca membaik."
        )
    elif code in {502, 503, 504, 522, 531}:
        if area.destination_type == "nature":
            warnings.append(
                "Peringatan hujan lebat di destinasi alam: jalur berpotensi licin dan jarak pandang menurun. "
                "Siapkan jas hujan dan pertimbangkan jadwal ulang."
            )
        else:
            warnings.append(
                "Peringatan hujan lebat di sekitar destinasi. Siapkan payung atau jas hujan sebelum berangkat."
            )
    elif 300 <= code < 400 or 500 <= code < 600:
        warnings.append("Terpantau hujan atau gerimis di sekitar destinasi. Disarankan membawa payung atau jas hujan.")
    elif 700 <= code < 800:
        if area.destination_type == "nature":
            warnings.append(
                "Peringatan kabut tebal di destinasi alam: jarak pandang terbatas, berhati-hati di jalur terbuka."
            )
        else:
            warnings.append("Terpantau kabut tipis di sekitar area destinasi. Perhatikan jarak pandang saat berkendara.")

    if weather.wind_speed_ms is not None and weather.wind_speed_ms >= 10.0:
        warnings.append("Angin kencang terdeteksi di area destinasi. Hindari berteduh di bawah pohon besar.")

    if area.destination_type == "nature" and weather.temperature_c <= 16.0:
        warnings.append("Suhu udara cukup dingin di area alam. Disarankan membawa jaket hangat.")

    if crowd_level == "very_high":
        warnings.append(
            f"Tingkat keramaian diperkirakan sangat tinggi. Saran waktu terbaik berkunjung: "
            f"{best_visit_recommendation(area.destination_type)}"
        )
    elif crowd_level == "high":
        warnings.append(
            f"Destinasi diperkirakan ramai. Saran waktu terbaik berkunjung: "
            f"{best_visit_recommendation(area.destination_type)}"
        )

    return warnings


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


class CachedWeather:
    def __init__(
        self,
        area: VisitArea,
        client: httpx2.AsyncClient,
        api_key: str,
        ttl: int,
        clock: Callable[[], float],
    ):
        self.area = area
        self.client = client
        self.api_key = api_key.strip()
        self.ttl = ttl
        self.max_age = ttl * 2
        self.clock = clock
        self.cached: WeatherInfo | None = None
        self.cached_at = 0.0
        self.retry_at = 0.0
        self.lock = asyncio.Lock()

    async def _fetch_openweather(self) -> WeatherInfo:
        # Menggunakan OpenWeatherMap Current Weather Data 2.5 (Free Tier)
        response = await self.client.get(
            OPENWEATHER_CURRENT_URL,
            params={
                "lat": self.area.latitude,
                "lon": self.area.longitude,
                "appid": self.api_key,
                "units": "metric",
                "lang": "id",
            },
        )
        payload = response.raise_for_status().json()
        weather_list = payload.get("weather") or []
        main = payload.get("main") or {}
        wind = payload.get("wind") or {}
        if not weather_list or "temp" not in main:
            raise ValueError("Invalid OpenWeatherMap payload")
        entry = weather_list[0]
        return WeatherInfo(
            temperature_c=round(float(main["temp"]), 1),
            feels_like_c=round(float(main["feels_like"]), 1) if "feels_like" in main else None,
            humidity=int(main["humidity"]) if "humidity" in main else None,
            condition=str(entry.get("main", "Unknown")),
            description=str(entry.get("description", "")).strip() or "tidak diketahui",
            icon=str(entry.get("icon", "01d")),
            weather_code=int(entry.get("id", 800)),
            wind_speed_ms=round(float(wind["speed"]), 1) if "speed" in wind else None,
            source="openweathermap",
            fetched_at=datetime.now(UTC),
        )

    async def read(self) -> WeatherInfo:
        async with self.lock:
            age = self.clock() - self.cached_at
            if self.cached is not None and age < self.ttl:
                return self.cached

            if not self.api_key:
                self.cached = fallback_weather(self.area)
                self.cached_at = self.clock()
                return self.cached

            if self.clock() >= self.retry_at:
                try:
                    async with asyncio.timeout(PARTNER_TIMEOUT):
                        info = await self._fetch_openweather()
                except (httpx2.HTTPError, ValueError, KeyError, TypeError, TimeoutError) as error:
                    self.retry_at = self.clock() + FAILURE_COOLDOWN
                    logger.warning("Weather provider OpenWeatherMap unavailable (%s)", type(error).__name__)
                else:
                    logger.info("Weather provider OpenWeatherMap succeeded (%.1f C)", info.temperature_c)
                    self.cached = info
                    self.cached_at = self.clock()
                    return self.cached

            age = self.clock() - self.cached_at
            if self.cached is not None and self.cached.source == "openweathermap" and age < self.max_age:
                return self.cached
            return fallback_weather(self.area)


FACILITY_LIST = TypeAdapter(list[Facility])


def distance_from_origin(area: VisitArea, latitude: float, longitude: float) -> float:
    start_lat = radians(area.latitude)
    end_lat = radians(latitude)
    lon_delta = radians(longitude - area.longitude)
    half_chord = sin((end_lat - start_lat) / 2) ** 2 + cos(start_lat) * cos(end_lat) * sin(lon_delta / 2) ** 2
    return 12_742_000 * asin(sqrt(min(1, half_chord)))


def create_feeds(
    client: httpx2.AsyncClient,
    area: VisitArea,
    clock: Callable[[], float],
    weather_api_key: str = "",
    weather_cache_ttl: int = DEFAULT_WEATHER_CACHE_TTL,
) -> tuple[CachedFeed[Hazard] | None, CachedFeed[NearbyFacility] | None, CachedWeather]:
    weather_feed = CachedWeather(area, client, weather_api_key, weather_cache_ttl, clock)
    if area.bbox is None:
        return (None, None, weather_feed)

    bbox = area.bbox
    min_lon, min_lat, max_lon, max_lat = map(float, bbox.split(","))

    def distance_in_area(latitude: float, longitude: float) -> float | None:
        if not (min_lat <= latitude <= max_lat and min_lon <= longitude <= max_lon):
            return None
        distance = distance_from_origin(area, latitude, longitude)
        if area.radius_m is not None and distance > area.radius_m:
            return None
        return distance

    async def fetch_hazards() -> list[Hazard]:
        response = await client.get("https://lululala.stei.fun/api/hazards", params={"bbox": bbox})
        data = HazardList.model_validate_json(response.raise_for_status().content)
        if data.city.casefold() != "bandung":
            raise ValueError("Unexpected hazard coverage")
        return [hazard for hazard in data.hazards if distance_in_area(hazard.lat, hazard.lon) is not None]

    async def fetch_facilities() -> list[NearbyFacility]:
        response = await client.get("https://jinpachi.stei.fun/api/facilities", params={"bbox": bbox})
        facilities = FACILITY_LIST.validate_json(response.raise_for_status().content)
        nearby = []
        for facility in facilities:
            distance = distance_in_area(facility.latitude, facility.longitude)
            if distance is not None:
                nearby.append((distance, facility))
        nearby.sort(key=lambda entry: entry[0])
        return [
            NearbyFacility(**facility.model_dump(), distance_m=round(distance))
            for distance, facility in nearby[:3]
        ]

    return (
        CachedFeed("LintasSiaga", fetch_hazards, 60, 300, clock),
        CachedFeed("SetaraSehat", fetch_facilities, 900, 3600, clock),
        weather_feed,
    )


def create_app(
    transport: httpx2.AsyncBaseTransport | None = None,
    clock: Callable[[], float] = monotonic,
    weather_api_key: str | None = None,
    weather_cache_ttl: int | None = None,
    now: Callable[[], datetime] = lambda: datetime.now(WIB),
) -> FastAPI:
    resolved_api_key = _env_value("OPENWEATHER_API_KEY") if weather_api_key is None else weather_api_key
    resolved_ttl = parse_weather_cache_ttl() if weather_cache_ttl is None else max(60, weather_cache_ttl)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with httpx2.AsyncClient(transport=transport, timeout=PARTNER_TIMEOUT) as client:
            app.state.visit_feeds = {
                destination_id: create_feeds(client, area, clock, resolved_api_key, resolved_ttl)
                for destination_id, area in VISIT_AREAS.items()
            }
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
        section: Literal["hazards", "facilities", "weather"] | None = None,
    ) -> VisitContext:
        area = VISIT_AREAS.get(destination_id)
        if area is None:
            raise HTTPException(status_code=404, detail="Destinasi belum tercakup oleh data mitra.")

        hazards, facilities, weather_feed = request.app.state.visit_feeds[destination_id]
        context = VisitContext(scope=area.scope, demo=area.demo)
        if section == "hazards":
            if hazards is None:
                raise HTTPException(status_code=404, detail="Data kondisi jalan mitra belum tersedia untuk wilayah ini.")
            context.hazards = await hazards.read()
        elif section == "facilities":
            if facilities is None:
                raise HTTPException(status_code=404, detail="Data fasilitas mitra belum tersedia untuk wilayah ini.")
            context.facilities = await facilities.read()
        elif section == "weather":
            weather = await weather_feed.read()
            crowd = estimate_crowd_level(area.destination_type, now())
            context.weather = weather
            context.crowd_level = crowd
            context.best_visit_time = best_visit_recommendation(area.destination_type)
            context.warnings = build_visit_warnings(area, weather, crowd)
        else:
            if hazards is not None and facilities is not None:
                context.hazards, context.facilities, weather = await asyncio.gather(
                    hazards.read(), facilities.read(), weather_feed.read()
                )
            else:
                weather = await weather_feed.read()
            crowd = estimate_crowd_level(area.destination_type, now())
            context.weather = weather
            context.crowd_level = crowd
            context.best_visit_time = best_visit_recommendation(area.destination_type)
            context.warnings = build_visit_warnings(area, weather, crowd)
        return context

    return app
