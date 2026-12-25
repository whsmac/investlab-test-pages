#!/usr/bin/env python3
"""Selected Table 2 and lower panels, SEP figures 4.A–C, from already retained PDFs.
Uses the same PyMuPDF vector extraction approach as extract-official-sep-dots.py.
No network. Fail closed on unexpected PDF hash, labels, axis grid, colours or totals.
"""
import hashlib
import json
import pathlib
import re
import statistics
import sys
import fitz

ROOT = pathlib.Path(__file__).resolve().parents[1]
TABLE = json.loads((ROOT / "data/phase2-official-sep-table1-20261225.json").read_text())
METRICS = ("real_gdp", "unemployment", "pce")
FILL = (.722, .851, .973)
OUTLINE = (.027, .478, .682)

def match(color, target):
    return color is not None and all(abs(a-b) < .002 for a,b in zip(color,target))

def extract_panel(p, right):
    words = p.get_text("words")
    d = p.get_drawings()
    # Tick labels identify the integer-person scale independently on each axis.
    x0, x1 = (480,500) if right else (265,285)
    ticks = {int(w[4]): (w[1]+w[3])/2 for w in words
             if x0 < w[0] < x1 and 325 < w[1] < 415 and w[4] in [str(i) for i in range(2,21,2)]}
    assert sorted(ticks) == list(range(2,21,2))
    step = statistics.median((ticks[i]-ticks[i+2])/2 for i in range(2,20,2))
    assert 3.90 < step < 4.00
    assert all(abs((ticks[2]-ticks[i])/step-(i-2)) < .02 for i in ticks)
    # The label centers map to the three categories, including explicit zero bars.
    lo,hi = (320,470) if right else (110,255)
    labels = ("Weighted","Broadly","Weighted") if right else ("Lower","Broadly","Higher")
    relevant = sorted((w for w in words if lo<w[0]<hi and 418<w[1]<425 and w[4] in labels),key=lambda w:w[0])
    assert tuple(w[4] for w in relevant) == labels
    centers = [(w[0]+w[2])/2 for w in relevant]
    bars = [a for a in d if a["type"]=="fs" and match(a.get("fill"), FILL)
            and 32 < a["rect"].width < 35 and 410 < a["rect"].y1 < 420
            and lo < a["rect"].x0 < hi]
    baselines = {round(a["rect"].y1,2) for a in bars}
    assert len(baselines)==1
    baseline = baselines.pop()
    def count(y):
        n=round((baseline-y)/step)
        assert 0<=n<=20 and abs((baseline-y)-n*step)<.06
        return n
    current = []
    for x in centers:
        selected = [a for a in bars if abs((a["rect"].x0+a["rect"].x1)/2-x)<5]
        assert len(selected)==1
        current.append(count(selected[0]["rect"].y0))
    outlines = [a for a in d if a["type"]=="s" and match(a.get("color"),OUTLINE)
                and 140<a["rect"].width<150 and lo-1<a["rect"].x0<lo+10
                and abs(a["rect"].y1-baseline)<.05]
    assert len(outlines)==1
    prior = []
    for x in centers:
        y = [a.y for k,a,b in outlines[0]["items"] if k=="l" and abs(a.y-b.y)<.01
             and min(a.x,b.x)<x<max(a.x,b.x)]
        assert len(y)==1
        prior.append(count(y[0]))
    assert sum(current)==sum(prior)==18
    return current,prior

def extract(release):
    date=release["releaseDate"]
    path=ROOT/"docs/phase2/research/official-sep-20261225"/("fomcprojtabl"+date.replace("-","")+".pdf")
    raw=path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==release["pdfSha256"]
    result={"date":date,"pdfSha256":release["pdfSha256"],"metrics":[]}
    with fitz.open(stream=raw,filetype="pdf") as d:
        lines=d[15].get_text().splitlines()
        assert "Table 2. Average Historical Projection Error Ranges" in lines
        start=lines.index("Variable")
        assert lines[start+1:start+5]==["2026","2027","2028","2029"]
        pos=start+5; widths=[]
        for label in ("Change in real GDP","Unemployment rate","Total consumer prices","Short-term interest rates"):
            assert lines[pos].startswith(label)
            cells=lines[pos+1:pos+5]
            assert all(re.fullmatch(r"± [0-9]+\.[0-9]",c) for c in cells)
            widths.append([int(c[2:].replace(".","")) for c in cells])
            pos+=5
        note=" ".join(lines[pos:])
        season="fall" if date=="2026-09-16" else "winter"
        assert f"2006 through 2025 that were released in the {season}" in note and "about a 70 percent probability" in note
        result["historicalErrorWidths"]=widths
        result["season"]=season
        for i,metric in enumerate(METRICS):
            p=d[9+i]; text=p.get_text()
            assert f"Figure 4.{chr(65+i)}." in text and "Number of Participants" in text
            current_month="September" if date=="2026-09-16" else "December"
            prior_month="June" if current_month=="September" else "September"
            assert current_month+" projections" in text and prior_month+" projections" in text
            uncertainty,prior_uncertainty=extract_panel(p,False)
            risks,prior_risks=extract_panel(p,True)
            result["metrics"].append({"id":metric,"page":10+i,"uncertainty":uncertainty,"risks":risks,
             "priorUncertainty":prior_uncertainty,"priorRisks":prior_risks})
    return result

out=[extract(r) for r in TABLE["releases"]]
for a,b in zip(out[0]["metrics"],out[1]["metrics"]):
    assert a["id"]==b["id"] and a["uncertainty"]==b["priorUncertainty"] and a["risks"]==b["priorRisks"]
payload="// Generated by scripts/extract-official-sep-risk-bars.py; source PDF SHA verified.\nexport const SEP_RISK_BARS="+json.dumps(out,ensure_ascii=False,separators=(",",":"))+";\n"
target=ROOT/"src/analysis/phase2-sep-risk-assessment-data.mjs"
if "--check" in sys.argv:
    assert target.read_text()==payload
else:
    target.write_text(payload)
print("SEP uncertainty: 32 Table 2 cells; 2 editions x 3 metrics x 2 current and 2 prior distributions, totals and overlap checked")
