#!/usr/bin/env python3
"""Preflight a Forge app before `forge deploy`.

Forge reports manifest problems one at a time, after uploading. This script
checks the failures that are cheap to catch locally:

  * YAML parses and required top-level keys exist
  * every `action.function` names a declared function
  * every function handler points at a file that exports that symbol
  * `rovo:mcp` tools, `rovo:agent` actions and skills reference real modules
  * `rovo:skill` directories contain a SKILL.md with matching frontmatter
  * `app.rovo` limits when the block is present (tag <= 8, description <= 100, keywords <= 50)
  * resource paths exist
  * display-name length limits (agent/MCP name <= 30)

Exit 0 when clean, 1 when an error is found. Warnings do not fail the build.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path
from typing import Dict, List, Tuple

import yaml

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "manifest.yml"

errors: List[str] = []
warnings: List[str] = []


def error(message: str) -> None:
    errors.append(message)


def warn(message: str) -> None:
    warnings.append(message)


def load_frontmatter(text: str) -> Dict[str, object]:
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end == -1:
        return {}
    block = text[3:end]
    try:
        return yaml.safe_load(block) or {}
    except yaml.YAMLError:
        return {}


def main() -> int:
    if not MANIFEST.exists():
        print("manifest.yml not found", file=sys.stderr)
        return 1
    manifest = yaml.safe_load(MANIFEST.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        error("manifest.yml is not a mapping")
        return report()

    for key in ("app", "modules", "permissions"):
        if key not in manifest:
            error(f"missing top-level key '{key}'")

    app = manifest.get("app") or {}
    if not app.get("id"):
        error("app.id is missing; run `forge register` first")
    elif "00000000-0000-0000-0000-000000000000" in str(app["id"]):
        warn("app.id is still the placeholder; `forge register` will replace it")
    runtime = app.get("runtime") or {}
    if runtime.get("name") not in {"nodejs22.x", "nodejs24.x", "nodejs26.x"}:
        error(f"unsupported runtime '{runtime.get('name')}'")

    modules = manifest.get("modules") or {}
    functions = {item["key"]: item for item in modules.get("function", []) or []}
    actions = {item["key"]: item for item in modules.get("action", []) or []}
    agents = {item["key"]: item for item in modules.get("rovo:agent", []) or []}
    mcps = modules.get("rovo:mcp", []) or []
    skills = modules.get("rovo:skill", []) or []

    # actions -> functions
    for key, action in actions.items():
        target = action.get("function")
        if target not in functions:
            error(f"action '{key}' references unknown function '{target}'")
        if not action.get("description"):
            warn(f"action '{key}' has no description; agents use it to choose tools")
        if action.get("actionVerb") not in {"GET", "TRIGGER", "UPDATE"}:
            error(f"action '{key}' has unsupported actionVerb '{action.get('actionVerb')}'")

    # functions -> source exports
    for key, function in functions.items():
        handler = function.get("handler", "")
        if "." not in handler:
            error(f"function '{key}' handler must look like file.export")
            continue
        module_path, symbol = handler.rsplit(".", 1)
        candidates = [
            ROOT / f"{module_path}.js",
            ROOT / "src" / f"{module_path}.js",
            ROOT / "src" / module_path / "index.js",
        ]
        source = next((p for p in candidates if p.exists()), None)
        if source is None:
            error(f"function '{key}' handler file '{module_path}.js' does not exist")
            continue
        text = source.read_text(encoding="utf-8")
        pattern = re.compile(rf"export\s+(?:async\s+)?(?:function\s+{symbol}\b|const\s+{symbol}\b)")
        if not pattern.search(text):
            error(f"function '{key}' expects export '{symbol}' in {source.relative_to(ROOT)}")

    # MCP tools
    if len(mcps) > 1:
        error("an app can define at most one rovo:mcp module")
    for mcp in mcps:
        name = mcp.get("name", "")
        if len(name) > 30:
            error(f"MCP name '{name}' exceeds 30 characters")
        tools = mcp.get("tools") or []
        if not tools:
            error(f"rovo:mcp '{mcp.get('key')}' exposes no tools")
        if len(tools) > 50:
            error("rovo:mcp exposes more than 50 tools")
        for tool in tools:
            if tool not in actions:
                error(f"rovo:mcp tool '{tool}' is not a declared action")

    # agents
    for key, agent in agents.items():
        name = agent.get("name", "")
        if len(name) > 30:
            error(f"agent name '{name}' exceeds 30 characters")
        if not agent.get("prompt"):
            error(f"agent '{key}' has no prompt")
        for action in agent.get("actions") or []:
            if action not in actions:
                error(f"agent '{key}' references unknown action '{action}'")
        for skill in agent.get("skills") or []:
            if skill not in {item.get("key") for item in skills}:
                error(f"agent '{key}' references unknown skill '{skill}'")

    # skills
    for skill in skills:
        source = ((skill.get("source") or {}).get("dir") or "").strip()
        if not source:
            error(f"rovo:skill '{skill.get('key')}' has no source.dir")
            continue
        directory = ROOT / source
        skill_md = directory / "SKILL.md"
        if not skill_md.exists():
            error(f"rovo:skill '{skill.get('key')}' is missing {source}/SKILL.md")
            continue
        text = skill_md.read_text(encoding="utf-8")
        front = load_frontmatter(text)
        name = str(front.get("name", ""))
        if name != directory.name:
            error(f"{source}/SKILL.md name '{name}' must match directory '{directory.name}'")
        description = str(front.get("description", ""))
        if not 50 <= len(description) <= 1024:
            error(f"{source}/SKILL.md description must be 50-1024 characters")
        allowed = front.get("allowed-tools")
        deps = ((skill.get("dependencies") or {}).get("tools")) or []
        if allowed:
            missing = [tool for tool in deps if tool not in str(allowed)]
            if missing:
                error(f"{source}/SKILL.md allowed-tools is missing {missing}")
        if len(text.splitlines()) > 500:
            warn(f"{source}/SKILL.md exceeds 500 lines")

    # app.rovo metadata (optional: the current manifest schema rejects the block, so its
    # absence is fine — limits are still checked when it is present)
    if (skills or mcps) and "rovo" not in app:
        warn(
            "app.rovo metadata is absent; the current manifest schema rejects that block, "
            "so Rovo surfaces are declared through rovo:agent / rovo:skill / rovo:mcp only"
        )
    rovo = app.get("rovo") or {}
    if rovo:
        if len(str(rovo.get("tag", ""))) > 8:
            error("app.rovo.tag must not exceed 8 characters")
        if len(str(rovo.get("description", ""))) > 100:
            error("app.rovo.description must not exceed 100 characters")
        keywords = rovo.get("keywords") or []
        if sum(len(str(word)) for word in keywords) > 50:
            error("app.rovo.keywords combined length must not exceed 50 characters")

    # resources
    for resource in manifest.get("resources") or []:
        path = ROOT / str(resource.get("path"))
        if not path.exists():
            error(f"resource '{resource.get('key')}' path '{resource.get('path')}' does not exist")

    # panel module
    for panel in modules.get("jira:issuePanel", []) or []:
        if panel.get("resource") not in {item.get("key") for item in manifest.get("resources") or []}:
            error(f"issue panel '{panel.get('key')}' references an unknown resource")
        if panel.get("resolver", {}).get("function") not in functions:
            error(f"issue panel '{panel.get('key')}' references an unknown resolver function")

    scopes = ((manifest.get("permissions") or {}).get("scopes")) or []
    if not scopes:
        error("permissions.scopes is empty")
    if actions.get("draft-go-no-go") and "write:jira-work" not in scopes:
        warn("draft-go-no-go posts comments but 'write:jira-work' is not declared")

    return report()


def report() -> int:
    for message in warnings:
        print(f"WARN  {message}")
    for message in errors:
        print(f"ERROR {message}")
    if errors:
        print(f"\n{len(errors)} error(s), {len(warnings)} warning(s)")
        return 1
    print(f"Manifest OK ({len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
