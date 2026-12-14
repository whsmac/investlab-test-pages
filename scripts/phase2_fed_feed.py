"""D6 Federal Reserve RSS metadata collector, explicit one-shot CLI only.

Official RSS directory and disclaimer reviewed 2026-12-14.
No scheduler, article download, paid access, database, or model ingestion.
"""
import argparse
import datetime as dt
import email.utils
import hashlib
import json
import re
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROUTES = {
    "fed-monetary": "https://www.federalreserve.gov/feeds/press_monetary.xml",
    "fed-speeches": "https://www.federalreserve.gov/feeds/speeches_and_testimony.xml",
    "fed-notes": "https://www.federalreserve.gov/feeds/feds_notes.xml",
}
DIRECTORY = "https://www.federalreserve.gov/feeds/feeds.htm"
POLICY = "https://www.federalreserve.gov/disclaimer.htm"
LIMIT = 2_000_000
MAX_ITEMS = 500


def need(condition, message):
    if not condition:
        raise ValueError(message)


def utc(s):
    need(isinstance(s, str), "missing timestamp")
    d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    need(d.tzinfo is not None, "timezone required")
    return d.astimezone(dt.timezone.utc)


def stamp(d):
    return d.astimezone(dt.timezone.utc).isoformat().replace("+00:00", "Z")


def article_url(s):
    u = urllib.parse.urlsplit(s)
    need(u.scheme == "https" and u.netloc == "www.federalreserve.gov"
         and u.path.startswith("/") and not u.fragment, "unexpected link")
    return s


def parse_feed(raw, route_id, collected_at):
    need(route_id in ROUTES and isinstance(raw, bytes) and 0 < len(raw) <= LIMIT,
         "invalid feed route or size")
    cutoff = utc(collected_at)
    # UTF-8 only; reject DTD/entity declarations before XML parsing.
    xml = raw.decode("utf-8-sig")
    need("\x00" not in xml and not re.search(r"<!\s*(DOCTYPE|ENTITY)\b", xml, re.I),
         "unsafe XML")
    root = ET.fromstring(xml)
    need(root.tag == "rss" and len(root.findall("channel")) == 1, "unexpected RSS structure")
    channel = root.find("channel")
    items = channel.findall("item")
    need(len(items) <= MAX_ITEMS, "feed item limit")
    found = {}
    for item in items:
        def value(name):
            nodes = item.findall(name)
            need(len(nodes) == 1 and not len(nodes[0]), "invalid item field: " + name)
            return (nodes[0].text or "").strip()
        title, link, published = value("title"), article_url(value("link")), value("pubDate")
        need(0 < len(title) <= 1000 and len(link) <= 2048, "invalid metadata")
        date = email.utils.parsedate_to_datetime(published)
        need(date is not None and date.tzinfo is not None, "publication timezone missing")
        date = date.astimezone(dt.timezone.utc)
        need(date <= cutoff, "future publication")
        # Only metadata is retained. A changed title/date does not establish a revised forecast.
        identity = hashlib.sha256(link.encode()).hexdigest()
        version = hashlib.sha256(json.dumps([title, link, stamp(date)],
                                          ensure_ascii=False).encode()).hexdigest()
        row = {"documentKey": identity, "versionRef": version, "title": title,
               "sourceUrl": link, "publishedAt": stamp(date), "sourceId": route_id,
               "collectedAt": stamp(cutoff), "firstAvailableVerified": False,
               "modelEligible": False}
        need(identity not in found or found[identity] == row, "conflicting item metadata")
        found[identity] = row
    return list(found.values())


def compare_metadata(rows, known):
    """Compare with previously saved metadata version keys; never infer missing items are deleted."""
    need(isinstance(known, dict) and len(known) <= 100000
         and all(isinstance(k, str) and isinstance(v, str)
                 and re.fullmatch(r"[0-9a-f]{64}", k) and re.fullmatch(r"[0-9a-f]{64}", v)
                 for k, v in known.items()), "invalid prior metadata map")
    return [{"status": "new-metadata" if r["documentKey"] not in known
             else "unchanged-metadata" if known[r["documentKey"]] == r["versionRef"]
             else "changed-metadata", **r} for r in rows]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch_once(route_id):
    """Allowlisted exact endpoint, no redirect, bounded response, no arbitrary URL input."""
    need(route_id in ROUTES, "unregistered route")
    opener = urllib.request.build_opener(NoRedirect())
    req = urllib.request.Request(ROUTES[route_id], headers={
        "User-Agent": "INVESTLAB research RSS reader/0.1",
        "Accept": "application/rss+xml, application/xml, text/xml",
    })
    with opener.open(req, timeout=15) as response:
        need(response.geturl() == ROUTES[route_id], "unexpected final URL")
        need(response.headers.get_content_type() in
             ("application/rss+xml", "application/xml", "text/xml"), "unexpected content type")
        raw = response.read(LIMIT + 1)
    return raw


def collect(route_id, known=None, fetch=fetch_once, now=None):
    need(route_id in ROUTES, "unregistered route")
    known = {} if known is None else known
    # Validate before I/O.
    compare_metadata([], known)
    now = now or (lambda: stamp(dt.datetime.now(dt.timezone.utc)))
    try:
        raw = fetch(route_id)
        rows = compare_metadata(parse_feed(raw, route_id, now()), known)
        status = ("empty-feed" if not rows else "metadata-changes"
                  if any(r["status"] != "unchanged-metadata" for r in rows)
                  else "no-metadata-change")
        return {"sourceId": route_id, "status": status, "rows": rows,
                "sourcePolicy": POLICY, "modelEligible": False}
    except urllib.error.HTTPError as exc:
        status = "access-blocked" if exc.code in (401, 403) else "rate-limited" if exc.code == 429 else "http-failure"
    except (urllib.error.URLError, TimeoutError, OSError):
        status = "transport-failure"
    except (ValueError, TypeError, ET.ParseError):
        status = "format-review"
    return {"sourceId": route_id, "status": status, "rows": [],
            "sourcePolicy": POLICY, "modelEligible": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("route", choices=ROUTES)
    parser.add_argument("--fetch", action="store_true", help="explicitly perform one request")
    args = parser.parse_args()
    if not args.fetch:
        parser.error("--fetch required for live request")
    result = collect(args.route)
    # Local stdout, no persistence or GitHub publication.
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
