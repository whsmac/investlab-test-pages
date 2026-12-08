"""Historical archived page validation. A date on a page does not prove point-in-time vintage."""
import argparse,json,re,urllib.request,urllib.error
from datetime import date,datetime,timedelta
from html.parser import HTMLParser
from pathlib import Path
from scripts.long_risk_direct_sources import NoRedirect
from scripts.long_risk_quality import policy_gate
CASES={"H41_20080828":{"release":"2008-08-28","observed":"2008-08-27","expected":908991,"url":"https://www.federalreserve.gov/releases/h41/20080828/"},"H41_20080925":{"release":"2008-09-25","observed":"2008-09-24","expected":1213912,"url":"https://www.federalreserve.gov/releases/h41/20080925/"},"H41_20081030":{"release":"2008-10-30","observed":"2008-10-29","expected":1970680,"url":"https://www.federalreserve.gov/releases/h41/20081030/"}}
class Text(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.parts=[];self.pre=[]
    def handle_starttag(self,tag,attrs):
        if tag=="pre":self.pre.append([])
        if tag in ("br","p","div","h1","h2","pre"):self.parts.append("\n")
    def handle_endtag(self,tag):
        if tag in ("p","div","h1","h2","pre"):self.parts.append("\n")
    def handle_data(self,data):self.parts.append(data)
def parse(raw,case):
    p=Text();p.feed(raw);s="".join(p.parts).replace("\xa0"," ")
    rel=date.fromisoformat(case["release"]);obs=date.fromisoformat(case["observed"])
    if obs!=rel-timedelta(days=1) or obs.weekday()!=2:raise ValueError("release/observation date")
    release=rel.strftime("%B %d, %Y").replace(" 0"," ")
    if not re.search(r"Release Date:\s*"+re.escape(release),s,re.I):raise ValueError("release header")
    # Current archived page may contain corrections after original publication.
    matches=list(re.finditer(r"(?im)^\s*\d+\.\s*Consolidated Statement of Condition of All Federal Reserve Banks\s*$",s))
    if len(matches)!=1:raise ValueError("consolidated table ambiguous")
    section=s[matches[0].end():]
    header=section[:1000]
    observed=obs.strftime("%b %d, %Y").replace(" 0"," ")
    if "Millions of dollars" not in header or not re.search(r"consolidation\s+"+re.escape(observed),header,re.I):raise ValueError("consolidation column/date")
    end=re.search(r"(?im)^\s*Liabilities\s*$",section)
    if not end:raise ValueError("missing liabilities boundary")
    rows=re.findall(r"(?im)^\s*Total assets\s+\([\d,]+\)\s+([\d,]+)\s+(?:[+-]\s*)?[\d,]+\s+(?:[+-]\s*)?[\d,]+\s*$",section[:end.start()])
    if len(rows)!=1:raise ValueError("total assets row ambiguous")
    val=int(rows[0].replace(",",""))
    if val<=0 or val!=case["expected"]:raise ValueError("manual reference mismatch")
    # Explicit known later correction note plus conservative always-unverified vintage.
    correction=bool(re.search(r"(?is)June\s+30,\s+2011.{0,600}September\s+25,\s+2008.{0,1000}overstated",s))
    return {"observed":obs.isoformat(),"document_release":rel.isoformat(),"reference_match":True,"later_correction_detected":correction,"first_available_verified":False}
def fetch(url):
    if url not in {v["url"] for v in CASES.values()}:raise ValueError("unapproved endpoint")
    req=urllib.request.Request(url,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        data=r.read(1000001)
        if len(data)>1000000:raise ValueError("response too large")
        return data.decode("utf-8-sig",errors="strict")
def collect(policy,download=fetch):
    out={}
    for k,c in CASES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=c["url"]:out[k]={"status":"policy_blocked"};continue
        try:out[k]=dict(parse(download(c["url"]),c),status="ok")
        except urllib.error.HTTPError as e:out[k]={"status":"http_error","code":e.code}
        except OSError:out[k]={"status":"transport_failure"}
        except (ValueError,TypeError,KeyError,UnicodeError) as e:out[k]={"status":"invalid_source","reason":str(e) if str(e) in ("release header","consolidated table ambiguous","consolidation column/date","missing liabilities boundary","total assets row ambiguous","manual reference mismatch","response too large") else "validation failed"}
    return {"sources":out,"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    r=collect(json.loads(a.policy.read_text()));print(json.dumps(r,sort_keys=True))
    if not all(x["status"]=="ok" for x in r["sources"].values()):raise SystemExit("dated release verification incomplete")
