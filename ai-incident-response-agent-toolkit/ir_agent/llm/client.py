"""Local Ollama LLM provider abstraction for the IR-agent.

Interfaces with a local Ollama instance (defaulting to http://localhost:11434).
Supports both native function calling and text-based JSON tool-call fallback.

Configuration environment variables:
- LOCAL_LLM_BASE_URL (default: http://localhost:11434)
- LOCAL_LLM_MODEL or IR_AGENT_MODEL (default: gemma3:270m)

DEVEL GROUP · Red Spears Labs · Apache-2.0
"""

from __future__ import annotations

import json
import logging
import os
import re
from dataclasses import dataclass, field
from typing import Any

import httpx

log = logging.getLogger("ir_agent.llm.client")

DEFAULT_BASE_URL = os.environ.get("LOCAL_LLM_BASE_URL", "http://localhost:11434").rstrip("/")
DEFAULT_MODEL = os.environ.get("LOCAL_LLM_MODEL", os.environ.get("IR_AGENT_MODEL", "qwen2.5:1.5b"))


@dataclass
class ToolCallRequest:
    """A structured tool execution request from the LLM."""
    name: str
    arguments: dict[str, Any]
    id: str = field(default_factory=lambda: f"call_{os.urandom(4).hex()}")


@dataclass
class LLMResponse:
    """Standardized response from the local LLM."""
    content: str
    tool_calls: list[ToolCallRequest]
    finish_reason: str = "stop"  # "stop" | "tool_calls"


class LocalLLMClient:
    """Client for local Ollama LLM runtime."""

    def __init__(
        self,
        base_url: str | None = None,
        model: str | None = None,
        timeout: float = 120.0,
    ) -> None:
        self.base_url = (base_url or os.environ.get("LOCAL_LLM_BASE_URL", "http://localhost:11434")).rstrip("/")
        self.model = model or os.environ.get("LOCAL_LLM_MODEL", os.environ.get("IR_AGENT_MODEL", "qwen2.5:1.5b"))
        self.timeout = timeout

    def generate_chat(
        self,
        system_prompt: str,
        messages: list[dict[str, Any]],
        tools: list[dict[str, Any]] | None = None,
    ) -> LLMResponse:
        """Send a chat completion request to the local Ollama instance."""
        url = f"{self.base_url}/api/chat"

        # Format system prompt into Ollama messages structure
        formatted_messages: list[dict[str, Any]] = [
            {"role": "system", "content": system_prompt}
        ]
        
        for msg in messages:
            role = msg.get("role", "user")
            content = msg.get("content", "")
            if isinstance(content, list):
                # Handle structured content blocks if any exist
                text_parts = []
                for item in content:
                    if isinstance(item, dict):
                        if item.get("type") == "text":
                            text_parts.append(item.get("text", ""))
                        elif item.get("type") == "tool_result":
                            text_parts.append(
                                f"TOOL RESULT ({item.get('tool_use_id', '')}):\n{item.get('content', '')}"
                            )
                        else:
                            text_parts.append(json.dumps(item, default=str))
                    else:
                        text_parts.append(str(item))
                content = "\n".join(text_parts)
            formatted_messages.append({"role": role, "content": str(content)})

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": formatted_messages,
            "stream": False,
            "options": {
                "temperature": 0.1,
            }
        }

        if tools:
            payload["tools"] = tools

        try:
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(url, json=payload)
                if response.status_code == 400 and "does not support tools" in response.text and "tools" in payload:
                    log.info("Model %s does not support native tools API, falling back to prompt-based JSON tool calls.", self.model)
                    payload_no_tools = dict(payload)
                    payload_no_tools.pop("tools", None)
                    response = client.post(url, json=payload_no_tools)
        except httpx.ConnectError as exc:
            log.error("Failed to connect to Ollama at %s: %s", self.base_url, exc)
            raise RuntimeError(
                f"Ollama local server is not running or unreachable at {self.base_url}.\n"
                f"Please start Ollama using 'ollama serve' or open the Ollama desktop app."
            ) from exc
        except httpx.TimeoutException as exc:
            log.error("Ollama request timed out after %.1fs", self.timeout)
            raise RuntimeError(
                f"Local LLM request timed out after {self.timeout}s. "
                f"Ensure Ollama has sufficient hardware resources or try a smaller model."
            ) from exc
        except httpx.HTTPError as exc:
            log.error("HTTP error connecting to Ollama: %s", exc)
            raise RuntimeError(f"Error communicating with local LLM at {self.base_url}: {exc}") from exc

        if response.status_code == 404:
            raise RuntimeError(
                f"Configured model '{self.model}' was not found in local Ollama.\n"
                f"Please download it by running: ollama pull {self.model}\n"
                f"Or set LOCAL_LLM_MODEL to an installed model."
            )
        elif response.status_code != 200:
            raise RuntimeError(
                f"Ollama returned HTTP error {response.status_code}: {response.text}"
            )

        data = response.json()
        msg = data.get("message", {})
        raw_text = msg.get("content", "") or ""
        native_tool_calls = msg.get("tool_calls", [])

        tool_calls: list[ToolCallRequest] = []

        # 1. Check native tool calls from Ollama
        if native_tool_calls:
            for tc in native_tool_calls:
                fn = tc.get("function", {})
                name = fn.get("name", "")
                args = fn.get("arguments", {})
                if isinstance(args, str):
                    try:
                        args = json.loads(args)
                    except json.JSONDecodeError:
                        args = {}
                if name:
                    tool_calls.append(ToolCallRequest(name=name, arguments=args))

        # 2. Fallback to parsing text JSON tool calls if no native tool calls returned
        if not tool_calls:
            parsed_calls = parse_json_tool_calls(raw_text)
            tool_calls.extend(parsed_calls)

        finish_reason = "tool_calls" if tool_calls else "stop"
        return LLMResponse(content=raw_text, tool_calls=tool_calls, finish_reason=finish_reason)


def parse_json_tool_calls(text: str) -> list[ToolCallRequest]:
    """Extract structured JSON tool calls from model output text.

    Supports formats like:
    ```json
    { "tool": "tool_name", "arguments": { ... } }
    ```
    or
    ```json
    { "name": "tool_name", "arguments": { ... } }
    ```
    or list of tool objects.
    """
    calls: list[ToolCallRequest] = []
    if not text or not text.strip():
        return calls

    # Search for markdown json blocks or raw JSON object strings
    json_blocks = re.findall(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    candidates = json_blocks if json_blocks else [text]

    for candidate in candidates:
        candidate = candidate.strip()
        # Look for JSON structures within candidate text
        try:
            parsed = json.loads(candidate)
            _extract_tool_calls_from_obj(parsed, calls)
        except json.JSONDecodeError:
            # Attempt regex find for single JSON objects {...}
            matches = re.findall(r"(\{[\s\S]*?\})", candidate)
            for m in matches:
                try:
                    obj = json.loads(m)
                    _extract_tool_calls_from_obj(obj, calls)
                except json.JSONDecodeError:
                    continue

    return calls


def _extract_tool_calls_from_obj(obj: Any, calls: list[ToolCallRequest]) -> None:
    if isinstance(obj, list):
        for item in obj:
            _extract_tool_calls_from_obj(item, calls)
    elif isinstance(obj, dict):
        tool_name = obj.get("tool") or obj.get("name") or obj.get("function") or obj.get("tool_name")
        arguments = obj.get("arguments") or obj.get("parameters") or obj.get("params") or {}
        
        # If parameters were not separated, all remaining keys might be params
        if not arguments and isinstance(tool_name, str):
            arguments = {k: v for k, v in obj.items() if k not in {"tool", "name", "function", "tool_name"}}

        if isinstance(tool_name, str) and tool_name:
            if not isinstance(arguments, dict):
                arguments = {}
            calls.append(ToolCallRequest(name=tool_name, arguments=arguments))


def get_client() -> LocalLLMClient:
    """Return a configured Local LLM client."""
    return LocalLLMClient()


def system_blocks(system_prompt: str) -> str:
    """Return system prompt string for local LLM."""
    return system_prompt
