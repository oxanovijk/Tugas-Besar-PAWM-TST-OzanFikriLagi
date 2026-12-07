import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from .database import default_database_path


def create_snapshot(source: Path, destination: Path) -> None:
    if destination.exists():
        raise FileExistsError(f"Backup sudah ada: {destination}")

    source_uri = f"{source.resolve().as_uri()}?mode=ro"
    with TemporaryDirectory(prefix=".jejak-backup-", dir=destination.parent) as directory:
        snapshot = Path(directory) / "catalog.sqlite3"
        with closing(sqlite3.connect(source_uri, uri=True)) as database:
            with closing(sqlite3.connect(snapshot)) as copy:
                database.backup(copy)
                if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                    raise sqlite3.DatabaseError("Snapshot gagal pemeriksaan integritas.")

        snapshot.chmod(0o600)
        # Publish the verified snapshot without overwriting another backup.
        os.link(snapshot, destination)


def main() -> None:
    parser = argparse.ArgumentParser(description="Buat snapshot SQLite JejakNusantara.")
    parser.add_argument("destination", type=Path, help="Lokasi file snapshot baru.")
    args = parser.parse_args()
    try:
        create_snapshot(default_database_path(), args.destination)
    except (OSError, sqlite3.Error) as error:
        parser.exit(1, f"Backup gagal. {error}\n")
    print(f"Snapshot SQLite terverifikasi di {args.destination}")


if __name__ == "__main__":
    main()
