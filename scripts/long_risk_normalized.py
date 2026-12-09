"""Independent official observations V2; no change to legacy monitor, no live persistence."""
import argparse,json,math,re,hashlib,urllib.error
from collections import Counter
from datetime import date,datetime,timezone,timedelta
from pathlib import Path
from scripts.long_risk_archive import digest,stamp
from scripts.long_risk_quality import policy_gate
from scripts.long_risk_comparison import shift_month,pct_rank,STALE,MINIMUM
from scripts.long_risk_evidence import REGISTRY
from scripts.long_risk_direct_sources import FED,SERIES,parse_fed,download as direct_fetch
from scripts.long_risk_credit_sources import SOURCES as CREDIT,SLOOS_KEYS,parse_sloos,fetch as credit_fetch
from scripts.long_risk_m2_history import SOURCE as M2,URL as M2_URL,parse as parse_m2,fetch as m2_fetch
DEL="FED_DELINQUENCY_SA"
SLOOS="FED_SLOOS_202610"
ROUTES={DEL:FED,SLOOS:CREDIT[SLOOS],M2:M2_URL}
FORMAT="INVESTLAB_OFFICIAL_OBSERVATIONS_V2"
M2_KEY="FED_M2_SA_BILLIONS"
DEFS={
 **{k:("quarterly","quarter_label","percent",0,100,"high","all_bank_sa_delinquency_v1") for k in SERIES},
 **{k:("quarterly","survey_quarter_label","net_percent",-100,100,"low" if k.endswith("DEMAND") else "high","sloos_ci_survey_v1") for k in SLOOS_KEYS},
 M2_KEY:("monthly","month_label","USD_billions",0,1000000,None,"h6_m2_sa_current_definition_2026_07_unreconciled")}
SOURCE_KEYS={DEL:set(SERIES),SLOOS:set(SLOOS_KEYS),M2:{M2_KEY}}
RELEASE={DEL:None,SLOOS:"2026-11-02",M2:None}
def day(s):
    if not isinstance(s,str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",s):raise ValueError("period format")
    return date.fromisoformat(s)
def period_reference(d,label):
    # Closed aggregate periods and survey labels have different semantics.
    if label=="quarter_label":return shift_month(d,3)-timedelta(days=1),"quarter_end"
    if label=="month_label":return shift_month(d,1)-timedelta(days=1),"month_end"
    if label=="survey_quarter_label":return d,"survey_label_start"
    raise ValueError("unknown period type")
def normalize(source,observations,retrieved_at,response_sha256):
    dt=stamp(retrieved_at)
    if source not in ROUTES or set(observations)!=SOURCE_KEYS[source] or not isinstance(response_sha256,str) or not re.fullmatch(r"[0-9a-f]{64}",response_sha256):raise ValueError("source identity")
    if RELEASE[source] and day(RELEASE[source])>dt.date():raise ValueError("future release")
    series={}
    for key,rows in observations.items():
        freq,label,unit,lo,hi,orient,definition=DEFS[key]
        if not isinstance(rows,list) or not rows:raise ValueError("empty series")
        prev=None;out=[]
        for row in rows:
            if not isinstance(row,(tuple,list)) or len(row)!=2:raise ValueError("row format")
            d=day(row[0]);v=row[1]
            if d.day!=1 or (freq=="quarterly" and d.month not in (1,4,7,10)) or d>dt.date() or (prev is not None and d<=prev):raise ValueError("period order")
            if period_reference(d,label)[0]>dt.date():raise ValueError("incomplete aggregate period")
            if label=="survey_quarter_label" and d>day(RELEASE[source]):raise ValueError("survey label after release")
            if type(v) not in (int,float) or not math.isfinite(v) or not lo<=v<=hi or (key==M2_KEY and v<=0):raise ValueError("value range")
            prev=d;out.append([d.isoformat(),v])
        series[key]={"frequency":freq,"period_type":label,"unit":unit,"definition":definition,"rows":out}
    body={"format":FORMAT,"source":source,"url":ROUTES[source],"retrieved_at":retrieved_at,"document_release_date":RELEASE[source],
          "first_available_at":None,"response_sha256":response_sha256,"series":series,"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0}
    return dict(body,content_hash=digest(body))
def validate(obj):
    expected=normalize(obj["source"],{k:v["rows"] for k,v in obj["series"].items()},obj["retrieved_at"],obj["response_sha256"])
    if expected!=obj:raise ValueError("snapshot mismatch")
    return obj
def compare_versions(old,new):
    validate(old);validate(new)
    if old["source"]!=new["source"] or stamp(old["retrieved_at"])>=stamp(new["retrieved_at"]):raise ValueError("incompatible versions")
    result={}
    for key in old["series"]:
        a=dict(old["series"][key]["rows"]);b=dict(new["series"][key]["rows"]);common=a.keys()&b.keys()
        result[key]={"overlap":len(common),"changed":sum(a[d]!=b[d] for d in common),"unchanged":sum(a[d]==b[d] for d in common),"new_periods":len(b.keys()-a.keys()),"absent_from_new_version":len(a.keys()-b.keys())}
    return result
def describe(obj):
    validate(obj);anchor=stamp(obj["retrieved_at"]).date();out={}
    for k,s in obj["series"].items():
        rows=s["rows"];freq,label,unit,lo,hi,orient,definition=DEFS[k]
        d=day(rows[-1][0]);ref,ref_type=period_reference(d,label);age=(anchor-ref).days
        past=[v for ds,v in rows[:-1] if day(ds)>=shift_month(d,-60)]
        reason=None
        if orient is None:reason="definition_comparability_pending"
        elif age>STALE[freq]:reason="period_reference_age_exceeded"
        elif len(past)<MINIMUM[freq]:reason="insufficient_baseline"
        p=None if reason else pct_rank(rows[-1][1],past)
        status="unknown" if reason else "candidate" if (p>=90 if orient=="high" else p<=10) else "outside_tail"
        out[k]={"domain":REGISTRY[k][0],"family":REGISTRY[k][1],"status":status,"reason":reason,
                "last_period":d.isoformat(),"period_type":label,"age_reference":ref.isoformat(),"age_reference_type":ref_type,"age_days":age,"baseline_count":len(past),"observation_count":len(rows),
                "first_available_verified":False,"alert_eligible":False}
    return out
def fetch(source):
    if source==DEL:return direct_fetch(FED)
    if source==SLOOS:return credit_fetch(ROUTES[source])
    if source==M2:return m2_fetch()
    raise ValueError("unapproved source")
def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:raise ValueError("timezone required")
    results={};readings={}
    for k,url in ROUTES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=url:
            results[k]="policy_blocked";continue
        try:
            raw=download(k)
            values=parse_fed(raw,now.date()) if k==DEL else parse_sloos(raw,now.date()) if k==SLOOS else {M2_KEY:parse_m2(raw,now.date())[0]}
            # Hash refers to decoded text re-encoded as UTF-8, not original HTTP bytes.
            obj=normalize(k,values,now.isoformat(),hashlib.sha256(raw.encode("utf-8")).hexdigest())
            readings.update(describe(obj));results[k]="ok"
        except urllib.error.HTTPError:results[k]="http_error"
        except OSError:results[k]="transport_error"
        except (ValueError,TypeError,KeyError,IndexError,UnicodeError,OverflowError):results[k]="invalid_source"
    # Failed or blocked sources must not disappear from the denominator.
    for k in DEFS:
        if k not in readings:readings[k]={"domain":REGISTRY[k][0],"family":REGISTRY[k][1],"status":"unknown","reason":"source_unavailable","first_available_verified":False,"alert_eligible":False}
    groups={}
    for k,r in readings.items():
        d=groups.setdefault(r["domain"],{"tracked":0,"unknown":0,"candidate":0,"outside_tail":0,"families":set()})
        d["tracked"]+=1;d[r["status"]]+=1;d["families"].add(r["family"])
    for d in groups.values():d["families"]=len(d["families"])
    return {"format":"INVESTLAB_OFFICIAL_RESEARCH_COVERAGE_V1","sources":results,"tracked":len(readings),
            "status_counts":dict(Counter(r["status"] for r in readings.values())),
            "reason_counts":dict(Counter(r["reason"] for r in readings.values() if r["reason"])),
            "age_reference_counts":dict(Counter(r["age_reference_type"] for r in readings.values() if "age_reference_type" in r)),
            "domain_count":len(groups),"family_count":sum(d["families"] for d in groups.values()),
            "observations_parsed":sum(r.get("observation_count",0) for r in readings.values()),
            "first_available_verified":False,"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    r=collect(json.loads(a.policy.read_text()))
    # CI publishes only technical coverage and unknown-reason counts, no actual candidate status or source values.
    safe={k:v for k,v in r.items() if k not in ("status_counts",)}
    print(json.dumps(safe,sort_keys=True))
    if not all(v=="ok" for v in r["sources"].values()):raise SystemExit("source integration incomplete")
