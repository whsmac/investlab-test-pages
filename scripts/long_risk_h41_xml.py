"""One bounded official H41 XML ZIP probe; discard temporary archive; no risk scoring."""
import argparse,csv,io,json,tempfile,urllib.request,urllib.error,zipfile
from datetime import datetime,timezone
from pathlib import Path
from xml.parsers import expat
from scripts.long_risk_h41_history import parse as parse_csv,SERIES,DESCRIPTION
from scripts.long_risk_direct_sources import NoRedirect
from scripts.long_risk_quality import policy_gate
SOURCE="FED_H41_OFFICIAL_XML"
URL="https://www.federalreserve.gov/releases/h41/data/FRB_h41_xml.zip"
MAX_ZIP=160_000_000
MAX_XML=2_000_000_000
SHORT=SERIES.rsplit("/",1)[-1]
CHUNK=1024*1024

def parse_xml(stream,cutoff):
    p=expat.ParserCreate(namespace_separator=" ")
    active=False;matches=0;rows=[];total=0
    def fail(*args):raise ValueError("DTD or entity not allowed")
    p.StartDoctypeDeclHandler=fail
    p.EntityDeclHandler=fail
    p.ExternalEntityRefHandler=fail
    def start(tag,attrs):
        nonlocal active,matches
        name=tag.rsplit(" ",1)[-1]
        if name=="Series":
            if active:raise ValueError("nested series")
            if attrs.get("SERIES_NAME") not in (SHORT,SERIES):return
            matches+=1
            if matches!=1:raise ValueError("duplicate series")
            if attrs.get("UNIT_MULT") not in ("1000000","1e+06","1E+06"):raise ValueError("unit multiplier")
            # Board preview independently identifies the exact series as currency USD millions.
            # Reject contradictory currency information if the XML exposes it.
            if attrs.get("UNIT_MEASURE","XDC").upper() not in ("XDC","USD","CURRENCY"):raise ValueError("unit measure")
            if attrs.get("CURRENCY","USD").upper()!="USD":raise ValueError("currency")
            active=True
        elif active and name=="Obs":
            if len(rows)>=5000:raise ValueError("too many observations")
            ds=attrs.get("TIME_PERIOD")
            if ds is None:raise ValueError("observation period missing")
            value=attrs.get("OBS_VALUE","")
            if attrs.get("OBS_STATUS","A") in ("M","L"):value=""
            rows.append((ds,value))
    def end(tag):
        nonlocal active
        if tag.rsplit(" ",1)[-1]=="Series":active=False
    p.StartElementHandler=start;p.EndElementHandler=end
    while True:
        data=stream.read(CHUNK);total+=len(data)
        if total>MAX_XML:raise ValueError("XML size cap")
        p.Parse(data,not data)
        if not data:break
    if matches!=1:raise ValueError("exact series not found")
    # Reuse the CSV path's date/weekly/unit/coverage checks, with exact source identity and multiplier verified above.
    s=io.StringIO();w=csv.writer(s);w.writerows([
        ["Series Description",DESCRIPTION],["Unit","Currency"],["Multiplier","1000000"],
        ["Currency","USD"],["Unique Identifier",SERIES],["Time Period",SERIES],*rows])
    return parse_csv(s.getvalue(),cutoff)

def parse_zip(f,cutoff):
    with zipfile.ZipFile(f) as z:
        members=[m for m in z.infolist() if not m.is_dir() and m.filename.rsplit("/",1)[-1].lower()=="h41_data.xml"]
        if len(members)!=1:raise ValueError("exact XML member not found")
        m=members[0]
        if m.file_size>MAX_XML or m.flag_bits&1:raise ValueError("XML member bounds")
        with z.open(m) as stream:return parse_xml(stream,cutoff)

def download(cutoff):
    req=urllib.request.Request(URL,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with tempfile.TemporaryFile() as f:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=45) as r:
            total=0
            while True:
                data=r.read(CHUNK)
                if not data:break
                total+=len(data)
                if total>MAX_ZIP:raise ValueError("ZIP size cap")
                f.write(data)
        f.seek(0)
        coverage=parse_zip(f,cutoff)
        return coverage,total

def collect(policy,loader=download,now=None):
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:raise ValueError("timezone required")
    base={"source":SOURCE,"durable_store":False,"backtest_eligible":False,"first_available_verified":False,
          "actual_alerts_enabled":False,"database_writes":0}
    if not policy_gate(policy,"auto_collect",[SOURCE])["allowed"] or policy["sources"][SOURCE].get("url")!=URL:
        return dict(base,status="policy_blocked")
    try:
        coverage,size=loader(now.date())
        return dict(base,status="ok" if coverage["full_history_candidate"] else "incomplete_history",coverage=coverage,compressed_bytes=size)
    except urllib.error.HTTPError as e:return dict(base,status="http_error",code=e.code)
    except OSError:return dict(base,status="transport_failure")
    except (ValueError,TypeError,KeyError,IndexError,UnicodeError,zipfile.BadZipFile,expat.ExpatError) as e:
        safe={"DTD or entity not allowed","nested series","duplicate series","unit multiplier","unit measure","currency",
              "too many observations","observation period missing","XML size cap","exact series not found","exact XML member not found",
              "XML member bounds","ZIP size cap","date format","duplicate or future date","unexpected observation period","invalid numeric value","no observations"}
        return dict(base,status="invalid_source",reason=str(e) if str(e) in safe else "validation failed")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    result=collect(json.loads(a.policy.read_text()))
    print(json.dumps(result,sort_keys=True))
    if result["status"]!="ok":raise SystemExit("official H41 XML incomplete")
