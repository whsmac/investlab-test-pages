"""Isolated public agency smoke collector, no DB, signals, publication or archive writes."""
import argparse
import json
import math
import re
import urllib.request
import urllib.error
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from scripts.long_risk_quality import policy_gate

FED = "https://www.federalreserve.gov/releases/chargeoff/delallsa.htm"
BLS = "https://api.bls.gov/publicAPI/v1/timeseries/data/CUSR0000SA0"
SOURCES = {"FED_DELINQUENCY_SA": FED, "BLS_CUSR0000SA0": BLS}
SERIES = {"FED_DEL_TOTAL_SA": 11, "FED_DEL_CRE_SA": 3, "FED_DEL_RES_SA": 2,
          "FED_DEL_CARD_SA": 6, "FED_DEL_CI_SA": 9}

class Tables(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables = []
        self.table = None
        self.row = None
        self.cell = None
        self.text = []
    def handle_starttag(self, tag, attrs):
        if tag == "table":
            if self.table is not None:
                raise ValueError("nested table")
            self.table = []
        elif tag == "tr" and self.table is not None:
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []
    def handle_data(self, data):
        self.text.append(data)
        if self.cell is not None:
            self.cell.append(data)
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.table.append(self.row)
            self.row = None
        elif tag == "table" and self.table is not None:
            self.tables.append(self.table)
            self.table = None

def parse_fed(raw, cutoff):
    p = Tables()
    p.feed(raw)
    page = " ".join(" ".join(p.text).split()).lower()
    if "delinquency rates" not in page or not re.search(r"all banks,\s*sa\b", page):
        raise ValueError("unexpected Fed table definition")
    candidates = []
    for t in p.tables:
        rows = [r for r in t if r and re.fullmatch(r"\d{4}:[1-4]", r[0])]
        if rows:
            candidates.append((t, rows))
    if len(candidates) != 1:
        raise ValueError("ambiguous Fed table")
    t, rows = candidates[0]
    header = " ".join(" ".join(r) for r in t[:t.index(rows[0])]).lower()
    required = ["real estate loans", "consumer loans", "leases", "c&i loans",
                "agricultural loans", "total loans and leases", "booked in domestic offices",
                "credit cards", "other", "residential", "commercial", "farmland"]
    positions = [header.find(x) for x in required]
    if any(x < 0 for x in positions) or positions != sorted(positions):
        raise ValueError("Fed table header changed")
    out = {k: [] for k in SERIES}
    seen = set()
    for r in rows:
        if len(r) != 12:
            raise ValueError("Fed row width changed")
        y,q = map(int,r[0].split(":"))
        d = date(y,3*q-2,1)
        # A quarter is an observation period, not the release date.
        if d > cutoff or d in seen:
            raise ValueError("future or duplicate Fed period")
        seen.add(d)
        for k,i in SERIES.items():
            v = r[i]
            if v in ("", "NA", "N/A", "n.a.", "--", "—"):
                continue
            x = float(v)
            if not math.isfinite(x) or not 0 <= x <= 100:
                raise ValueError("invalid delinquency value")
            out[k].append((d.isoformat(),x))
    if any(not v for v in out.values()):
        raise ValueError("empty Fed series")
    return {k: sorted(v) for k,v in out.items()}

def parse_bls(raw, cutoff):
    obj = json.loads(raw)
    if obj.get("status") != "REQUEST_SUCCEEDED" or obj.get("message"):
        raise ValueError("BLS response error or warning")
    result = obj["Results"]
    if isinstance(result,list):
        if len(result)!=1:
            raise ValueError("ambiguous BLS result")
        result=result[0]
    series = result["series"]
    if len(series)!=1 or series[0]["seriesID"]!="CUSR0000SA0":
        raise ValueError("BLS series mismatch")
    out = {}
    for r in series[0]["data"]:
        period=r["period"]
        if period=="M13":
            continue
        if not re.fullmatch(r"M(0[1-9]|1[0-2])",period):
            raise ValueError("unexpected BLS period")
        d=date(int(r["year"]),int(period[1:]),1)
        if d>cutoff or d in out:
            raise ValueError("future or duplicate BLS period")
        if r["value"] in ("-", "", "NA"):
            continue
        v=float(r["value"])
        if not math.isfinite(v) or v<=0:
            raise ValueError("invalid CPI")
        out[d]=v
    if not out:
        raise ValueError("empty CPI")
    return {"BLS_CPI_SA": [(d.isoformat(),v) for d,v in sorted(out.items())]}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, "redirect not approved", headers, fp)

def download(url):
    if url not in SOURCES.values():
        raise ValueError("endpoint not approved")
    req=urllib.request.Request(url,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=20) as r:
        raw=r.read(2_000_001)
        if len(raw)>2_000_000:
            raise ValueError("response too large")
        return raw.decode("utf-8-sig")

def collect(policy, fetch=download, now=None):
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        raise ValueError("timezone required")
    results={}
    for k,url in SOURCES.items():
        gate=policy_gate(policy,"auto_collect",[k])
        if not gate["allowed"] or policy["sources"][k].get("url")!=url:
            results[k]={"status":"policy_blocked"}
            continue
        try:
            data=(parse_fed if k=="FED_DELINQUENCY_SA" else parse_bls)(fetch(url),now.date())
            # No observation values retained or logged by smoke workflow.
            results[k]={"status":"ok","series":{s:{"count":len(v),"first":v[0][0],"last":v[-1][0]}
                        for s,v in data.items()}}
        except urllib.error.HTTPError as e:
            results[k]={"status":"http_error","http_status":e.code}
        except (TimeoutError,urllib.error.URLError,OSError):
            results[k]={"status":"transport_failure"}
        except (ValueError,TypeError,KeyError,IndexError,OverflowError,AttributeError):
            results[k]={"status":"invalid_or_unavailable_source"}
    return {"format":"INVESTLAB_DIRECT_SOURCE_SMOKE_V1","retrieved_at":now.isoformat(),
            "sources":results,"publication_time_verified":False,
            "backtest_eligible":False,"actual_alerts_enabled":False,"database_writes":0}

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--policy",type=Path,required=True)
    a=p.parse_args()
    report=collect(json.loads(a.policy.read_text()))
    print(json.dumps(report,sort_keys=True))
    if not all(x["status"]=="ok" for x in report["sources"].values()):
        raise SystemExit("Direct source coverage incomplete")
