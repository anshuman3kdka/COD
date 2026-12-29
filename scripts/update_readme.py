#!/usr/bin/env python3
"""Update the AUTO-UPDATE section of README.md with the latest repository stats and commits."""

from __future__ import annotations

import datetime as dt
import pathlib
import subprocess

START_MARKER = "<!-- AUTO-UPDATE:START -->"
END_MARKER = "<!-- AUTO-UPDATE:END -->"
README_PATH = pathlib.Path("README.md")


def run_git(*args: str) -> str:
    return subprocess.check_output(["git", *args], text=True).strip()


def build_section() -> str:
    now_utc = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    total_commits = run_git("rev-list", "--count", "HEAD")
    raw_log = run_git(
        "log",
        "-n",
        "10",
        "--pretty=format:%h|%s|%an|%ad",
        "--date=short",
    )

    lines = [
        START_MARKER,
        "## Repository Status",
        "",
        f"- **Last Updated:** {now_utc}",
        f"- **Total Commits:** {total_commits}",
        "",
        "### Recent Updates",
        "",
        "| Commit | Message | Author | Date |",
        "| :--- | :--- | :--- | :--- |",
    ]

    for entry in raw_log.splitlines():
        parts = entry.split("|", 3)
        if len(parts) != 4:
            continue
        sha, msg, author, date = parts
        msg = msg.replace("|", "\\|")
        lines.append(f"| `{sha}` | {msg} | {author} | {date} |")

    lines.append(END_MARKER)
    return "\n".join(lines)


def main() -> None:
    content = README_PATH.read_text(encoding="utf-8")
    if START_MARKER not in content or END_MARKER not in content:
        raise SystemExit(
            f"Missing {START_MARKER} or {END_MARKER} markers in {README_PATH}."
        )

    before, rest = content.split(START_MARKER, 1)
    _, after = rest.split(END_MARKER, 1)
    updated = f"{before}{build_section()}{after}"

    if updated != content:
        README_PATH.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    main()
