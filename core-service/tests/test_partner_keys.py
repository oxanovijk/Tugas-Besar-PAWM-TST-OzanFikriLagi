import os
import subprocess
import sys
from hashlib import sha256
from pathlib import Path
from secrets import token_urlsafe
from tempfile import TemporaryDirectory
from unittest import TestCase

from fastapi.testclient import TestClient

from jejaknusantara.api import create_app
from jejaknusantara.database import connect
from catalog_fixture import seed_catalog_fixture


class PartnerKeyTest(TestCase):
    def setUp(self):
        self.directory = Path(self.enterContext(TemporaryDirectory()))
        self.database = self.directory / "test.sqlite3"

    def command(self, action, group, *, default_database=False):
        env = {**os.environ, "PYTHONPATH": str(Path(__file__).resolve().parents[1])}
        if default_database:
            env.pop("JEJAK_DATABASE", None)
        else:
            env["JEJAK_DATABASE"] = str(self.database)
        return subprocess.run(
            [sys.executable, "-m", "jejaknusantara.partner_keys", action, group],
            cwd=self.directory,
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )

    def test_one_hashed_key_per_group_and_immediate_revocation(self):
        result = self.command("create", "Kelompok-07")
        self.assertEqual(result.returncode, 0, result.stderr)
        key = result.stdout.strip()
        self.assertTrue(key)
        duplicate = self.command("create", "kelompok-07")
        self.assertNotEqual(duplicate.returncode, 0)
        self.assertEqual(duplicate.stdout, "")
        other = self.command("create", "kelompok-08")
        self.assertEqual(other.returncode, 0, other.stderr)
        other_key = other.stdout.strip()
        self.assertNotEqual(key, other_key)

        with connect(self.database) as database:
            row = database.execute("SELECT * FROM partner_api_keys WHERE group_id = 'kelompok-07'").fetchone()
        self.assertEqual(row["key_hash"], sha256(key.encode()).hexdigest())
        self.assertNotIn(key, list(row))

        seed_catalog_fixture(self.database)
        url = "/api/partners/destinations"
        headers = {"X-API-Key": key}
        with TestClient(create_app(self.database)) as client:
            for rejected in ({}, {"X-API-Key": "jnk_" + token_urlsafe(32)}, {"Authorization": "Bearer " + key}):
                response = client.get(url, headers=rejected)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.headers["cache-control"], "no-store")

            filters = {"region": "wilayah uji", "category": "alam"}
            partner = client.get(url, params=filters, headers=headers)
            public = client.get("/api/destinations", params=filters)
            self.assertEqual(partner.status_code, 200)
            self.assertEqual(partner.json(), public.json())
            self.assertEqual([item["id"] for item in partner.json()], ["bukit-uji"])
            self.assertEqual(partner.headers["cache-control"], "no-store")

            self.assertEqual(self.command("revoke", "KELOMPOK-07").returncode, 0)
            self.assertEqual(client.get(url, headers=headers).status_code, 401)
            self.assertEqual(client.get(url, headers={"X-API-Key": other_key}).status_code, 200)
            self.assertEqual(client.get("/api/destinations").status_code, 200)

            replacement = self.command("create", "kelompok-07")
            self.assertEqual(replacement.returncode, 0, replacement.stderr)
            self.assertEqual(client.get(url, headers={"X-API-Key": replacement.stdout.strip()}).status_code, 200)
            self.assertEqual(client.get(url, headers=headers).status_code, 401)

    def test_admin_can_issue_a_key_on_a_fresh_default_database(self):
        result = self.command("create", "kelompok_default", default_database=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        database = self.directory / "data" / "jejaknusantara.sqlite3"
        self.assertTrue(database.exists())
        with TestClient(create_app(database)) as client:
            response = client.get("/api/partners/destinations", headers={"X-API-Key": result.stdout.strip()})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), [])

    def test_public_contract_describes_the_partner_key_security_scheme(self):
        with TestClient(create_app(self.database)) as client:
            contract = client.get("/api/openapi.json").json()
        paths = contract["paths"]
        self.assertNotIn("security", paths["/api/destinations"]["get"])
        self.assertEqual(paths["/api/partners/destinations"]["get"]["security"], [{"PartnerApiKey": []}])
        scheme = contract["components"]["securitySchemes"]["PartnerApiKey"]
        self.assertEqual((scheme["type"], scheme["in"], scheme["name"]), ("apiKey", "header", "X-API-Key"))
