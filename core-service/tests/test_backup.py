import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from jejaknusantara import backup_database


class BackupDatabaseTest(TestCase):
    def setUp(self):
        workspace = TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.source = Path(workspace.name) / "catalog.sqlite3"
        self.snapshot = Path(workspace.name) / "snapshot.sqlite3"

    def test_snapshot_includes_committed_wal_data_while_database_is_open(self):
        with closing(sqlite3.connect(self.source)) as source:
            source.execute("PRAGMA journal_mode=WAL")
            source.execute("CREATE TABLE destinations (id TEXT PRIMARY KEY)")
            source.execute("INSERT INTO destinations VALUES ('lembah-ranu')")
            source.commit()

            backup_database.create_snapshot(self.source, self.snapshot)
            source.execute("INSERT INTO destinations VALUES ('padepokan-sora')")
            source.commit()

        with closing(sqlite3.connect(self.snapshot)) as backup:
            self.assertEqual(backup.execute("PRAGMA integrity_check").fetchone(), ("ok",))
            self.assertEqual(backup.execute("SELECT id FROM destinations").fetchall(), [("lembah-ranu",)])

    def test_missing_source_does_not_create_an_empty_database(self):
        with self.assertRaises(sqlite3.OperationalError):
            backup_database.create_snapshot(self.source, self.snapshot)
        self.assertFalse(self.source.exists())
        self.assertFalse(self.snapshot.exists())

    def test_existing_snapshot_is_preserved(self):
        with closing(sqlite3.connect(self.source)):
            pass
        self.snapshot.write_bytes(b"existing snapshot")

        with self.assertRaises(FileExistsError):
            backup_database.create_snapshot(self.source, self.snapshot)

        self.assertEqual(self.snapshot.read_bytes(), b"existing snapshot")
