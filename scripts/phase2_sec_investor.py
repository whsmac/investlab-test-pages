"""D6 local 13F / Form 4 XML review. No requests, forecast ingestion or advice."""
import argparse
import datetime as dt
from decimal import Decimal, InvalidOperation
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from phase2_fed_feed import need, utc, stamp
from phase2_sec_submissions import day

LIMIT=12_000_000
MAX_ROWS=20000
NS13="http://www.sec.gov/edgar/document/thirteenf/informationtable"

def xml(raw,tag,namespace=None):
    need(isinstance(raw,bytes) and 0<len(raw)<=LIMIT,"invalid XML size")
    s=raw.decode("utf-8-sig")
    need("\x00" not in s and not re.search(r"<!\s*(DOCTYPE|ENTITY)\b",s,re.I),"unsafe XML")
    root=ET.fromstring(s)
    if namespace and root.tag=="{"+namespace+"}"+tag:
        for e in root.iter():
            need(e.tag.startswith("{"+namespace+"}"),"unexpected namespace")
            e.tag=e.tag.split("}",1)[1]
    need(root.tag==tag,"unexpected document root")
    return root

def field(node,path,optional=False):
    found=node.findall(path)
    if optional and not found:return None
    need(len(found)==1 and not len(found[0]),"missing/duplicate field: "+path)
    v=(found[0].text or "").strip()
    need(0<len(v)<=500,"invalid field: "+path)
    return v

def number(v,integer=False):
    need(isinstance(v,str) and re.fullmatch(r"[0-9]{1,18}(?:\.[0-9]{1,8})?",v),"invalid amount")
    d=Decimal(v)
    need(not integer or d==d.to_integral_value(),"integer required")
    return d

def filing(cik,accession,form,period,accepted,as_of,allowed):
    need(isinstance(cik,str) and re.fullmatch(r"[0-9]{10}",cik) and int(cik)>0,"invalid CIK")
    need(isinstance(accession,str) and re.fullmatch(r"[0-9]{10}-[0-9]{2}-[0-9]{6}",accession),"invalid accession")
    need(form in allowed and day(period)<=utc(accepted).date() and utc(accepted)<=utc(as_of),"invalid filing chronology")
    return {"cik":cik,"accession":accession,"form":form,"period":period,"acceptedAt":stamp(utc(accepted)),
            "sourceIndexUrl":"https://www.sec.gov/Archives/edgar/data/"+str(int(cik))+"/"+accession.replace("-","")+"/"+accession+"-index.htm",
            "identityVerified":False,"firstAvailableVerified":False,"modelEligible":False}

def parse_13f(raw,*,cik,accession,form,period,accepted,as_of,value_unit,coverage_confirmed=False):
    meta=filing(cik,accession,form,period,accepted,as_of,{"13F-HR","13F-HR/A"})
    p=day(period)
    need((p.month,p.day) in {(3,31),(6,30),(9,30),(12,31)},"quarter end required")
    # Explicit unit is supplied by reviewer; no inference from period alone.
    need(value_unit in {"USD","USD_THOUSANDS"} and type(coverage_confirmed) is bool,"value unit / coverage required")
    root=xml(raw,"informationTable",NS13)
    items=root.findall("infoTable")
    need(len(items)==len(root) and len(items)<=MAX_ROWS,"unexpected table structure")
    holdings=[]
    seen=set()
    for e in items:
        cusip=field(e,"cusip").upper()
        need(re.fullmatch(r"[0-9A-Z*@#]{9}",cusip),"invalid CUSIP")
        kind=field(e,"shrsOrPrnAmt/sshPrnamtType")
        option=field(e,"putCall",True) or "NONE"
        discretion=field(e,"investmentDiscretion")
        manager=field(e,"otherManager",True) or ""
        need(kind in {"SH","PRN"} and option in {"NONE","Put","Call"} and discretion in {"SOLE","DFND","OTR"},"invalid position class")
        key=(cusip,field(e,"titleOfClass"),kind,option,discretion,manager)
        need(key not in seen,"ambiguous duplicate position; review before comparison");seen.add(key)
        qty=number(field(e,"shrsOrPrnAmt/sshPrnamt"),True)
        value=number(field(e,"value"),True)*(1000 if value_unit=="USD_THOUSANDS" else 1)
        holdings.append({"key":list(key),"issuer":field(e,"nameOfIssuer"),"quantity":str(int(qty)),"valueUsd":str(int(value))})
    return {"format":"INVESTLAB_13F_LOCAL_V1",**meta,"valueUnitDeclared":value_unit,
            "coverageDeclared":coverage_confirmed,"holdings":holdings,
            "limitations":["quarter-end holdings, not trades","not whole portfolio or cash/short positions","options not directional conclusions","unverified filing identity and coverage"]}

def compare_13f(old,new,*,as_of):
    need(old["format"]==new["format"]=="INVESTLAB_13F_LOCAL_V1" and old["cik"]==new["cik"],"different managers")
    need(old["form"]==new["form"]=="13F-HR" and old["coverageDeclared"] is True and new["coverageDeclared"] is True,"amendment or incomplete coverage requires review")
    a,b=day(old["period"]),day(new["period"])
    need((b.year-a.year)*12+b.month-a.month==3 and old["accession"]!=new["accession"],"consecutive distinct quarters required")
    need(utc(old["acceptedAt"])<utc(new["acceptedAt"])<=utc(as_of),"comparison unavailable at cutoff")
    def positions(p):
        d={}
        for r in p["holdings"]:
            k=tuple(r["key"])
            need(k not in d,"duplicate holding")
            d[k]=r
        return d
    x,y=positions(old),positions(new);rows=[]
    for k in sorted(x.keys()|y.keys()):
        r,s=x.get(k),y.get(k)
        q1=int(r["quantity"]) if r else None;q2=int(s["quantity"]) if s else None
        v1=int(r["valueUsd"]) if r else None;v2=int(s["valueUsd"]) if s else None
        rows.append({"key":list(k),"issuer":(s or r)["issuer"],"previousQuantity":q1,"currentQuantity":q2,
                     "quantityChange":q2-q1 if r and s else None,"previousValueUsd":v1,"currentValueUsd":v2,
                     "valueChangeUsd":v2-v1 if r and s else None,
                     "status":"present-both" if r and s else "newly-reported" if s else "no-longer-reported"})
    return {"rows":rows,"previousPeriod":old["period"],"currentPeriod":new["period"],
            "tradeInference":False,"corporateActionsVerified":False,"modelEligible":False}

def parse_form4(raw,*,cik,accession,form,period,accepted,as_of):
    meta=filing(cik,accession,form,period,accepted,as_of,{"4","4/A"})
    root=xml(raw,"ownershipDocument")
    need(field(root,"documentType")==form and field(root,"periodOfReport")==period,"form identity mismatch")
    need(field(root,"issuer/issuerCik").zfill(10)==cik,"issuer mismatch")
    owners=root.findall("reportingOwner")
    need(1<=len(owners)<=100,"missing reporting owner")
    parties=[{"cik":field(o,"reportingOwnerId/rptOwnerCik"),"name":field(o,"reportingOwnerId/rptOwnerName")} for o in owners]
    rows=[]
    for path,category in [("nonDerivativeTable/nonDerivativeTransaction","non-derivative"),("derivativeTable/derivativeTransaction","derivative")]:
        for e in root.findall(path):
            date=field(e,"transactionDate/value")
            need(day(date)<=utc(accepted).date(),"future transaction")
            code=field(e,"transactionCoding/transactionCode")
            need(re.fullmatch(r"[A-Z]",code),"invalid transaction code")
            side=field(e,"transactionAmounts/transactionAcquiredDisposedCode/value")
            need(side in {"A","D"},"invalid acquired/disposed code")
            qty=number(field(e,"transactionAmounts/transactionShares/value"))
            price=field(e,"transactionAmounts/transactionPricePerShare/value",True)
            if price is not None:number(price)
            rows.append({"category":category,"security":field(e,"securityTitle/value"),"transactionDate":date,
                         "code":code,"acquiredDisposed":side,"shares":str(qty),"pricePerShare":price,
                         "classification":"purchase-code" if code=="P" else "sale-code" if code=="S" else "other-code",
                         "ownership":field(e,"ownershipNature/directOrIndirectOwnership/value",True)})
            need(len(rows)<=MAX_ROWS,"transaction limit")
    return {"format":"INVESTLAB_FORM4_LOCAL_V1",**meta,"reportingOwners":parties,"transactions":rows,
            "derivativeHoldingsIncluded":False,"motivationInferred":False,"footnotesReviewed":False,
            "limitations":["P/S may include private transactions","joint reporting not individual allocation","footnotes and amendments require review"]}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--local-file",type=Path,required=True)
    for name in ("cik","accession","form","period","accepted","as-of"):p.add_argument("--"+name,required=True)
    p.add_argument("--value-unit",choices=["USD","USD_THOUSANDS"])
    p.add_argument("--coverage-confirmed",action="store_true")
    a=p.parse_args()
    with a.local_file.open("rb") as f:raw=f.read(LIMIT+1)
    opts=dict(cik=a.cik,accession=a.accession,form=a.form,period=a.period,accepted=a.accepted,as_of=a.as_of)
    if a.form in {"13F-HR","13F-HR/A"}:
        result=parse_13f(raw,**opts,value_unit=a.value_unit,coverage_confirmed=a.coverage_confirmed)
    else:result=parse_form4(raw,**opts)
    print(json.dumps(result,ensure_ascii=False))
if __name__=="__main__":main()
