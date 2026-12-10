from unittest import TestCase

import httpx2
from fastapi.testclient import TestClient

from visit_api import create_app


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


class VisitContextTests(TestCase):
    def setUp(self):
        self.seconds = 0
        self.unavailable = False
        self.facilities_unavailable = False
        self.calls = []
        self.hazards = []
        self.facilities = [FACILITY]

        def respond(request):
            self.calls.append(request.url)
            if request.url.host == "jinpachi.stei.fun":
                if self.facilities_unavailable:
                    raise httpx2.ReadTimeout("upstream timeout", request=request)
                return httpx2.Response(200, json=self.facilities)
            if request.url.host != "lululala.stei.fun":
                raise AssertionError(f"Unexpected upstream request: {request.url}")
            if self.unavailable:
                raise httpx2.ReadTimeout("upstream timeout", request=request)
            return httpx2.Response(200, json={"city": "Bandung", "total": len(self.hazards), "hazards": self.hazards})

        app = create_app(transport=httpx2.MockTransport(respond), clock=lambda: self.seconds)
        self.client = self.enterContext(TestClient(app))

    def test_demo_context_includes_both_public_feeds(self):
        response = self.client.get("/api/visit-context/lembah-ranu")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["demo"])
        self.assertEqual(set(data), {"scope", "demo", "hazards", "facilities"})
        self.assertEqual(data["hazards"]["status"], "empty")
        self.assertEqual(data["facilities"]["status"], "ready")
        self.assertEqual(data["facilities"]["items"][0]["name"], "Puskesmas Dago")
        self.assertCountEqual(
            [(url.host, url.path, url.params["bbox"]) for url in self.calls],
            [
                ("lululala.stei.fun", "/api/hazards", "107.55,-6.97,107.70,-6.85"),
                ("jinpachi.stei.fun", "/api/facilities", "107.55,-6.97,107.70,-6.85"),
            ],
        )

    def test_old_empty_feed_is_unavailable_during_timeout(self):
        path = "/api/visit-context/lembah-ranu?section=hazards"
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
        demo_path = "/api/visit-context/lembah-ranu?section=facilities"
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
        self.client.get("/api/visit-context/lembah-ranu")
        self.seconds = 61
        self.unavailable = True
        response = self.client.get("/api/visit-context/lembah-ranu?section=hazards")
        self.assertEqual(response.json()["hazards"]["status"], "stale")
        self.assertEqual(self.calls[-1].path, "/api/hazards")
        self.seconds = 301
        response = self.client.get("/api/visit-context/lembah-ranu?section=hazards")
        self.assertEqual(response.json()["hazards"]["status"], "unavailable")

    def test_unmapped_destination_does_not_call_upstream(self):
        self.assertEqual(self.client.get("/api/visit-context/padepokan-sora").status_code, 404)
        self.assertEqual(self.calls, [])

    def test_road_feed_pauses_briefly_after_an_outage(self):
        self.unavailable = True
        first = self.client.get("/api/visit-context/lembah-ranu?section=hazards").json()
        self.assertEqual(first["hazards"]["status"], "unavailable")
        self.seconds = 1
        second = self.client.get("/api/visit-context/lembah-ranu?section=hazards").json()
        self.assertEqual(second["hazards"]["status"], "unavailable")
        self.assertEqual(len(self.calls), 1)

        self.unavailable = False
        self.hazards = [HAZARD]
        self.seconds = 6
        recovered = self.client.get("/api/visit-context/lembah-ranu?section=hazards").json()
        self.assertEqual(recovered["hazards"]["status"], "ready")

    def test_road_cache_drops_incidents_outside_the_demo_bbox(self):
        outside = {**HAZARD, "id": 3, "lat": -7.2}
        self.hazards = [outside, HAZARD]
        response = self.client.get("/api/visit-context/lembah-ranu?section=hazards")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.json()["hazards"]["items"]], [2])

    def test_facilities_retry_returns_only_three_nearest_in_the_demo_area(self):
        nearby = {**FACILITY, "id": "nearby", "latitude": -6.9, "longitude": 107.6}
        farther = {**FACILITY, "id": "farther", "latitude": -6.96}
        farthest = {**FACILITY, "id": "farthest", "latitude": -6.9600001}
        outside = {**FACILITY, "id": "outside", "latitude": -6.84999, "longitude": 107.6}
        self.facilities = [farthest, FACILITY, outside, nearby, farther]

        response = self.client.get("/api/visit-context/lembah-ranu?section=facilities")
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

        data = self.client.get("/api/visit-context/lembah-ranu").json()
        self.assertEqual(data["hazards"]["status"], "ready")
        self.assertEqual(data["facilities"]["status"], "unavailable")

    def test_facilities_cache_uses_stale_data_for_up_to_an_hour(self):
        path = "/api/visit-context/lembah-ranu?section=facilities"
        self.assertEqual(self.client.get(path).status_code, 200)
        self.facilities_unavailable = True
        self.seconds = 899
        self.assertEqual(self.client.get(path).json()["facilities"]["status"], "ready")
        self.seconds = 901
        self.assertEqual(self.client.get(path).json()["facilities"]["status"], "stale")
        self.seconds = 3601
        self.assertEqual(self.client.get(path).json()["facilities"]["status"], "unavailable")
