#!/usr/bin/env python3
"""Extract only Figure 2's plotted anonymous dots from the two retained PDFs.
Requires PyMuPDF; no network. Fail closed on a different edition or geometry.
"""
import collections
import hashlib
import json
import pathlib
import statistics
import sys

import fitz

ROOT = pathlib.Path(__file__).resolve().parents[1]
TABLE = json.loads((ROOT / "data/phase2-official-sep-table1-20261225.json").read_text())
TARGETS = ["2026", "2027", "2028", "2029", "longer-run"]

def extract(release):
    path = ROOT / "docs/phase2/research/official-sep-20261225" / ("fomcprojtabl" + release["releaseDate"].replace("-", "") + ".pdf")
    raw = path.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == release["pdfSha256"]
    with fitz.open(stream=raw, filetype="pdf") as doc:
        p = doc[3]
        assert "Figure 2. FOMC participants" in p.get_text()
        assert "rounded to the nearest 1/8 percentage point" in p.get_text()
        words = p.get_text("words")
        # Each axis word occurs once in the target labels below the chart.
        centers = []
        for label in TARGETS:
            terms = label.split("-") if label != "longer-run" else ["Longer", "run"]
            boxes = [w for w in words if w[4] in terms and w[1] > 410 and w[3] < 435]
            assert len(boxes) == len(terms)
            centers.append((min(w[0] for w in boxes) + max(w[2] for w in boxes)) / 2)
        assert all(75 < b-a < 77 for a,b in zip(centers,centers[1:]))
        drawings = p.get_drawings()
        # Identify the 25 quarter-point grid lines using text labels at 0/6%.
        def tick(label):
            boxes = [w for w in words if w[4] == label and w[0] > 510]
            assert len(boxes) == 1
            target = (boxes[0][1] + boxes[0][3]) / 2
            line = {round(a["rect"].y0, 3) for a in drawings
                    if a["type"] == "s" and 400 < a["rect"].width < 405
                    and abs(a["rect"].y0-target) < 2}
            assert len(line) == 1
            return line.pop()
        top, bottom = tick("6.0"), tick("0.0")
        step = (bottom-top)/48
        dots = [a for a in drawings if a["type"] == "fs" and len(a["items"]) == 4
                and 2.65 < a["rect"].width < 2.75 and 2.65 < a["rect"].height < 2.75
                and a["fill"] is not None and all(abs(x-y) < .001 for x,y in zip(a["fill"],(.027,.478,.682)))]
        assert len(dots) == 88
        buckets = [[] for _ in TARGETS]
        seen = set()
        for dot in dots:
            x = (dot["rect"].x0 + dot["rect"].x1)/2
            y = (dot["rect"].y0 + dot["rect"].y1)/2
            column = min(range(5), key=lambda i: abs(x-centers[i]))
            grid = round((bottom-y)/step)
            assert abs(x-centers[column]) < 37 and 0 <= grid <= 48 and abs(y-(bottom-grid*step)) < .03
            assert (round(x,2),round(y,2)) not in seen
            seen.add((round(x,2),round(y,2)))
            # Represent displayed increments as exact integer eighths of a percent.
            buckets[column].append(grid)
    cells = next(r["cells"] for r in release["rows"] if r["metric"]=="federal_funds" and r["vintage"]=="current")
    result = []
    for j,(target,values) in enumerate(zip(TARGETS,buckets)):
        values.sort()
        assert 17 <= len(values) <= 18
        expected = [float(cells[j]), *map(float,cells[5+j].split("–")), *map(float,cells[10+j].split("–"))] if "–" in cells[5+j] else [float(cells[j]),float(cells[5+j]),float(cells[5+j]),float(cells[10+j]),float(cells[10+j])]
        actual = [statistics.median(values)/8,values[3]/8,values[-4]/8,min(values)/8,max(values)/8]
        assert all(abs(a-b) <= .05000001 for a,b in zip(actual,expected)), (target,actual,expected)
        result.append({"target":target,"participantCount":len(values),"dots":sorted(collections.Counter(values).items())})
    return {"releaseDate":release["releaseDate"],"pdfSha256":release["pdfSha256"],"figurePage":4,"targets":result}

packet = {"format":"INVESTLAB_OFFICIAL_SEP_FIGURE2_V1","unit":"eighth-percent","releases":[extract(r) for r in TABLE["releases"]]}
module = "// Generated from retained official SEP Figure 2 PDFs by scripts/extract-official-sep-dots.py.\nexport const OFFICIAL_SEP_DOTS = " + json.dumps(packet,ensure_ascii=False,indent=2) + ";\n"
out = ROOT / "src/analysis/phase2-official-sep-dots-data.mjs"
if "--check" in sys.argv:
    assert out.read_text() == module, "stored vector extraction differs"
else:
    out.write_text(module)
print("176 distinct displayed dots; 10 target distributions; 50 median/central/range endpoint comparisons within Table 1's published precision.")
