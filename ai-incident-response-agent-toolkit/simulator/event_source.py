"""Event Source Abstraction.

Decouples the Detection and Correlation engines from event generation mechanisms.
Provides:
  - EventSource (base protocol / abstract class)
  - LocalScenarioEventSource (legacy local simulator for offline testing)
  - ExternalSimulatedCloudEventSource (primary integration with Project 1)
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Iterator, List, Optional

from simulator.event_model import SyntheticEvent
from simulator.environment import SimulatedEnvironment
from simulator.scenarios.credential_compromise import CredentialCompromiseScenario


class EventSource(ABC):
    """Abstract base class for cloud event sources."""

    @abstractmethod
    def get_events(self) -> List[SyntheticEvent]:
        """Return a list of events to be ingested by detection & correlation."""
        pass

    @abstractmethod
    def stream_events(self) -> Iterator[SyntheticEvent]:
        """Yield events sequentially."""
        pass


class LocalScenarioEventSource(EventSource):
    """Event source using the internal synthetic attack simulator (Phase 2 legacy)."""

    def __init__(
        self,
        scenario_name: str = "credential_compromise",
        env: Optional[SimulatedEnvironment] = None,
        delay_seconds: float = 0.0,
    ) -> None:
        self.env = env or SimulatedEnvironment()
        self.delay_seconds = delay_seconds
        self.scenario_name = scenario_name
        self.scenario = CredentialCompromiseScenario(env=self.env, delay_seconds=delay_seconds)

    def get_events(self) -> List[SyntheticEvent]:
        return self.scenario.all_events()

    def stream_events(self) -> Iterator[SyntheticEvent]:
        yield from self.scenario.generate_events()


class ExternalSimulatedCloudEventSource(EventSource):
    """
    Event source that ingests authentic audit logs from Project 1 (Simulated Cloud).
    Triggered after executing controlled REST operations or directly reading the audit log.
    """

    def __init__(
        self,
        cloud_url: Optional[str] = None,
        identity: Optional[str] = "test-attacker",
        client: Optional[Any] = None,
    ) -> None:
        from ir_agent.cloud.client import SimulatedCloudClient
        from ir_agent.cloud.collector import CloudEventCollector

        self.client = client or SimulatedCloudClient(base_url=cloud_url)
        self.collector = CloudEventCollector(client=self.client)
        self.identity = identity

    def get_events(self) -> List[SyntheticEvent]:
        """Retrieve audit events from Project 1 for the target identity."""
        return self.collector.fetch_events(identity=self.identity)

    def stream_events(self) -> Iterator[SyntheticEvent]:
        """Yield audit events from Project 1."""
        for event in self.get_events():
            yield event
