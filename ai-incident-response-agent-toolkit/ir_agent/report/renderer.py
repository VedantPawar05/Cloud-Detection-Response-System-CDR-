"""Render report.html + report.json from an InvestigationResult.

Cloud Detection & Response System · Generative AI-Based Cloud Detection and Response
Final Year Project
"""

from __future__ import annotations

import html as html_lib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import TYPE_CHECKING, Any

from jinja2 import Environment, FileSystemLoader, select_autoescape

if TYPE_CHECKING:  # avoid import cycle
    from ir_agent.orchestrator import InvestigationResult

TEMPLATE_DIR = Path(__file__).resolve().parent / "templates"


def _format_markdown(text: str) -> str:
    """Format markdown text to clean HTML for report rendering."""
    if not text:
        return ""
    try:
        from markdown_it import MarkdownIt
        md = MarkdownIt("commonmark", {"breaks": True, "html": False})
        return md.render(text)
    except Exception:
        # Fallback to simple paragraph and heading formatter
        escaped = html_lib.escape(text)
        # Convert ### headings
        escaped = re.sub(r"^###\s+(.*?)$", r"<h3>\1</h3>", escaped, flags=re.MULTILINE)
        escaped = re.sub(r"^####\s+(.*?)$", r"<h4>\1</h4>", escaped, flags=re.MULTILINE)
        escaped = re.sub(r"^#####\s+(.*?)$", r"<h5>\1</h5>", escaped, flags=re.MULTILINE)
        # Convert **bold**
        escaped = re.sub(r"\*\*(.*?)\*\*", r"<strong>\1</strong>", escaped)
        # Convert *bullet*
        escaped = re.sub(r"^-\s+(.*?)$", r"<li>\1</li>", escaped, flags=re.MULTILINE)
        return escaped.replace("\n\n", "<br><br>")


def render_report(
    result: "InvestigationResult",
    html_path: Path,
    json_path: Path,
    demo: dict[str, Any] | None = None,
) -> None:
    payload = _to_payload(result)
    if demo:
        payload["demo"] = demo

    json_path.write_text(json.dumps(payload, indent=2, default=str), encoding="utf-8")

    env = Environment(
        loader=FileSystemLoader(str(TEMPLATE_DIR)),
        autoescape=select_autoescape(["html"]),
    )
    env.filters["markdown"] = _format_markdown

    template = env.get_template("report.html.j2")
    html = template.render(
        report=payload,
        graph_json=json.dumps(payload["graph"]),
    )
    html_path.write_text(html, encoding="utf-8")


def _to_payload(result: "InvestigationResult") -> dict:
    inv = result.investigation
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "cloud": result.cloud,
        "iterations": result.iterations,
        "stopped_reason": result.stopped_reason,
        "signal": result.signal,
        "narrative": result.final_message,
        "graph": inv.to_dict() if inv else {"nodes": [], "edges": []},
        "mitre_coverage": inv.mitre_coverage() if inv else [],
        "tool_calls": [
            {"tool_id": c["tool_id"], "params": c["params"]}
            for c in result.tool_calls
        ],
        "staged_actions": [
            {
                "tool_id": a.tool_id,
                "parameters": a.parameters,
                "result": a.result,
                "proposed_at": a.proposed_at,
            }
            for a in result.staged_actions
        ],
    }

