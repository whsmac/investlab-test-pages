"""Parse only approved official Treasury/BLS raw response files. No network or database.
Private output must be supplied to guarded prepare-phase15-recurring.mjs, never GitHub.
"""
import argparse, hashlib, json, re, sys
from datetime import date, datetime, timezone
from decimal import Decimal
from xml.etree import ElementTree as ET
BLS = {
 "cpi":{"CUUR0000SA0":("cpi_headline","NSA"),"CUSR0000SA0":("cpi_headline","SA"),
        "CUUR0000SA0L1E":("cpi_core","NSA"),"CUSR0000SA0L1E":("cpi_core","SA")},
 "ppi":{"WPUFD4":("ppi_headline","NSA"),"WPSFD4":("ppi_headline","SA"),
        "WPUFD49104":("ppi_core","NSA"),"WPSFD49104":("ppi_core","SA")},
 # One-time exact missing-series subset, same BLS endpoint and storage runner.
 "ppi-core-bootstrap":{"WPUFD49104":("ppi_core","NSA"),"WPSFD49104":("ppi_core","SA")}
}
def require(ok):
    if not ok: raise ValueError("Official response shape/date/series mismatch")
def numerical(x):
    require(isinstance(x,str) and re.fullmatch(r"-?\d+(?:\.\d+)?",x) is not None and Decimal(x).is_finite())
    return x
def months(first,last):
    require(re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])",first) and re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])",last))
    start=date.fromisoformat(first+"-01");end=date.fromisoformat(last+"-01")
    count=(end.year-start.year)*12+end.month-start.month+1
    require(1<=count<=65)
    return [f"{(start.year*12+start.month-1+i)//12:04d}-{(start.month-1+i)%12+1:02d}" for i in range(count)]
def parse_bls(raw,group,first,last):
    expected=months(first,last)
    source=json.loads(raw)
    require(source.get("status")=="REQUEST_SUCCEEDED")
    series=source["Results"]["series"]
    require(len(series)==len(BLS[group]) and {s["seriesID"] for s in series}==set(BLS[group]))
    out=[]
    for s in series:
        rows=[]
        for x in s["data"]:
            if not re.fullmatch(r"M(0[1-9]|1[0-2])",x["period"]): continue
            d=x["year"]+"-"+x["period"][1:];date.fromisoformat(d+"-01")
            if not first<=d<=last: continue
            footnotes=[{"code":n["code"],"text":n.get("text","")} for n in x["footnotes"] if n.get("code")]
            rawval=x["value"]
            val=None if rawval=="-" and any(n["code"]=="X" for n in footnotes) else numerical(rawval)
            require(val is None or Decimal(val)>0)
            rows.append([d,val,footnotes])
        rows.sort()
        require([r[0] for r in rows]==expected)
        id,variant=BLS[group][s["seriesID"]]
        out.append({"id":id,"variant":variant,"rows":rows})
    return out
def parse_treasury(raw,first,last):
    date.fromisoformat(first);date.fromisoformat(last)
    require(re.fullmatch(r"\d{4}-\d{2}-\d{2}",first) and re.fullmatch(r"\d{4}-\d{2}-\d{2}",last) and first[:7]==last[:7])
    namespace={"a":"http://www.w3.org/2005/Atom","m":"http://schemas.microsoft.com/ado/2007/08/dataservices/metadata","d":"http://schemas.microsoft.com/ado/2007/08/dataservices"}
    root=ET.fromstring(raw)
    require(root.tag=="{"+namespace["a"]+"}feed" and not any(x.get("rel")=="next" for x in root.findall("a:link",namespace)))
    rows=[]
    for item in root.findall("a:entry/a:content/m:properties",namespace):
        ds=item.find("d:NEW_DATE",namespace);v=item.find("d:BC_2YEAR",namespace)
        require(ds is not None and v is not None and ds.text is not None)
        d=ds.text[:10];date.fromisoformat(d)
        if first<=d<=last:
            require(v.text is not None)
            val=numerical(v.text);require(-100<Decimal(val)<100)
            rows.append([d,val])
    rows.sort();require(len({r[0] for r in rows})==len(rows))
    return [{"id":"us2y","variant":"primary","rows":rows}]
def parse_fng(raw,first,last):
    date.fromisoformat(first);date.fromisoformat(last)
    source=json.loads(raw)
    require(source.get("name")=="Fear and Greed Index" and source.get("metadata",{}).get("error",True) is None)
    data=source["data"];require(isinstance(data,list) and 1<=len(data)<=1100)
    rows=[]
    for x in data:
        t=x["timestamp"];v=x["value"];c=x["value_classification"]
        require(isinstance(t,str) and re.fullmatch(r"\d{10}",t) and isinstance(v,str) and re.fullmatch(r"\d{1,3}",v) and 0<=int(v)<=100 and c in ["Extreme Fear","Fear","Neutral","Greed","Extreme Greed"])
        d=datetime.fromtimestamp(int(t),timezone.utc).date().isoformat()
        if first<=d<=last: rows.append([d,v,t,c])
    rows.sort();require(rows and len({r[0] for r in rows})==len(rows))
    return [{"id":"fear_greed","variant":"primary","rows":rows}]
def parse_sofr(raw,first,last):
    # NY Fed's live production response fields verified 2026-12-27.
    # OpenAPI currently documents percent; observed production contract is percentRate.
    # Refuse any changed/ambiguous primary field or nonempty unexplained footnote.
    start=date.fromisoformat(first);end=date.fromisoformat(last)
    require(start.isoformat()==first and end.isoformat()==last and 0<=(end-start).days<=1100)
    source=json.loads(raw,parse_float=Decimal)
    data=source["refRates"];require(isinstance(data,list) and 1<=len(data)<=1100)
    rows=[]
    for x in data:
        require(x["type"]=="SOFR" and "percentRate" in x and "percent" not in x and x.get("footnoteId") is None)
        d=x["effectiveDate"];day=date.fromisoformat(d);require(day.isoformat()==d and start<=day<=end and day.weekday()<5)
        v=x["percentRate"];require(type(v) in (Decimal,int) and Decimal(v).is_finite() and -100<Decimal(v)<100)
        flag=x["revisionIndicator"];require(flag in ("","Y"))
        rows.append([d,numerical(format(v,"f") if isinstance(v,Decimal) else str(v)),flag])
    rows.sort();require(len({r[0] for r in rows})==len(rows))
    return [{"id":"sofr","variant":"primary","rows":rows}]
def parse_repo(raw,first,last):
    # Explicitly include qualifying small value exercises; no guessed regular-only classification.
    start=date.fromisoformat(first);end=date.fromisoformat(last)
    require(start.isoformat()==first and end.isoformat()==last and 0<=(end-start).days<=1100)
    source=json.loads(raw,parse_float=Decimal)
    operations=source["repo"]["operations"];require(isinstance(operations,list) and 1<=len(operations)<=5000)
    grouped={"on_rrp":{},"srf":{}};seen=set()
    for x in operations:
        d=x["operationDate"];day=date.fromisoformat(d);kind=x["operationType"];op=x["operationId"]
        require(day.isoformat()==d and start<=day<=end and day.weekday()<5 and kind in ("Repo","Reverse Repo"))
        require(x["auctionStatus"]=="Results" and x["term"]=="Overnight" and re.fullmatch(r"RP "+day.strftime("%m%d%y")+r" [1-9]\d*",op) and op not in seen)
        seen.add(op)
        settle=date.fromisoformat(x["settlementDate"]);maturity=date.fromisoformat(x["maturityDate"])
        require(day<=settle<maturity and (maturity-settle).days==x["termCalenderDays"])
        total=x["totalAmtAccepted"];submitted=x["totalAmtSubmitted"]
        require(type(total) is int and type(submitted) is int and 0<=total<=submitted)
        tranches=x["details"];require(isinstance(tranches,list) and tranches)
        amounts={}
        for t in tranches:
            sec=t["securityType"];amount=t["amtAccepted"]
            require(sec in ("Treasury","Agency","Mortgage-Backed") and sec not in amounts and type(amount) is int and amount>=0)
            amounts[sec]=amount
        require(sum(amounts.values())==total)
        if kind=="Reverse Repo" and "Treasury" not in amounts: continue
        id="srf" if kind=="Repo" else "on_rrp";value=total if kind=="Repo" else amounts["Treasury"]
        grouped[id].setdefault(d,[]).append((op,value))
    ret=[]
    for id,days in grouped.items():
        require(days)
        rows=[[d,format(Decimal(sum(v for _,v in vals))/Decimal(1_000_000),"f"),";".join(sorted(op for op,_ in vals))] for d,vals in sorted(days.items())]
        require(len(rows)<=1100)
        ret.append({"id":id,"variant":"primary","rows":rows})
    return ret
def parse_coinmetrics_btc(raw,first,last):
    start=date.fromisoformat(first);end=date.fromisoformat(last)
    require(start.isoformat()==first and end.isoformat()==last and 0<=(end-start).days<=1100)
    source=json.loads(raw)
    require(not source.get("next_page_token") and not source.get("next_page_url"))
    data=source["data"];require(isinstance(data,list) and 1<=len(data)<=1100)
    rows=[]
    for x in data:
        require(x["asset"]=="btc" and isinstance(x["time"],str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}T00:00:00\.000000000Z",x["time"]))
        d=x["time"][:10];day=date.fromisoformat(d);require(day.isoformat()==d and start<=day<=end)
        v=numerical(x["PriceUSD"]);require(Decimal(v)>0)
        rows.append([d,v,x["time"]])
    rows.sort();require(len({r[0] for r in rows})==len(rows))
    return [{"id":"btc","variant":"primary","rows":rows}]
class NdxNoticeChanged(Exception):
    """Do not attach a historical attribution notice to a changed source edition."""

def parse_ndx_pe(raw,first,last):
    start=date.fromisoformat(first);end=date.fromisoformat(last)
    require(start.isoformat()==first and end.isoformat()==last and 0<=(end-start).days<=1096)
    source=json.loads(raw,parse_float=Decimal)
    require(source.get("_canonical")=="https://dollarliquidity.com/api/series/ndx-forward-pe" and source.get("_terms")=="https://dollarliquidity.com/en/license" and source.get("_attribution")=="Dollar Liquidity (dollarliquidity.com)" and isinstance(source.get("_license"),str))
    data=source["data"];require(isinstance(data,list) and 1<=len(data)<=1096)
    rows=[]
    for x in data:
        d=x["date"];day=date.fromisoformat(d);v=x["value"]
        require(day.isoformat()==d and start<=day<=end and type(v) in (Decimal,int) and Decimal(v).is_finite() and 0<Decimal(v)<1000 and (not rows or rows[-1][0]<d))
        rows.append([d,numerical(format(v,"f"))])
    require(source["meta"]["lastAvailableDate"]==rows[-1][0])
    notice=source["_license"]
    if "CC BY 4.0" not in notice or re.search(r"requires? (?:a )?licen[cs]e",notice,re.I):
        raise NdxNoticeChanged(rows[-1][0])
    return [{"id":"nasdaq100_forward_pe","variant":"primary","rows":rows}]
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("group",choices=["treasury","cpi","ppi","ppi-core-bootstrap","crypto-fng","nyfed-sofr","nyfed-overnight-ops","coinmetrics-btc","dollarliquidity-ndx-pe"]);p.add_argument("rawfile");p.add_argument("first");p.add_argument("last");a=p.parse_args()
    try:
        raw=open(a.rawfile,"rb").read()
        require(len(raw)<=20_000_000 and a.first<=a.last)
        out=parse_treasury(raw,a.first,a.last) if a.group=="treasury" else parse_fng(raw,a.first,a.last) if a.group=="crypto-fng" else parse_sofr(raw,a.first,a.last) if a.group=="nyfed-sofr" else parse_repo(raw,a.first,a.last) if a.group=="nyfed-overnight-ops" else parse_coinmetrics_btc(raw,a.first,a.last) if a.group=="coinmetrics-btc" else parse_ndx_pe(raw,a.first,a.last) if a.group=="dollarliquidity-ndx-pe" else parse_bls(raw,a.group,a.first,a.last)
        for x in out: x["sourceSha256"]=hashlib.sha256(raw).hexdigest();x["sourceHashKind"]="original-response-bytes"
        json.dump(out,sys.stdout,ensure_ascii=False,separators=(",",":"))
    except NdxNoticeChanged as notice:
        sys.stderr.write("NDX_SOURCE_NOTICE_CHANGED latest="+str(notice)+"; preserve historical edition, check separate reported estimates. No rows exported.\n");sys.exit(2)
    except Exception:
        sys.stderr.write("Official response refused. Verify source/value or definition change; do not insert.\n");sys.exit(1)

