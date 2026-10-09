"""Simulator CLI entry point.

    python -m simulator --scenario credential_compromise
    python -m simulator --scenario credential_compromise --fast
    python -m simulator --scenario credential_compromise --delay 0.5
"""

from __future__ import annotations

import sys
import time

import click

from simulator.environment import SimulatedEnvironment
from simulator.event_store import EventStore
from simulator.scenarios.credential_compromise import CredentialCompromiseScenario

SCENARIOS = {
    "credential_compromise": CredentialCompromiseScenario,
}


@click.command()
@click.option(
    "--scenario",
    type=click.Choice(list(SCENARIOS.keys())),
    default="credential_compromise",
    show_default=True,
    help="Attack scenario to simulate.",
)
@click.option(
    "--fast",
    is_flag=True,
    default=False,
    help="Run without delays (useful for testing).",
)
@click.option(
    "--delay",
    type=float,
    default=None,
    help="Delay in seconds between events (overrides --fast).",
)
@click.option(
    "--out",
    "store_path",
    default=None,
    help="Path to JSONL event store (default: out/events.jsonl).",
)
def main(scenario: str, fast: bool, delay: float | None, store_path: str | None) -> None:
    """Run a controlled cloud attack simulation and emit synthetic events."""
    delay_seconds = 0.0 if fast else (delay if delay is not None else 2.0)

    env = SimulatedEnvironment()
    store = EventStore(store_path) if store_path else EventStore()
    ScenarioClass = SCENARIOS[scenario]
    sim = ScenarioClass(env=env, delay_seconds=delay_seconds)

    click.echo(f"\n[SIMULATOR] Starting scenario: {scenario}")
    click.echo(f"[SIMULATOR] Scenario ID: {sim.scenario_id}")
    click.echo(f"[SIMULATOR] Delay: {delay_seconds}s between events\n")

    count = 0
    for event in sim.generate_events():
        store.append(event)
        blocked = event.metadata.get("blocked", False)
        tag = "[BLOCKED]" if blocked else "[EVENT]  "
        click.echo(
            f"{tag} {event.event_type:<22} "
            f"actor={event.actor} "
            f"service={event.cloud_service} "
            f"severity={event.severity}"
        )
        count += 1
        if delay_seconds > 0:
            time.sleep(delay_seconds)

    click.echo(f"\n[SIMULATOR] Complete — {count} events written to {store.path}")
    click.echo(f"[SIMULATOR] Scenario ID: {sim.scenario_id}")


if __name__ == "__main__":
    main()
