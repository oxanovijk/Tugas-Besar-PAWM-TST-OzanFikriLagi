from datetime import datetime
from unittest import TestCase
from unittest.mock import patch

import httpx2
from fastapi.testclient import TestClient

from visit_api import VISIT_AREAS, WIB, VisitArea, create_app, estimate_crowd_level


HAZARD = {
    "id": 2,
    "incident_type": "genangan",
    "severity": 2,
    "lat": -6.9,
    "lon": 107.6,
    "status": "Aktif",
    "last_report_at": "2026-12-07T15:20:00Z",
}

FACILITY = {
    "id": "faskes-coblong-01",
    "name": "Puskesmas Dago",
    "facility_type": "puskesmas",
    "district": "Coblong",
    "latitude": -6.8842,
    "longitude": 107.6145,
    "services": ["Poli Umum"],
    "operating_hours": "07:30 - 14:30",
    "readiness_status": "Siap Melayani",
}

OPENWEATHER_HEAVY_RAIN = {
    "weather": [{"id": 502, "main": "Rain", "description": "hujan lebat", "icon": "10d"}],
    "main": {"temp": 15.4, "feels_like": 14.8, "humidity": 92},
    "wind": {"speed": 11.2},
}

OPENWEATHER_FOG = {
    "weather": [{"id": 741, "main": "Fog", "description": "kabut tebal", "icon": "50d"}],
    "main": {"temp": 17.5, "feels_like": 17.2, "humidity": 95},
    "wind": {"speed": 2.0},
}


class VisitContextTests(TestCase):
    def setUp(self):
        self.enterContext(patch.dict(VISIT_AREAS, {
            "area-uji": VisitArea("Area uji Kota Bandung", -6.9, 107.6, "107.55,-6.97,107.70,-6.85",
                                  destination_type="nature", demo=True),
        }))
        self.seconds = 0
        self.unavailable = False
        self.facilities_unavailable = False
        self.weather_unavailable = False
        self.weather_payload = OPENWEATHER_HEAVY_RAIN
        self.calls = []
        self.hazards = []
        self.facilities = [FACILITY]
        # Default fixed weekday morning (Selasa, 08:00 WIB)
        self.current_time = datetime(2026, 12, 8, 8, 0, tzinfo=WIB)

        def respond(request):
            self.calls.append(request.url)
            if request.url.host == "api.openweathermap.org":
                if self.weather_unavailable:
                    raise httpx2.ReadTimeout("weather timeout", request=request)
                return httpx2.Response(200, json=self.weather_payload)
            if request.url.host == "jinpachi.stei.fun":
                if self.facilities_unavailable:
                    raise httpx2.ReadTimeout("upstream timeout", request=request)
                return httpx2.Response(200, json=self.facilities)
            if request.url.host != "lululala.stei.fun":
                raise AssertionError(f"Unexpected upstream request: {request.url}")
            if self.unavailable:
                raise httpx2.ReadTimeout("upstream timeout", request=request)
            return httpx2.Response(200, json={"city": "Bandung", "total": len(self.hazards), "hazards": self.hazards})

        self.respond = respond
        app = create_app(
            transport=httpx2.MockTransport(respond),
            clock=lambda: self.seconds,
            weather_api_key="",
            now=lambda: self.current_time,
        )
        self.client = self.enterContext(TestClient(app))

    def test_demo_context_includes_both_public_feeds(self):
        response = self.client.get("/api/visit-context/area-uji")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["demo"])
        self.assertEqual(
            set(data),
            {"scope", "demo", "hazards", "facilities", "weather", "crowd_level", "best_visit_time", "warnings"},
        )
        self.assertEqual(data["hazards"]["status"], "empty")
        self.assertEqual(data["facilities"]["status"], "ready")
        self.assertEqual(data["facilities"]["items"][0]["name"], "Puskesmas Dago")
        self.assertEqual(data["weather"]["source"], "fallback")
        self.assertEqual(data["crowd_level"], "low")
        self.assertEqual(data["warnings"], [])
        self.assertCountEqual(
            [(url.host, url.path, url.params["bbox"]) for url in self.calls],
            [
                ("lululala.stei.fun", "/api/hazards", "107.55,-6.97,107.70,-6.85"),
                ("jinpachi.stei.fun", "/api/facilities", "107.55,-6.97,107.70,-6.85"),
            ],
        )

    def test_old_empty_feed_is_unavailable_during_timeout(self):
        path = "/api/visit-context/area-uji?section=hazards"
        self.client.get(path)
        self.seconds = 61
        self.unavailable = True
        data = self.client.get(path).json()
        self.assertEqual(data["hazards"]["status"], "unavailable")
        self.assertEqual(len(self.calls), 2)

    def test_gedung_merdeka_context_filters_and_measures_from_the_real_site(self):
        at_site = {**FACILITY, "id": "at-site", "latitude": -6.921217, "longitude": 107.609178}
        corner = {"latitude": -6.966, "longitude": 107.654}
        self.hazards = [{**HAZARD, "id": 3, "lat": corner["latitude"], "lon": corner["longitude"]}, HAZARD]
        self.facilities = [FACILITY, {**FACILITY, **corner, "id": "outside-radius"}, at_site]

        response = self.client.get("/api/visit-context/gedung-merdeka")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertFalse(data["demo"])
        self.assertIn("Gedung Merdeka", data["scope"])
        self.assertEqual([item["id"] for item in data["hazards"]["items"]], [2])
        self.assertEqual(
            [(item["id"], item["distance_m"]) for item in data["facilities"]["items"]],
            [("at-site", 0), ("faskes-coblong-01", 4158)],
        )
        self.assertCountEqual(
            [(url.host, url.params["bbox"]) for url in self.calls],
            [
                ("lululala.stei.fun", "107.5638,-6.9662,107.6545,-6.8762"),
                ("jinpachi.stei.fun", "107.5638,-6.9662,107.6545,-6.8762"),
            ],
        )

    def test_gedung_merdeka_section_retry_keeps_the_demo_cache_separate(self):
        demo_path = "/api/visit-context/area-uji?section=facilities"
        self.client.get(demo_path)
        self.facilities = [{**FACILITY, "id": "new-facility", "latitude": -6.921217, "longitude": 107.609178}]

        response = self.client.get("/api/visit-context/gedung-merdeka?section=facilities")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertNotIn("hazards", data)
        self.assertEqual([item["id"] for item in data["facilities"]["items"]], ["new-facility"])
        demo = self.client.get(demo_path).json()
        self.assertEqual([item["id"] for item in demo["facilities"]["items"]], ["faskes-coblong-01"])
        self.assertEqual([url.host for url in self.calls], ["jinpachi.stei.fun"] * 2)

    def test_road_cache_uses_stale_items_briefly(self):
        self.hazards = [HAZARD]
        self.client.get("/api/visit-context/area-uji")
        self.seconds = 61
        self.unavailable = True
        response = self.client.get("/api/visit-context/area-uji?section=hazards")
        self.assertEqual(response.json()["hazards"]["status"], "stale")
        self.assertEqual(self.calls[-1].path, "/api/hazards")
        self.seconds = 301
        response = self.client.get("/api/visit-context/area-uji?section=hazards")
        self.assertEqual(response.json()["hazards"]["status"], "unavailable")

    def test_unmapped_destination_does_not_call_upstream(self):
        for destination in ("lembah-ranu", "padepokan-sora", "destinasi-tidak-ada"):
            with self.subTest(destination=destination):
                self.assertEqual(self.client.get("/api/visit-context/" + destination).status_code, 404)
        self.assertEqual(self.calls, [])

    def test_road_feed_pauses_briefly_after_an_outage(self):
        self.unavailable = True
        first = self.client.get("/api/visit-context/area-uji?section=hazards").json()
        self.assertEqual(first["hazards"]["status"], "unavailable")
        self.seconds = 1
        second = self.client.get("/api/visit-context/area-uji?section=hazards").json()
        self.assertEqual(second["hazards"]["status"], "unavailable")
        self.assertEqual(len(self.calls), 1)

        self.unavailable = False
        self.hazards = [HAZARD]
        self.seconds = 6
        recovered = self.client.get("/api/visit-context/area-uji?section=hazards").json()
        self.assertEqual(recovered["hazards"]["status"], "ready")

    def test_road_cache_drops_incidents_outside_the_demo_bbox(self):
        outside = {**HAZARD, "id": 3, "lat": -7.2}
        self.hazards = [outside, HAZARD]
        response = self.client.get("/api/visit-context/area-uji?section=hazards")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.json()["hazards"]["items"]], [2])

    def test_facilities_retry_returns_only_three_nearest_in_the_demo_area(self):
        nearby = {**FACILITY, "id": "nearby", "latitude": -6.9, "longitude": 107.6}
        farther = {**FACILITY, "id": "farther", "latitude": -6.96}
        farthest = {**FACILITY, "id": "farthest", "latitude": -6.9600001}
        outside = {**FACILITY, "id": "outside", "latitude": -6.84999, "longitude": 107.6}
        self.facilities = [farthest, FACILITY, outside, nearby, farther]

        response = self.client.get("/api/visit-context/area-uji?section=facilities")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertNotIn("hazards", data)
        items = data["facilities"]["items"]
        self.assertEqual([item["id"] for item in items], ["nearby", "faskes-coblong-01", "farther"])
        self.assertEqual(items[0]["distance_m"], 0)
        self.assertEqual([call.host for call in self.calls], ["jinpachi.stei.fun"])

    def test_jinpachi_timeout_keeps_road_data_available(self):
        self.hazards = [HAZARD]
        self.facilities_unavailable = True

        data = self.client.get("/api/visit-context/area-uji").json()
        self.assertEqual(data["hazards"]["status"], "ready")
        self.assertEqual(data["facilities"]["status"], "unavailable")

    def test_facilities_cache_uses_stale_data_for_up_to_an_hour(self):
        path = "/api/visit-context/area-uji?section=facilities"
        self.assertEqual(self.client.get(path).status_code, 200)
        self.facilities_unavailable = True
        self.seconds = 899
        self.assertEqual(self.client.get(path).json()["facilities"]["status"], "ready")
        self.seconds = 901
        self.assertEqual(self.client.get(path).json()["facilities"]["status"], "stale")
        self.seconds = 3601
        self.assertEqual(self.client.get(path).json()["facilities"]["status"], "unavailable")

    def test_openweather_free_api_response_caching_and_nature_warnings(self):
        app = create_app(
            transport=httpx2.MockTransport(self.respond),
            clock=lambda: self.seconds,
            weather_api_key="free-tier-key",
            weather_cache_ttl=1200,
            now=lambda: self.current_time,
        )
        with TestClient(app) as client:
            first = client.get("/api/visit-context/area-uji?section=weather")
            self.assertEqual(first.status_code, 200)
            data = first.json()
            self.assertNotIn("hazards", data)
            self.assertNotIn("facilities", data)
            self.assertEqual(data["weather"]["source"], "openweathermap")
            self.assertEqual(data["weather"]["temperature_c"], 15.4)
            self.assertEqual(data["weather"]["weather_code"], 502)
            self.assertEqual(data["weather"]["icon"], "10d")
            self.assertTrue(any("hujan lebat" in w.lower() for w in data["warnings"]))
            self.assertTrue(any("angin kencang" in w.lower() for w in data["warnings"]))
            self.assertTrue(any("dingin" in w.lower() for w in data["warnings"]))

            weather_calls = [u for u in self.calls if u.host == "api.openweathermap.org"]
            self.assertEqual(len(weather_calls), 1)
            self.assertEqual(weather_calls[0].path, "/data/2.5/weather")
            self.assertEqual(weather_calls[0].params["appid"], "free-tier-key")
            self.assertEqual(weather_calls[0].params["units"], "metric")
            self.assertEqual(weather_calls[0].params["lang"], "id")

            # Dalam TTL 20 menit, harus menggunakan cache in-memory
            self.seconds = 600
            client.get("/api/visit-context/area-uji?section=weather")
            self.assertEqual(len([u for u in self.calls if u.host == "api.openweathermap.org"]), 1)

            # Lewat TTL 20 menit, ambil ulang dari OpenWeatherMap
            self.weather_payload = OPENWEATHER_FOG
            self.seconds = 1201
            refreshed = client.get("/api/visit-context/area-uji?section=weather").json()
            self.assertEqual(len([u for u in self.calls if u.host == "api.openweathermap.org"]), 2)
            self.assertEqual(refreshed["weather"]["weather_code"], 741)
            self.assertTrue(any("kabut tebal" in w.lower() for w in refreshed["warnings"]))

    def test_openweather_timeout_falls_back_safely(self):
        self.weather_unavailable = True
        app = create_app(
            transport=httpx2.MockTransport(self.respond),
            clock=lambda: self.seconds,
            weather_api_key="free-tier-key",
            weather_cache_ttl=1200,
            now=lambda: self.current_time,
        )
        with TestClient(app) as client:
            response = client.get("/api/visit-context/gedung-merdeka?section=weather")
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(data["weather"]["source"], "fallback")
            self.assertEqual(data["weather"]["temperature_c"], 26.0)

    def test_crowd_level_weekend_vs_weekday_logic(self):
        # Sabtu, 10:00 WIB (weekend peak)
        sat_morning = datetime(2026, 12, 12, 10, 0, tzinfo=WIB)
        self.assertEqual(estimate_crowd_level("nature", sat_morning), "very_high")
        self.assertEqual(estimate_crowd_level("cultural", sat_morning), "very_high")

        # Minggu, 16:00 WIB (weekend afternoon)
        sun_afternoon = datetime(2026, 12, 13, 16, 0, tzinfo=WIB)
        self.assertEqual(estimate_crowd_level("nature", sun_afternoon), "high")
        self.assertEqual(estimate_crowd_level("cultural", sun_afternoon), "high")

        # Selasa, 11:00 WIB (weekday midday)
        tue_midday = datetime(2026, 12, 8, 11, 0, tzinfo=WIB)
        self.assertEqual(estimate_crowd_level("nature", tue_midday), "moderate")
        self.assertEqual(estimate_crowd_level("cultural", tue_midday), "high")

        # Selasa, 07:00 WIB (weekday early morning)
        tue_early = datetime(2026, 12, 8, 7, 0, tzinfo=WIB)
        self.assertEqual(estimate_crowd_level("nature", tue_early), "low")
        self.assertEqual(estimate_crowd_level("cultural", tue_early), "low")

        # Pastikan peringatan keramaian + saran waktu terbaik muncul saat akhir pekan
        self.current_time = sat_morning
        weekend_resp = self.client.get("/api/visit-context/area-uji?section=weather").json()
        self.assertEqual(weekend_resp["crowd_level"], "very_high")
        self.assertTrue(any("keramaian" in w.lower() for w in weekend_resp["warnings"]))
        self.assertTrue(weekend_resp["best_visit_time"])

    def test_catalog_destinations_bandung_and_non_bandung(self):
        savoy = self.client.get("/api/visit-context/hotel-savoy-homann")
        self.assertEqual(savoy.status_code, 200)
        savoy_data = savoy.json()
        self.assertIn("hazards", savoy_data)
        self.assertIn("facilities", savoy_data)
        self.assertIn("weather", savoy_data)
        self.assertIn("crowd_level", savoy_data)

        self.calls.clear()
        kawah = self.client.get("/api/visit-context/kawah-putih")
        self.assertEqual(kawah.status_code, 200)
        kawah_data = kawah.json()
        self.assertNotIn("hazards", kawah_data)
        self.assertNotIn("facilities", kawah_data)
        self.assertIn("weather", kawah_data)
        self.assertIn("crowd_level", kawah_data)
        self.assertEqual(self.calls, [])

        borobudur = self.client.get("/api/visit-context/candi-borobudur")
        self.assertEqual(borobudur.status_code, 200)
        self.assertIn("weather", borobudur.json())
        self.assertEqual(self.client.get("/api/visit-context/candi-borobudur?section=hazards").status_code, 404)
