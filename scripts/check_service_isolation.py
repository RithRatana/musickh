#!/usr/bin/env python3
"""Automated Strict Service Isolation Guard for MusicKH AI Microservices.

Enforces:
1. Every Java and Python microservice has its own isolated folder, dependencies, Dockerfile, and tests.
2. Zero shared internal code between services (no services/python/common, no cross-service imports, no parent-path hacks).
3. Every Java domain service owns its own Flyway migrations and standalone pom.xml (no ../pom.xml parent coupling).
4. Every Dockerfile builds independently from its own service directory.
"""

from __future__ import annotations

import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JAVA_DIR = ROOT / "services" / "java"
PYTHON_DIR = ROOT / "services" / "python"


def check_python_services() -> list[str]:
    errors: list[str] = []
    if (PYTHON_DIR / "common").exists():
        errors.append("Forbidden shared folder exists: services/python/common/")

    services = sorted(d for d in PYTHON_DIR.iterdir() if d.is_dir() and not d.name.startswith("."))
    sibling_names = {d.name.replace("-", "_") for d in services}

    for svc in services:
        for req_path in ("requirements.txt", "Dockerfile", "app", "tests"):
            if not (svc / req_path).exists():
                errors.append(f"[python/{svc.name}] Missing required isolated asset: {req_path}")

        df = svc / "Dockerfile"
        if df.exists():
            df_txt = df.read_text(encoding="utf-8")
            if "../" in df_txt or "common/" in df_txt:
                errors.append(f"[python/{svc.name}] Dockerfile must be self-contained (found ../ or common/ reference)")

        for py_file in svc.rglob("*.py"):
            if any(part.startswith(".") or part in ("venv", "__pycache__", "site-packages") for part in py_file.parts):
                continue
            txt = py_file.read_text(encoding="utf-8")
            rel = py_file.relative_to(ROOT)
            if re.search(r"^\s*(from|import)\s+common(\.|\b)", txt, re.M):
                errors.append(f"[{rel}] Forbidden shared import from 'common'")
            if re.search(r"parents\[\s*[3-9]\s*\]", txt):
                errors.append(f"[{rel}] Forbidden sys.path parent-escape outside service boundary")
            for sib in sibling_names:
                if sib == svc.name.replace("-", "_"):
                    continue
                if re.search(rf"^\s*(from|import)\s+{re.escape(sib)}(\.|\b)", txt, re.M):
                    errors.append(f"[{rel}] Forbidden cross-service import from sibling '{sib}'")

    return errors


def check_java_services() -> list[str]:
    errors: list[str] = []
    services = sorted(d for d in JAVA_DIR.iterdir() if d.is_dir() and not d.name.startswith("."))
    sibling_artifacts = {d.name for d in services}

    for svc in services:
        for req_path in ("pom.xml", "Dockerfile", "src/main", "src/test"):
            if not (svc / req_path).exists():
                errors.append(f"[java/{svc.name}] Missing required isolated asset: {req_path}")

        if svc.name != "api-gateway" and not (svc / "src/main/resources/db/migration").exists():
            errors.append(f"[java/{svc.name}] Missing Flyway migration directory: src/main/resources/db/migration")

        pom = svc / "pom.xml"
        if pom.exists():
            pom_txt = pom.read_text(encoding="utf-8")
            try:
                ET.fromstring(pom_txt)
            except ET.ParseError as exc:
                errors.append(f"[java/{svc.name}] Invalid pom.xml: {exc}")
            if "../pom.xml" in pom_txt or "<artifactId>musickh-java-services</artifactId>" in pom_txt:
                errors.append(f"[java/{svc.name}] pom.xml must be standalone (do not inherit from ../pom.xml)")
            for sib in sibling_artifacts:
                if sib != svc.name and f"<artifactId>{sib}</artifactId>" in pom_txt:
                    errors.append(f"[java/{svc.name}] Forbidden Maven dependency on sibling service '{sib}'")

        df = svc / "Dockerfile"
        if df.exists():
            df_txt = df.read_text(encoding="utf-8")
            if "../" in df_txt or f"COPY {svc.name}/" in df_txt or "-pl " in df_txt:
                errors.append(f"[java/{svc.name}] Dockerfile must build standalone from its own folder")

    return errors


def main() -> int:
    errors = check_python_services() + check_java_services()
    if errors:
        print("STRICT SERVICE ISOLATION CHECK FAILED:")
        for err in errors:
            print(f"  - {err}")
        return 1

    py_count = len([d for d in PYTHON_DIR.iterdir() if d.is_dir() and not d.name.startswith(".")])
    java_count = len([d for d in JAVA_DIR.iterdir() if d.is_dir() and not d.name.startswith(".")])
    print(f"STRICT SERVICE ISOLATION PASSED: {java_count} Java services + {py_count} Python services verified 100% isolated.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
