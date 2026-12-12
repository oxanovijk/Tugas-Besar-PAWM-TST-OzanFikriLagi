from pathlib import Path

from .database import connect, initialize


DestinationEntry = tuple[str, str, str, str, float, float, str]
StoryEntry = tuple[str, str, str, str, str, tuple[str, ...]]


def publish_catalog(
    path: Path,
    category: str,
    destinations: tuple[DestinationEntry, ...],
    stories: tuple[StoryEntry, ...],
) -> None:
    initialize(path)
    with connect(path) as database:
        database.executemany("""
            INSERT INTO destinations (
                id, name, region, description, latitude, longitude, visit_information, category, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')
            ON CONFLICT (id) DO NOTHING
        """, ((*entry, category) for entry in destinations))
        for destination_id, *fields in destinations:
            row = database.execute("""
                SELECT name, region, description, latitude, longitude, visit_information, category, status
                FROM destinations WHERE id = ?
            """, (destination_id,)).fetchone()
            if row is None or tuple(row) != (*fields, category, "published"):
                raise ValueError(f"ID destinasi sudah dipakai oleh entri berbeda: {destination_id}")

        database.executemany("""
            INSERT INTO cultural_stories (id, title, category, narrative, source, status)
            VALUES (?, ?, ?, ?, ?, 'published')
            ON CONFLICT (id) DO NOTHING
        """, (story[:-1] for story in stories))
        for story_id, title, story_category, narrative, source, destination_ids in stories:
            row = database.execute("""
                SELECT title, category, narrative, source, status FROM cultural_stories WHERE id = ?
            """, (story_id,)).fetchone()
            if row is None or tuple(row) != (title, story_category, narrative, source, "published"):
                raise ValueError(f"ID cerita sudah dipakai oleh entri berbeda: {story_id}")
            database.executemany("""
                INSERT INTO destination_stories (destination_id, story_id) VALUES (?, ?)
                ON CONFLICT (destination_id, story_id) DO NOTHING
            """, ((destination_id, story_id) for destination_id in destination_ids))
