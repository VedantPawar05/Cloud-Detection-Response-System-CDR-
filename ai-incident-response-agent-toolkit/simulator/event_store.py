"""JSONL-backed local event store.

Append events as newline-delimited JSON to ``out/events.jsonl``.
No external dependencies — pure stdlib + our event model.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable, Iterator

from simulator.event_model import SyntheticEvent

DEFAULT_PATH = Path("out") / "events.jsonl"


class EventStore:
    """Append-only JSONL event store."""

    def __init__(self, path: Path | None = None) -> None:
        self.path = Path(path) if path else DEFAULT_PATH
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def append(self, event: SyntheticEvent) -> None:
        """Append a single event to the store."""
        with self.path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(event.to_dict(), default=str) + "\n")

    def append_many(self, events: Iterable[SyntheticEvent]) -> None:
        """Append multiple events in one open."""
        with self.path.open("a", encoding="utf-8") as fh:
            for event in events:
                fh.write(json.dumps(event.to_dict(), default=str) + "\n")

    def read_all(self) -> list[SyntheticEvent]:
        """Return all events from the store."""
        if not self.path.exists():
            return []
        events: list[SyntheticEvent] = []
        with self.path.open("r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if line:
                    try:
                        events.append(SyntheticEvent.from_dict(json.loads(line)))
                    except Exception:
                        pass
        return events

    def read_by_scenario(self, scenario_id: str) -> list[SyntheticEvent]:
        """Return only events that belong to a specific scenario run."""
        return [e for e in self.read_all() if e.scenario_id == scenario_id]

    def clear(self) -> None:
        """Truncate the event store (useful between test runs)."""
        self.path.write_text("", encoding="utf-8")

    def __iter__(self) -> Iterator[SyntheticEvent]:
        return iter(self.read_all())

    def __len__(self) -> int:
        return len(self.read_all())
