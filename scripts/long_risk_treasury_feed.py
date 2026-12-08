"""One-month official XML/CSV cross-check. No durable storage, publication, or scheduling."""
import argparse,json,re
import urllib.request,urllib.error
from datetime import date,datetime,timezone
from pathlib import Path
from xml.etree import ElementTree as ET
from scripts.long_risk_direct_sources import NoRedirect
from scripts.long_risk_credit_sources import number
from scripts.long_risk_liquidity_sources import parse_rates
from scripts.long_risk_quality import policy_gate
SOURCES={"UST_XML_202611":"https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202611","UST_CSV_2026":"https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve&field_tdr_date_value=2026&page&_format=csv"}
A="{http://www.w3.org/2005/Atom}"
M="{http://schemas.microsoft.com/ado/2007/08/dataservices/metadata}"
D="{http://schemas.microsoft.com/ado/2007/08/dataservices}"
MONTH="2026-11"
KEYS=("UST_2Y","UST_10Y","UST_10Y_MINUS_2Y")
def parse_xml(raw,cutoff):
    # Decode UTF-8 only; reject declarations that could expand entities.
    if len(raw.encode("utf-8"))>1000000 or re.search(r"<!\s*(?:DOCTYPE|ENTITY)",raw,re.I) or "\x00" in raw:
        raise ValueError("unsafe XML")
    try: root=ET.fromstring(raw)
    except ET.ParseError: raise ValueError("XML parse error") from None
    if root.tag!=A+"feed":raise ValueError("unexpected feed")
    out={k:[] for k in KEYS};seen=set()
    entries=root.findall(A+"entry")
    if not 1<=len(entries)<=31:raise ValueError("monthly entry count")
    for entry in entries:
        props=entry.findall(A+"content/"+M+"properties")
        if len(props)!=1:raise ValueError("properties missing or ambiguous")
        p=props[0]
        def field(k):
            x=p.findall(D+k)
            if len(x)!=1 or len(x[0]):raise ValueError("field identity")
            return x[0]
        ds=field("NEW_DATE").text
        if not ds or not re.fullmatch(r"\d{4}-\d{2}-\d{2}T00:00:00(?:\.0+)?",ds):raise ValueError("date field")
        d=date.fromisoformat(ds[:10])
        if not d.isoformat().startswith(MONTH+"-") or d>cutoff or d in seen:raise ValueError("date outside month or duplicate")
        seen.add(d)
        def rate(k):
            x=field(k)
            if x.get(M+"null")=="true":
                if x.text and x.text.strip():raise ValueError("null field has value")
                return None
            if not x.text or not x.text.strip():raise ValueError("empty rate")
            return number(x.text,0,100)
        a,b=rate("BC_2YEAR"),rate("BC_10YEAR")
        if a is not None:out[KEYS[0]].append([d.isoformat(),a])
        if b is not None:out[KEYS[1]].append([d.isoformat(),b])
        if a is not None and b is not None:out[KEYS[2]].append([d.isoformat(),round(b-a,6)])
    if not all(out.values()):raise ValueError("empty series")
    return {k:sorted(v) for k,v in out.items()}
def compare(xml,csv):
    month={k:[r for r in csv[k] if r[0].startswith(MONTH+"-")] for k in KEYS}
    return {k:{"xml_count":len(xml[k]),"csv_count":len(month[k]),"equal":xml[k]==month[k],
       "first":xml[k][0][0],"last":xml[k][-1][0]} for k in KEYS}
def fetch(url):
    if url not in SOURCES.values():raise ValueError("unapproved endpoint")
    req=urllib.request.Request(url,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        b=r.read(1000001)
        if len(b)>1000000:raise ValueError("response too large")
        return b.decode("utf-8-sig")
def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    results={};data={}
    for k,url in SOURCES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=url:
            results[k]={"status":"policy_blocked"};continue
        try:
            raw=download(url)
            data[k]=parse_xml(raw,now.date()) if k=="UST_XML_202611" else parse_rates(raw,2026,now.date())
            results[k]={"status":"ok"}
        except urllib.error.HTTPError as e:results[k]={"status":"http_error","code":e.code}
        except OSError:results[k]={"status":"transport_failure"}
        except (ValueError,TypeError,KeyError,AttributeError,OverflowError) as e:
            results[k]={"status":"invalid_source","reason":str(e) if str(e) in ("unexpected feed","properties missing or ambiguous","field identity","date field","date outside month or duplicate","empty rate","monthly entry count","unsafe XML","XML parse error") else "validation failed"}
    comparison=compare(data["UST_XML_202611"],data["UST_CSV_2026"]) if len(data)==2 else {}
    return {"sources":results,"comparison":comparison,"verified":bool(comparison) and all(r["equal"] for r in comparison.values()),"publication_time_verified":False,"backtest_eligible":False,"database_writes":0,"actual_alerts_enabled":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    r=collect(json.loads(a.policy.read_text()));print(json.dumps(r,sort_keys=True))
    if not r["verified"]:raise SystemExit("feed cross-check incomplete")
