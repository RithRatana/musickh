#!/usr/bin/env python3
"""Guard import boundaries for the incremental Next.js surface migration.

This guard intentionally checks only the new surfaces/ tree. Legacy modules are
not moved or reclassified by this check; they remain covered by existing tests.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SURFACES = ROOT / "apps" / "web" / "src" / "surfaces"
OWNERS = ("public", "studio", "admin", "shared")
IMPORT_RE = re.compile(
    r"""(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["']([^"']+)["']""",
    re.MULTILINE,
)


def owner_of(path: Path) -> str:
    return path.relative_to(SURFACES).parts[0]


def imported_surface(specifier: str, source: Path) -> str | None:
    normalized = specifier.replace("\\", "/")
    alias = re.match(r"^@/surfaces/(public|studio|admin|shared)(?:/|$)", normalized)
    if alias:
        return alias.group(1)
    if normalized.startswith("."):
        target = (source.parent / normalized).resolve()
        try:
            return target.relative_to(SURFACES.resolve()).parts[0]
        except (ValueError, IndexError):
            return None
    return None


def check() -> list[str]:
    errors: list[str] = []
    for owner in OWNERS:
        folder = SURFACES / owner
        if not folder.is_dir():
            errors.append(f"Missing required surface boundary: {folder.relative_to(ROOT)}")

    if errors:
        return errors

    for source in SURFACES.rglob("*"):
        if not source.is_file() or source.suffix not in {".ts", ".tsx", ".js", ".jsx", ".mjs"}:
            continue
        if any(part in {"node_modules", ".next", "__pycache__"} for part in source.parts):
            continue

        owner = owner_of(source)
        text = source.read_text(encoding="utf-8")
        for specifier in IMPORT_RE.findall(text):
            target = imported_surface(specifier, source)
            if not target:
                continue
            forbidden = (owner == "shared" and target != "shared") or (owner != "shared" and target not in {owner, "shared"})
            if forbidden:
                errors.append(
                    f"[{source.relative_to(ROOT)}] {owner} surface cannot import "
                    f"{target} surface via {specifier!r}"
                )

    return errors


def main() -> int:
    errors = check()
    if errors:
        print("FRONTEND SURFACE ISOLATION FAILED:")
        for error in errors:
            print(f"  - {error}")
        return 1

    file_count = sum(
        1 for p in SURFACES.rglob("*")
        if p.is_file() and p.suffix in {".ts", ".tsx", ".js", ".jsx", ".mjs"}
    )
    print(f"FRONTEND SURFACE ISOLATION PASSED: {len(OWNERS)} boundaries present; {file_count} source files checked.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
