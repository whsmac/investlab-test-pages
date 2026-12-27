"""Parse only approved official Treasury/BLS raw response files. No network or database.
Private output must be supplied to guarded prepare-phase15-recurring.mjs, never GitHub.
"""
import argparse, hashlib, json, re, sys
from datetime import date, datetime
from decimal import Decimal
from xml.etree import ElementTree as ET
BLS = {
 "cpi":{"CUUR0000SA0":("cpi_headline","NSA"),"CUSR0000SA0":("cpi_headline","SA"),
        "CUUR0000SA0L1E":("cpi_core","NSA"),"CUSR0000SA0L1E":("cpi_core","SA")},
 "ppi":{"WPUFD4":("ppi_headline","NSA"),"WPSFD4":("ppi_headline","SA")}
}
def require(ok):
    if not ok: raise ValueError("Official response shape/date/series mismatch")
def numerical(x):
    require(isinstance(x,str) and re.fullmatch(r"-?\d+(?:\.\d+)?",x) is not None and Decimal(x).is_finite())
    return x
def parse_bls(raw,group,first,last):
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
        require(rows and len({r[0] for r in rows})==len(rows) and rows[-1][0]==last)
        id,variant=BLS[group][s["seriesID"]]
        out.append({"id":id,"variant":variant,"rows":rows})
    return out
def parse_treasury(raw,first,last):
    namespace={"a":"http://www.w3.org/2005/Atom","m":"http://schemas.microsoft.com/ado/2007/08/dataservices/metadata","d":"http://schemas.microsoft.com/ado/2007/08/dataservices"}
    root=ET.fromstring(raw)
    require(root.tag=="{"+namespace["a"]+"}feed")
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
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("group",choices=["treasury","cpi","ppi"]);p.add_argument("rawfile");p.add_argument("first");p.add_argument("last");a=p.parse_args()
    try:
        raw=open(a.rawfile,"rb").read()
        require(len(raw)<=20_000_000 and a.first<=a.last)
        out=parse_treasury(raw,a.first,a.last) if a.group=="treasury" else parse_bls(raw,a.group,a.first,a.last)
        for x in out: x["sourceSha256"]=hashlib.sha256(raw).hexdigest();x["sourceHashKind"]="original-response-bytes"
        json.dump(out,sys.stdout,ensure_ascii=False,separators=(",",":"))
    except Exception:
        sys.stderr.write("Official response refused. Verify source/value or definition change; do not insert.\n");sys.exit(1)
