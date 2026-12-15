"""Read-only verification of the previously acquired research artifact.
No download, extracted file creation, source authentication or empirical claim.
"""
import hashlib,json,zipfile,io
from phase2_sector_recovery_review import day,need,number
from phase2_sector_recovery_local import unique_object,reject_constant

def inspect_archive(raw, expected_sha256, *, local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review required")
    need(isinstance(raw,bytes) and 0<len(raw)<=8_000_000,"archive size")
    digest=hashlib.sha256(raw).hexdigest()
    need(digest==expected_sha256,"archive digest mismatch")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries=z.infolist();names=[i.filename for i in entries]
        need(0<len(entries)<=40 and len(set(names))==len(names)
             and sum(i.file_size for i in entries)<=16_000_000,"archive members/size")
        need(z.testzip() is None,"archive CRC")
        history=z.read("research/history.json")
        evaluation=z.read("research/evaluation.json")
        h=json.loads(history,object_pairs_hook=unique_object,parse_constant=reject_constant)
        need(h["format"]=="INVESTLAB_PATTERN_RESEARCH_V1" and h["database_writes"]==0,"history format")
        dates={};summaries=[]
        for ticker in ("NDX","SPX"):
            s=h["series"][ticker];rows=s["rows"]
            need(s["ticker"]==ticker and s["priceBasis"]=="index_close"
                 and 0<len(rows)==s["count"]<=30000,"index identity/count")
            ds=[x["date"] for x in rows];parsed=[day(d) for d in ds]
            need(parsed==sorted(set(parsed)) and ds[0]==s["first"] and ds[-1]==s["last"],"date identity")
            need(all(set(x)=={"date","close"} for x in rows),"history row contract")
            summaries.append(dict(ticker=ticker,rows=len(rows),uniqueDates=len(set(ds)),
                positiveClose=sum(number(x["close"]) and x["close"]>0 for x in rows),
                missingClose=sum(x["close"] is None for x in rows),
                weekendDates=sum(d.weekday()>=5 for d in parsed),ascending=True,
                first=ds[0],last=ds[-1],priceBasis=s["priceBasis"],availabilityFieldRows=0))
            dates[ticker]=set(ds)
    return dict(sha256=digest,memberCount=len(entries),historySha256=hashlib.sha256(history).hexdigest(),
        evaluationSha256=hashlib.sha256(evaluation).hexdigest(),source=h["source"],calendar=h["calendar"],
        asOf=h["asOf"],series=list(h["series"]),indices=summaries,commonDates=len(dates["NDX"]&dates["SPX"]),
        publisherOriginalVerified=False,rightsVerified=False,calendarVerified=False,firstAvailableVerified=False,
        actualStudyResults=None,modelEligible=False)
