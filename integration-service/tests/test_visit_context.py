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


class VisitContextTests(TestCase):
    def setUp(self):
        self.seconds = 0
        self.unavailable = False
        self.calls = []
        self.hazards = []

        def respond(request):
            self.calls.append(request.url)
            if self.unavailable:
                raise httpx2.ReadTimeout("upstream timeout", request=request)
            return httpx2.Response(200, json={"city": "Bandung", "total": len(self.hazards), "hazards": self.hazards})

        app = create_app(transport=httpx2.MockTransport(respond), clock=lambda: self.seconds)
        self.client = self.enterContext(TestClient(app))

    def test_demo_context_consumes_public_incidents_and_keeps_empty_state(self):
        response = self.client.get("/api/visit-context/lembah-ranu")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data["demo"])
        self.assertEqual(set(data), {"scope", "demo", "hazards"})
        self.assertEqual(data["hazards"]["status"], "empty")
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(self.calls[0].host, "lululala.stei.fun")
        self.assertEqual(self.calls[0].path, "/api/hazards")
        self.assertEqual(self.calls[0].params["bbox"], "107.55,-6.97,107.70,-6.85")

    def test_old_empty_feed_is_unavailable_during_timeout(self):
        self.client.get("/api/visit-context/lembah-ranu")
        self.seconds = 61
        self.unavailable = True
        data = self.client.get("/api/visit-context/lembah-ranu").json()
        self.assertEqual(data["hazards"]["status"], "unavailable")
        self.assertEqual(len(self.calls), 2)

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
