"""Official RSS discovery only; no network, redirects, raw source body persistence or summarization.
Policy relevance is a reviewer decision; never treat the RSS description as the original.
"""
import argparse, json, re, sys
from email.utils import parsedate_to_datetime
from datetime import timezone
from xml.etree import ElementTree as ET
from pathlib import Path
PATTERNS={
 "policy": r"https://www\.federalreserve\.gov/newsevents/pressreleases/monetary\d{8}[a-z]\.htm",
 "speech": r"https://www\.federalreserve\.gov/newsevents/speech/[a-z]+\d{8}[a-z]\.htm"
}
def parse(raw,group):
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper() or len(raw)>2_000_000: raise ValueError()
    root=ET.fromstring(raw)
    if root.tag!="rss" or not root.findall("./channel/item"): raise ValueError()
    out=[];seen=set()
    for item in root.findall("./channel/item"):
        url=item.findtext("link");title=item.findtext("title");stamp=parsedate_to_datetime(item.findtext("pubDate"))
        if not re.fullmatch(PATTERNS[group],url or "") or not title or stamp.tzinfo is None or url in seen: raise ValueError()
        seen.add(url)
        out.append({"releaseUrl":url,"title":title.strip(),"publishedAt":stamp.astimezone(timezone.utc).isoformat().replace("+00:00","Z"),"group":group,"action":"review-original-if-new-and-policy-related"})
    return sorted(out,key=lambda x:x["publishedAt"],reverse=True)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("group",choices=PATTERNS);p.add_argument("rawfile");a=p.parse_args()
    try: json.dump(parse(Path(a.rawfile).read_bytes(),a.group),sys.stdout,ensure_ascii=False)
    except Exception: sys.stderr.write("Board RSS refused; record discovery failure, no automatic write.\n");sys.exit(1)
