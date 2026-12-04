#!/usr/bin/env python3
"""Stage only reviewed PDF.js static assets into an already assembled TEST site.
No PDF statements, user data, credentials, network requests, or database writes.
Run with a locally installed and security-reviewed pdfjs-dist package of the pinned version.
"""
import argparse
import json
import shutil
from pathlib import Path

VERSION = "6.5.438"

def stage_pdfjs(package: Path, site: Path):
    package = package.resolve()
    site = site.resolve()
    if not (site / "pilot-ledger.html").is_file():
        raise ValueError("Expected assembled TEST site")
    meta = json.loads((package / "package.json").read_text(encoding="utf-8"))
    if meta.get("name") != "pdfjs-dist" or meta.get("version") != VERSION:
        raise ValueError("Unreviewed PDF.js package/version")
    files = ["pdf.mjs", "pdf.worker.mjs"]
    build = package / "legacy" / "build"
    for name in files:
        if not (build / name).is_file():
            raise ValueError("Missing PDF.js build: " + name)
    dirs = {"cmaps": {".bcmap"}, "standard_fonts": {".pfb", ".ttf", ".otf"}, "wasm": {".wasm", ".js", ".mjs"}}
    for name in dirs:
        if not (package / name).is_dir():
            raise ValueError("Missing PDF.js resource: " + name)
    target = site / "assets" / "pdfjs"
    if target.exists():
        raise ValueError("PDF.js destination already exists; use a clean TEST site")
    target.mkdir(parents=True)
    try:
        for name in files:
            shutil.copyfile(build / name, target / name)
        for name, extensions in dirs.items():
            (target / name).mkdir()
            for item in (package / name).iterdir():
                if item.is_file() and not item.is_symlink() and (item.suffix.lower() in extensions or item.name.startswith("LICENSE")):
                    shutil.copyfile(item, target / name / item.name)
        shutil.copyfile(package / "LICENSE", target / "LICENSE")
        for item in target.rglob("*"):
            if item.is_file() and item.suffix.lower() == ".pdf":
                raise ValueError("Unexpected PDF in public assets")
    except Exception:
        shutil.rmtree(target)
        raise
    return target

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--package", type=Path, required=True)
    p.add_argument("--site", type=Path, required=True)
    args = p.parse_args()
    print(stage_pdfjs(args.package, args.site))
