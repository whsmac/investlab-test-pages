#!/usr/bin/env python3
"""Copy only pinned PDF.js runtime assets; never source statements or fixtures."""
from pathlib import Path
import json
import shutil
import sys
VERSION = "6.5.438"
def stage(source: Path, output: Path):
    assert json.loads((source/"package.json").read_text())["version"] == VERSION
    output.mkdir(parents=True, exist_ok=True)
    for name in ("pdf.mjs", "pdf.worker.mjs"):
        shutil.copyfile(source/"legacy"/"build"/name, output/name)
    shutil.copyfile(source/"LICENSE", output/"LICENSE")
    for name, extensions in (("cmaps",{".bcmap"}),("standard_fonts",{".pfb",".ttf",".otf"}),("wasm",{".wasm",".mjs",".js"})):
        dest=output/name
        dest.mkdir(exist_ok=True)
        for path in (source/name).iterdir():
            if path.is_file() and not path.is_symlink() and (path.suffix in extensions or path.name.startswith("LICENSE")):
                shutil.copyfile(path,dest/path.name)
    assert (output/"pdf.mjs").stat().st_size > 100000
    assert (output/"pdf.worker.mjs").stat().st_size > 100000
if __name__=="__main__":
    stage(Path(sys.argv[1]),Path(sys.argv[2]))
