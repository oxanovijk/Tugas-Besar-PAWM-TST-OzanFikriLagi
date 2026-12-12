import os
import subprocess
import sys
from pathlib import Path
from secrets import token_urlsafe
from tempfile import TemporaryDirectory
from unittest import TestCase

from fastapi.testclient import TestClient

from jejaknusantara.api import create_app
from jejaknusantara.database import connect
from jejaknusantara.partner_keys import create_key
from catalog_fixture import seed_catalog_fixture


class ApiTest(TestCase):
    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.database = Path(directory) / "test.sqlite3"
        seed_catalog_fixture(self.database)
        self.client = self.enterContext(TestClient(create_app(self.database)))

    def test_health_checks_the_database(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_filters_can_be_combined(self):
        response = self.client.get(
            "/api/destinations",
            params={"q": " BUKIT ", "region": "wilayah uji", "category": "alam"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.json()], ["bukit-uji"])

    def test_search_matches_related_published_story_titles(self):
        response = self.client.get("/api/destinations", params={"q": "lentera"})
        self.assertEqual(response.status_code, 200)
        self.assertCountEqual(
            [item["id"] for item in response.json()],
            ["bukit-uji", "balai-uji"],
        )

    def test_search_treats_sql_wildcards_as_literal_text(self):
        response = self.client.get("/api/destinations", params={"q": "%"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_can_follow_a_story_to_a_second_destination(self):
        destination = self.client.get("/api/destinations/bukit-uji")
        self.assertEqual(destination.status_code, 200)
        self.assertIn("latitude", destination.json())
        self.assertIn("visit_information", destination.json())
        self.assertEqual(
            [story["id"] for story in destination.json()["stories"]],
            ["cerita-uji-lentera"],
        )

        story = self.client.get("/api/cultural-stories/cerita-uji-lentera")
        self.assertEqual(story.status_code, 200)
        self.assertIn("source", story.json())
        self.assertCountEqual(
            [item["id"] for item in story.json()["destinations"]],
            ["bukit-uji", "balai-uji"],
        )

    def test_draft_records_are_hidden_from_list_detail_and_search(self):
        destinations = self.client.get("/api/destinations")
        self.assertEqual(destinations.status_code, 200)
        self.assertCountEqual(
            [item["id"] for item in destinations.json()],
            ["bukit-uji", "balai-uji"],
        )

        for path in (
            "/api/destinations/situs-temu",
            "/api/cultural-stories/kidung-senja",
            "/api/destinations/tidak-ada",
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)

        search = self.client.get("/api/destinations", params={"q": "Kidung Senja"})
        self.assertEqual(search.status_code, 200)
        self.assertEqual(search.json(), [])

    def test_rejects_query_longer_than_100_characters(self):
        response = self.client.get("/api/destinations", params={"q": "x" * 101})
        self.assertEqual(response.status_code, 422)

    def test_api_contract_is_available(self):
        response = self.client.get("/openapi.json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("/api/cultural-stories/{story_id}", response.json()["paths"])

    def test_public_swagger_loads_its_contract_under_the_api_prefix(self):
        docs = self.client.get("/api/docs")
        contract = self.client.get("/api/openapi.json")

        self.assertEqual(docs.status_code, 200)
        self.assertIn("url: '/api/openapi.json'", docs.text)
        self.assertEqual(contract.status_code, 200)
        self.assertEqual(contract.json(), self.client.get("/openapi.json").json())

    def test_expo_web_origins_can_read_catalog_and_preflight_bearer_requests(self):
        for origin in ("http://localhost:8081", "http://127.0.0.1:8083", "http://192.168.1.40:8081"):
            with self.subTest(origin=origin):
                catalog = self.client.get("/api/destinations", headers={"Origin": origin})
                self.assertEqual(catalog.status_code, 200)
                self.assertEqual(catalog.headers.get("Access-Control-Allow-Origin"), origin)
                self.assertNotIn("Access-Control-Allow-Credentials", catalog.headers)

                preflight = self.client.options(
                    "/api/auth/me",
                    headers={
                        "Origin": origin,
                        "Access-Control-Request-Method": "GET",
                        "Access-Control-Request-Headers": "authorization, content-type",
                    },
                )
                self.assertEqual(preflight.status_code, 200)
                self.assertEqual(preflight.headers.get("Access-Control-Allow-Origin"), origin)
                self.assertIn("authorization", preflight.headers["Access-Control-Allow-Headers"].lower())

        response = self.client.get("/api/destinations", headers={"Origin": "https://localhost.example.test"})
        self.assertNotIn("Access-Control-Allow-Origin", response.headers)

    def test_seed_can_be_run_again_without_duplicates(self):
        seed_catalog_fixture(self.database)
        response = self.client.get("/api/destinations")
        self.assertEqual(response.status_code, 200)
        self.assertCountEqual(
            [item["id"] for item in response.json()],
            ["bukit-uji", "balai-uji"],
        )

    def add_legacy_demo_to_catalog(self):
        with connect(self.database) as database:
            database.executemany("""
                INSERT INTO destinations (id, name, region, category, description, latitude, longitude, visit_information, status)
                SELECT ?, ?, 'Lirang', category, description, latitude, longitude, visit_information, 'published'
                FROM destinations WHERE id = ?
            """, [("lembah-ranu", "Lembah Ranu", "bukit-uji"), ("padepokan-sora", "Padepokan Sora", "balai-uji")])
            database.execute("""
                INSERT INTO cultural_stories (id, title, category, narrative, source, status)
                SELECT 'tradisi-lentera', title, category, narrative, source, status
                FROM cultural_stories WHERE id = 'cerita-uji-lentera'
            """)
            database.executemany("""
                INSERT INTO destination_stories (destination_id, story_id) VALUES (?, 'tradisi-lentera')
            """, [("lembah-ranu",), ("padepokan-sora",), ("situs-temu",)])

    def test_startup_retires_legacy_demo_for_catalog_story_and_bookmarks(self):
        account = self.client.post("/api/auth/register", json={
            "username": "uji-lama", "email": "uji-lama@example.test", "password": token_urlsafe(24),
        })
        self.assertEqual(account.status_code, 201)
        auth_headers = {"Authorization": "Bearer " + account.json()["access_token"]}
        partner_headers = {"X-API-Key": create_key(self.database, "mitra-uji")}
        self.add_legacy_demo_to_catalog()
        for destination in ("lembah-ranu", "padepokan-sora", "bukit-uji"):
            self.assertEqual(self.client.put(f"/api/me/favorites/{destination}", headers=auth_headers).status_code, 204)

        for _ in range(2):
            with TestClient(create_app(self.database)) as client:
                for destination in ("lembah-ranu", "padepokan-sora"):
                    self.assertEqual(client.get(f"/api/destinations/{destination}").status_code, 404)
                    self.assertEqual(client.put(f"/api/me/favorites/{destination}", headers=auth_headers).status_code, 404)
                self.assertEqual(client.get("/api/cultural-stories/tradisi-lentera").status_code, 404)
                self.assertEqual(client.get("/api/destinations", params={"q": "ranu"}).json(), [])
                self.assertEqual(client.get("/api/partners/destinations", params={"region": "Lirang"},
                                            headers=partner_headers).json(), [])
                favorites = client.get("/api/me/favorites", headers=auth_headers).json()
                self.assertEqual([item["id"] for item in favorites], ["bukit-uji"])

    def test_retirement_preserves_a_story_with_another_published_destination(self):
        self.add_legacy_demo_to_catalog()
        with connect(self.database) as database:
            database.execute("INSERT INTO destination_stories VALUES ('bukit-uji', 'tradisi-lentera')")

        with TestClient(create_app(self.database)) as client:
            story = client.get("/api/cultural-stories/tradisi-lentera")
            self.assertEqual(story.status_code, 200)
            self.assertEqual([item["id"] for item in story.json()["destinations"]], ["bukit-uji"])

    def publish_cultural_catalog(self):
        return self.run_publication("publish_cultural_catalog")

    def run_publication(self, module):
        return subprocess.run(
            [sys.executable, "-X", "utf8", "-m", f"jejaknusantara.{module}"],
            env={**os.environ, "JEJAK_DATABASE": str(self.database)},
            capture_output=True,
            encoding="utf-8",
        )

    def test_publishing_adds_verified_catalog_and_preserves_existing_items(self):
        key = create_key(self.database, "mitra-uji")
        original = self.client.get("/api/destinations/bukit-uji").json()
        for _ in range(2):
            result = self.publish_cultural_catalog()
            self.assertEqual(result.returncode, 0, result.stderr)

        catalog = self.client.get("/api/destinations").json()
        self.assertCountEqual(
            [item["id"] for item in catalog],
            [
                "bukit-uji", "balai-uji", "candi-borobudur", "candi-mendut",
                "candi-pawon", "candi-prambanan", "candi-sewu", "candi-kalasan",
                "gedung-merdeka", "hotel-savoy-homann",
            ],
        )
        filtered_ids = []
        for category, expected_count in (("Alam", 1), ("Budaya", 9)):
            with self.subTest(category=category):
                response = self.client.get("/api/destinations", params={"category": category})
                self.assertEqual(response.status_code, 200)
                items = response.json()
                self.assertEqual(len(items), expected_count)
                self.assertTrue(all(item["category"] == category for item in items))
                filtered_ids.extend(item["id"] for item in items)
        self.assertCountEqual(filtered_ids, [item["id"] for item in catalog])
        self.assertEqual(self.client.get("/api/destinations/bukit-uji").json(), original)
        self.assertEqual(self.client.get("/api/destinations/situs-temu").status_code, 404)

        destination = self.client.get("/api/destinations/gedung-merdeka").json()
        self.assertEqual((destination["latitude"], destination["longitude"]), (-6.921217, 107.609178))
        self.assertEqual([story["id"] for story in destination["stories"]], ["langkah-bersejarah"])
        story = self.client.get("/api/cultural-stories/langkah-bersejarah").json()
        self.assertIn("mkaa.kemlu.go.id", story["source"])
        self.assertCountEqual(
            [item["id"] for item in story["destinations"]],
            ["gedung-merdeka", "hotel-savoy-homann"],
        )
        partner = self.client.get(
            "/api/partners/destinations",
            params={"region": "Jawa Barat", "category": "Budaya", "q": "langkah bersejarah"},
            headers={"X-API-Key": key},
        )
        self.assertEqual(partner.status_code, 200)
        self.assertCountEqual([item["id"] for item in partner.json()], ["gedung-merdeka", "hotel-savoy-homann"])
        temples = self.client.get("/api/destinations", params={"q": "sumbu"}).json()
        self.assertCountEqual([item["id"] for item in temples], ["candi-borobudur", "candi-mendut", "candi-pawon"])

    def test_nature_publication_expands_both_the_filtered_and_combined_catalog(self):
        for module in ("publish_cultural_catalog", "publish_nature_catalog", "publish_nature_catalog"):
            result = self.run_publication(module)
            self.assertEqual(result.returncode, 0, result.stderr)

        nature = self.client.get("/api/destinations", params={"category": "Alam"}).json()
        culture = self.client.get("/api/destinations", params={"category": "Budaya"}).json()
        all_destinations = self.client.get("/api/destinations").json()
        self.assertCountEqual(
            [item["id"] for item in nature],
            [
                "bukit-uji", "kawah-putih", "ranca-upas", "situ-patenggang", "tahura-djuanda",
                "tebing-keraton", "telaga-warna-pengilon", "kawah-sikidang", "goa-pindul",
                "sungai-oyo-bejiharjo", "air-terjun-sri-gethuk",
            ],
        )
        self.assertEqual(len(culture), 9)
        self.assertCountEqual([item["id"] for item in all_destinations], [item["id"] for item in nature + culture])
        self.assertEqual(self.client.get("/api/destinations/situs-temu").status_code, 404)

        linked = self.client.get("/api/destinations", params={"category": "Alam", "q": "di kaki gunung patuha"})
        self.assertCountEqual([item["id"] for item in linked.json()], ["kawah-putih", "ranca-upas", "situ-patenggang"])
        detail = self.client.get("/api/destinations/kawah-putih").json()
        self.assertEqual([story["id"] for story in detail["stories"]], ["di-kaki-gunung-patuha"])

    def test_publication_rolls_back_for_an_existing_story_with_different_content(self):
        with connect(self.database) as database:
            database.execute("""
                INSERT INTO cultural_stories (id, title, category, narrative, source, status)
                VALUES ('langkah-bersejarah', 'Langkah Bersejarah di Jalan Asia Afrika',
                        'Sejarah', 'Narasi lain', 'Sumber lain', 'published')
            """)
        story_path = "/api/cultural-stories/langkah-bersejarah"
        original = self.client.get(story_path).json()
        result = self.publish_cultural_catalog()
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("langkah-bersejarah", result.stderr)
        catalog = self.client.get("/api/destinations").json()
        self.assertCountEqual([item["id"] for item in catalog], ["bukit-uji", "balai-uji"])
        self.assertEqual(self.client.get(story_path).json(), original)

    def test_publication_rolls_back_for_an_existing_destination_with_different_content(self):
        with connect(self.database) as database:
            database.execute("""
                INSERT INTO destinations (
                    id, name, region, category, description, latitude, longitude, visit_information, status
                ) VALUES ('gedung-merdeka', 'Gedung Merdeka', 'Jawa Barat', 'Budaya',
                          'Deskripsi lain', -6.921217, 107.609178, 'Informasi lain', 'published')
            """)
        destination_path = "/api/destinations/gedung-merdeka"
        original = self.client.get(destination_path).json()
        result = self.publish_cultural_catalog()
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("gedung-merdeka", result.stderr)
        self.assertEqual(self.client.get(destination_path).json(), original)
        self.assertEqual(self.client.get("/api/destinations/candi-borobudur").status_code, 404)

    def test_fresh_database_starts_without_demo_records(self):
        fresh_database = self.database.with_name("fresh.sqlite3")
        with TestClient(create_app(fresh_database)) as client:
            response = client.get("/api/destinations")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_trailing_slash_does_not_redirect_behind_the_gateway(self):
        response = self.client.get("/api/destinations/", follow_redirects=False)
        self.assertEqual(response.status_code, 404)

    def test_search_phrase_does_not_join_unrelated_fields(self):
        response = self.client.get("/api/destinations", params={"q": "bukit destinasi"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])
