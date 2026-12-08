"""Dated releases, limited smoke only. Never backdate knowledge to observation periods."""
import argparse
import json
import re
import urllib.request
import urllib.error
from datetime import date,datetime,timezone
from pathlib import Path
from scripts.long_risk_direct_sources import Tables,NoRedirect
from scripts.long_risk_credit_sources import choose_table,number,MONTHS
from scripts.long_risk_quality import policy_gate

SOURCES={"FED_H8_20261204":"https://www.federalreserve.gov/releases/h8/20261204/","FED_H6_20261027":"https://www.federalreserve.gov/releases/h6/20261027/","FED_H6_20261124":"https://www.federalreserve.gov/releases/h6/20261124/"}
H8_KEYS={9:("FED_H8_LOANS_SA","loans and leases in bank credit"),10:("FED_H8_CI_SA","commercial and industrial loans"),15:("FED_H8_CRE_SA","commercial real estate loans"),34:("FED_H8_DEPOSITS_SA","deposits"),37:("FED_H8_BORROWINGS_SA","borrowings")}
WEEKS=["2026-11-04","2026-11-11","2026-11-18","2026-11-25"]

class TaggedTables(Tables):
    def __init__(self):
        super().__init__()
        self.contexts=[]
    def handle_starttag(self,tag,attrs):
        if tag=="table":
            self.start=len(self.text)
            self.prefix=" ".join(self.text)[-2500:]
        super().handle_starttag(tag,attrs)
    def handle_endtag(self,tag):
        if tag=="table" and self.table is not None:
            self.contexts.append(" ".join((self.prefix+" "+" ".join(self.text[self.start:])).split()).lower())
        super().handle_endtag(tag)

def parse_h8(raw,cutoff):
    p=TaggedTables(); p.feed(raw)
    page=" ".join(" ".join(p.text).split()).lower()
    if cutoff<date(2026,12,4) or not re.search(r"release date:\s*december 0?4, 2026",page):
        raise ValueError("H8 release mismatch")
    matches=[]
    for t,ctx in zip(p.tables,p.contexts):
        # Last table title must be Table 2, not adjacent NSA table.
        titles=re.findall(r"table\s+(\d+)\.",ctx)
        if not titles or titles[-1]!="2" or "seasonally adjusted, billions of dollars" not in ctx:
            continue
        found={}
        for r in t:
            if len(r)<2 or not r[0].strip().isdigit(): continue
            n=int(r[0])
            if n not in H8_KEYS: continue
            k,label=H8_KEYS[n]
            if k in found or not r[1].lower().startswith(label) or len(r)!=14:
                raise ValueError("H8 row identity or width mismatch")
            found[k]=r
        if found: matches.append((t,found))
    if len(matches)!=1 or len(matches[0][1])!=len(H8_KEYS):
        raise ValueError("H8 table identity mismatch")
    t,found=matches[0]
    headers=" ".join(" ".join(r) for r in t[:next(i for i,r in enumerate(t) if r and r[0].strip().isdigit())]).lower()
    if not all(re.search(r"nov\s+0?"+str(day)+r"\b",headers) for day in (4,11,18,25)):
        raise ValueError("H8 week header mismatch")
    # Check ordered dates, not monthly columns.
    positions=[re.search(r"nov\s+0?"+str(day)+r"\b",headers).start() for day in (4,11,18,25)]
    if positions!=sorted(positions): raise ValueError("H8 week order mismatch")
    out={}
    for k,r in found.items():
        values=[number(v,0,1000000) for v in r[-4:]]
        if any(v is None for v in values): raise ValueError("H8 missing weekly observation")
        out[k]=list(zip(WEEKS,values))
    return out

def parse_m2(raw,release,cutoff):
    d=date.fromisoformat(release)
    label=d.strftime("%B")+" "+str(d.day)+", "+str(d.year)
    if d>cutoff or label not in raw: raise ValueError("M2 release mismatch")
    rows=choose_table(raw,r"[A-Za-z]+\.?\s+\d{4}",
         ("seasonally adjusted","m1","m2","currency in circulation","nonborrowed reserves"),11)
    out={}
    for r in rows:
        m,y=r[0].split()
        obs=date(int(y),MONTHS[m[:3].lower()],1)
        if obs>=d.replace(day=1) or obs.isoformat() in out: raise ValueError("M2 duplicate/future month")
        x=number(r[2],0,1000000)
        if x is None or x<=0: raise ValueError("M2 invalid observation")
        out[obs.isoformat()]=x
    if not out: raise ValueError("M2 empty")
    return out

def compare_vintages(old,new):
    overlap=old.keys()&new.keys()
    if not overlap: raise ValueError("no overlapping periods")
    revised=sorted(d for d in overlap if old[d]!=new[d])
    return {"overlap":len(overlap),"revised":len(revised),"unchanged":len(overlap)-len(revised),
            "new_periods":len(new.keys()-old.keys()),"no_longer_listed":len(old.keys()-new.keys()),
            "revised_periods":revised,"note":"No longer listed is not evidence of deletion; fixed release window rolls."}

def fetch(url):
    if url not in SOURCES.values(): raise ValueError("unapproved endpoint")
    req=urllib.request.Request(url,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        raw=r.read(4000001)
        if len(raw)>4000000: raise ValueError("too large")
        return raw.decode("utf-8-sig")

def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    out={}; m2={}
    for k,url in SOURCES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=url:
            out[k]={"status":"policy_blocked"};continue
        try:
            raw=download(url)
            if k.startswith("FED_H8"):
                data=parse_h8(raw,now.date())
                out[k]={"status":"ok","release":"2026-12-04","series":{s:{"count":len(v),"first":v[0][0],"last":v[-1][0]} for s,v in data.items()}}
            else:
                release="2026-10-27" if k.endswith("1027") else "2026-11-24"
                m2[k]=parse_m2(raw,release,now.date())
                out[k]={"status":"ok","release":release,"count":len(m2[k])}
        except urllib.error.HTTPError as e: out[k]={"status":"http_error","code":e.code}
        except OSError: out[k]={"status":"transport_failure"}
        except (ValueError,KeyError,TypeError,IndexError,AttributeError,OverflowError) as e:
            out[k]={"status":"invalid_source","reason":str(e) if str(e) in ("H8 release mismatch","H8 row identity or width mismatch","H8 table identity mismatch","H8 week header mismatch","H8 week order mismatch","H8 missing weekly observation","M2 release mismatch","missing or ambiguous official table","unexpected row width") else "validation failed"}
    comparison=compare_vintages(m2["FED_H6_20261027"],m2["FED_H6_20261124"]) if len(m2)==2 else None
    return {"format":"INVESTLAB_VINTAGE_SMOKE_V1","sources":out,"m2_comparison":comparison,"actual_alerts_enabled":False,"database_writes":0,"backtest_eligible":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True)
    a=p.parse_args();r=collect(json.loads(a.policy.read_text()))
    print(json.dumps(r,sort_keys=True))
    if not all(v["status"]=="ok" for v in r["sources"].values()): raise SystemExit("coverage incomplete")
