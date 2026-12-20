"""A-01 metadata/quality audit of existing user-uploaded direct US government datasets.

No network, data export, assumed publication time, comparison across providers or model use.
CFTC and Board direct publisher routes only; caller must confirm exact local provenance and
non-conflicting applicable use terms outside this tool. ALFRED/FINRA/Cboe are not supported.
"""
import argparse
import calendar
import csv
import datetime as dt
import hashlib
import json
import math
import re
from pathlib import Path

from phase2_direct_csv import PROFILES, parse

START = dt.date(2000, 1, 1)
TRANSITION = dt.date(2026, 12, 14)  # first observation of new semiweekly regime
CODES = {"13874A": ("ES", {"E-MINI S&P 500", "E-MINI S&P 500 STOCK INDEX"}, "$50 X S&P 500 INDEX"),
         "209742": ("NQ", {"NASDAQ MINI", "NASDAQ-100 STOCK INDEX (MINI)"}, "NASDAQ 100 STOCK INDEX X $20")}
FIELDS = {"Market_and_Exchange_Names", "Report_Date_as_YYYY_MM_DD", "CFTC_Contract_Market_Code",
          "Open_Interest_All", "Asset_Mgr_Positions_Long_All", "Asset_Mgr_Positions_Short_All",
          "Asset_Mgr_Positions_Spread_All", "Contract_Units", "FutOnly_or_Combined"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def day(text):
    try:
        x = dt.date.fromisoformat(text)
        require(x.isoformat() == text, "noncanonical ISO date")
        return x
    except (ValueError, TypeError):
        raise ValueError("invalid date") from None


def reference_date(text):
    # Export's midnight suffix is a reference-date serialization, never actual disclosure.
    if re.fullmatch(r"\d{4} [A-Z][a-z]{2} \d{2} 12:00:00 AM", text):
        months = {m: i for i, m in enumerate(("Jan", "Feb", "Mar", "Apr", "May", "Jun",
                  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"), 1)}
        y, m, d = text[:4], text[5:8], text[9:11]
        require(m in months, "invalid reference month")
        return dt.date(int(y), months[m], int(d))
    return day(text)


def position(text):
    s = text.strip()
    if s in ("", "."):
        return None
    require(re.fullmatch(r"(?:\d+|\d{1,3}(?:,\d{3})+)", s) is not None, "invalid nonnegative contract count")
    n = int(s.replace(",", ""))
    require(n <= 10**12, "unreasonable contract count")
    return n


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024*1024), b""):
            h.update(chunk)
    return h.hexdigest()


def no_model():
    return {"sourceBytesIndependentlyAuthenticated": False, "actualReleaseTimeVerified": False,
            "firstAvailableVerified": False, "actualTimelineEligible": False, "modelEligible": False,
            "actualCollection": False, "recurringCollection": False, "rawValuesExported": False}


def review_h6(path, *, through, recent_from):
    """Existing direct Fed column-format file only; exact existing I01 profile."""
    require(path.name == "FRB_H6.csv", "direct H.6 filename required")
    rows = parse(path.read_bytes(), PROFILES["I01"])
    upper, recent = day(through), day(recent_from)
    require(START <= recent <= upper, "invalid period")
    require(all(day(d) <= upper for d, _, _ in rows), "observation after cutoff")
    source = {day(d): v for d, _, v in rows if day(d) >= START}
    require(bool(source), "no in-scope H.6 rows")
    def previous(d, n):
        idx = d.year*12+d.month-1-n
        y,m = divmod(idx,12)
        return dt.date(y,m+1,calendar.monthrange(y,m+1)[1])
    recent_days = [d for d in sorted(source) if d >= recent]
    # Compute only independently descriptive changes in memory, never export the values.
    def growth(period):
        valid=0
        for d in recent_days:
            a,b=source[d],source.get(previous(d,period))
            if a is not None and b is not None and b>0 and a>0:
                require(math.isfinite((a/b-1)*100), "invalid descriptive change")
                valid+=1
        return valid
    ordered=sorted(source)
    require(all(v is None or v > 0 for v in source.values()), "nonpositive M2 stock")
    return {"source":"Federal Reserve Board H.6","seriesId":"H6/H6_M2/M2.M","unit":"USD billions",
            "sourceFile":path.name,"sha256":digest(path),"first":ordered[0].isoformat(),"last":ordered[-1].isoformat(),
            "rows":len(source),"missing":sum(v is None for v in source.values()),"recentRows":len(recent_days),
            "recentMoMComputable":growth(1),"recentYoYComputable":growth(12),"excludedBefore2000":len(rows)-len(source),
            "monthGapCount":sum(previous(b,1)!=a for a,b in zip(ordered,ordered[1:])),
            "descriptiveOnly":True,**no_model()}


def review_tff(path, *, through, recent_from):
    """Exact ES/NQ futures-only institutional category; never merge micro/consolidated."""
    require(path.name == "TFF_-_Futures_Only_20261214.csv", "existing TFF export filename required")
    require(path.stat().st_size <= 64*1024*1024,"oversize TFF file")
    upper,recent=day(through),day(recent_from)
    require(START<=recent<=upper,"invalid period")
    groups={code:{} for code in CODES}
    ignored=0
    with path.open(encoding="utf-8-sig",newline="") as f:
        reader=csv.DictReader(f,strict=True)
        require(reader.fieldnames is not None and len(reader.fieldnames)==len(set(reader.fieldnames)) and
                FIELDS.issubset(reader.fieldnames),"missing or duplicate TFF header")
        for i,row in enumerate(reader,1):
            require(i<=200000 and None not in row and None not in row.values(),"ragged or oversize TFF CSV")
            code=row["CFTC_Contract_Market_Code"].strip()
            if code not in CODES:
                ignored+=1
                continue
            root,names,unit=CODES[code]
            name=row["Market_and_Exchange_Names"].strip()
            require(name in {n+" - CHICAGO MERCANTILE EXCHANGE" for n in names},"contract name mismatch")
            source_unit=row["Contract_Units"].strip().strip("'").strip().upper()
            require(source_unit=="("+unit+")" and row["FutOnly_or_Combined"].strip()=="FutOnly","contract unit/scope mismatch")
            d=reference_date(row["Report_Date_as_YYYY_MM_DD"])
            require(d<=upper,"observation after cutoff")
            if d<START:
                continue
            require(d not in groups[code],"duplicate report date/contract; amendment evidence needed")
            oi,long,short,spread=(position(row[k]) for k in ("Open_Interest_All","Asset_Mgr_Positions_Long_All",
                                            "Asset_Mgr_Positions_Short_All","Asset_Mgr_Positions_Spread_All"))
            require(oi is None or all(v is None or v<=oi for v in (long,short,spread)),"position exceeds open interest")
            net=long-short if long is not None and short is not None else None
            ratio=net/oi if net is not None and oi is not None and oi>0 else None
            groups[code][d]=(net,ratio)
    out=[]
    for code,records in groups.items():
        dates=sorted(records)
        require(dates,"contract absent")
        recent_days=[d for d in dates if d>=recent]
        # Position changes are not actual transactions; count only normal prior-week adjacent
        # pre-transition pairs. Never assign release date from observation date/schedule.
        changes=sum(a<TRANSITION and b<TRANSITION and (b-a).days==7 and b>=recent and
                    records[a][0] is not None and records[b][0] is not None for a,b in zip(dates,dates[1:]))
        out.append({"root":CODES[code][0],"contractCode":code,"contractUnit":CODES[code][2],
                    "scope":"futures-only","category":"asset-manager-institutional",
                    "first":dates[0].isoformat(),"last":dates[-1].isoformat(),"rows":len(dates),
                    "recentRows":len(recent_days),"recentNetComputable":sum(records[d][0] is not None for d in recent_days),
                    "recentNetToOpenInterestComputable":sum(records[d][1] is not None for d in recent_days),
                    "recentRegularWeeklyPairsComputable":changes,
                    "weeklyGapCount":sum(b<TRANSITION and (b-a).days>7 for a,b in zip(dates,dates[1:])),
                    "postTransitionRows":sum(d>=TRANSITION for d in dates)})
    return {"source":"CFTC public TFF Futures Only","sourceFile":path.name,"sha256":digest(path),
            "excludedOtherContractRows":ignored,"contracts":out,"descriptiveOnly":True,
            "cashInstitutionalNetFlow":None,**no_model()}


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("kind",choices=["h6","tff"])
    ap.add_argument("file",type=Path)
    ap.add_argument("--through",required=True)
    ap.add_argument("--recent-from",required=True)
    ap.add_argument("--existing-official-candidate",action="store_true",help="attest existing user upload/source policy; not independently authenticated")
    args=ap.parse_args()
    require(args.existing_official_candidate,"explicit existing direct-source candidate only")
    fn=review_h6 if args.kind=="h6" else review_tff
    print(json.dumps(fn(args.file,through=args.through,recent_from=args.recent_from),ensure_ascii=False,indent=2))


if __name__=="__main__":
    main()
