#!/usr/bin/env python3
"""Validate offline TEST site preview assets; no network, deployment or DB access."""
import argparse
from datetime import date
import hashlib
import json
import re
from pathlib import Path

REQUIRED = (
    "index.html",
    "investment-strategy-tracker.html",
    "src/ui/pilot-strategy-tracker-page.mjs",
    "src/strategy/strategy-tracker-storage.mjs",
    "test-yahoo-price-review.html",
    "test-my-portfolio-ledger.html",
    "src/market/yahoo-latest-prices.mjs",
    "src/ledger/yahoo-portfolio-price-fill.mjs",
    "src/market/load-published-yahoo-review.mjs",
    "src/market/yahoo-review-chart-series.mjs",
    "src/market/yahoo-chart-freshness.mjs",
    "src/market/read-yahoo-test-company-map.mjs",
    "src/market/read-test-price-snapshot.mjs",
    "src/market/review-yahoo-test-browser.mjs",
    "data/yahoo-public-review.json",
)
EXPECTED = {"MSFT", "GOOGL", "AMZN", "META", "TSLA"}


def pdf_runtime_assets(site: Path, *, required=False):
    """PDF.js is a separately staged, optional same-origin runtime, not a JS module directory.
    A completely absent runtime is allowed for ordinary previews (the UI reports unavailable);
    a partial or unsafe runtime is never allowed. Candidate PDF checks require the real staging.
    This is an asset completeness check, not proof of executable correctness or version.
    """
    root = site / "vendor" / "pdfjs"
    if root.is_symlink() or root.parent.is_symlink():
        raise ValueError("Unsafe PDF runtime path")
    if not root.exists():
        if required:
            raise ValueError("PDF runtime assets required but not staged")
        return "not-staged"
    if not root.is_dir():
        raise ValueError("PDF runtime path must be a directory")
    for name, minimum in (("pdf.mjs", 100001), ("pdf.worker.mjs", 100001), ("LICENSE", 1)):
        f = root / name
        if f.is_symlink() or not f.is_file() or f.stat().st_size < minimum:
            raise ValueError("Incomplete PDF runtime asset: " + name)
    for name, extensions in (("cmaps", {".bcmap"}), ("standard_fonts", {".pfb", ".ttf", ".otf"}), ("wasm", {".wasm"})):
        folder = root / name
        if folder.is_symlink() or not folder.is_dir():
            raise ValueError("Incomplete PDF runtime asset directory: " + name)
        if any(item.is_symlink() for item in folder.iterdir()):
            raise ValueError("Unsafe PDF runtime asset: " + name)
        if not any(item.is_file() and item.suffix in extensions and item.stat().st_size > 0 for item in folder.iterdir()):
            raise ValueError("Incomplete PDF runtime asset directory: " + name)
    return "assets-staged"


def check_transitive_modules(site: Path, entry: str):
    """Reject missing or out-of-bundle dependencies imported by TEST ES modules."""
    visited = set()
    pending = [Path(entry)]
    while pending:
        relative = pending.pop()
        if relative in visited:
            continue
        visited.add(relative)
        source = site / relative
        if not source.is_file():
            raise ValueError("Missing local module: " + relative.as_posix())
        if source.suffix not in {".html", ".js", ".mjs"}:
            continue
        content = source.read_text(encoding="utf-8")
        specifiers = [(p, False) for p in re.findall(r"""from\s+["'](\.{1,2}/[^"']+)["']""", content)]
        specifiers += [(p, True) for p in re.findall(r"""new\s+URL\(\s*["'](\.{1,2}/[^"']+)["']\s*,\s*import\.meta\.url\s*\)""", content)]
        if source.suffix == ".html":
            for script_src in re.findall(r"""<script\b[^>]*\bsrc=["']([^"']+)["']""", content, flags=re.IGNORECASE):
                if not re.match(r"^(?:https?:)?//", script_src):
                    specifiers.append((script_src if script_src.startswith(("./", "../")) else "./" + script_src, False))
        for specifier, is_url in specifiers:
            # Only an explicit safe cache-version query is supported.
            import_path, separator, query = specifier.partition("?")
            if separator and not re.fullmatch(r"v=[A-Za-z0-9._-]{1,80}", query):
                raise ValueError("Unsupported local module query: " + specifier)
            if "#" in import_path:
                raise ValueError("Unsupported local module fragment: " + specifier)
            target = (source.parent / import_path).resolve()
            try:
                target_relative = target.relative_to(site.resolve())
            except ValueError as error:
                raise ValueError("Module import escapes TEST site: " + specifier) from error
            # Exactly this existing loader's directory URL resolves additional runtime files
            # only on explicit PDF reading; it is not a general allowance for missing imports.
            if (is_url and relative.as_posix() == "src/ledger/pilot-pdf-reader.mjs"
                    and specifier == "../../vendor/pdfjs/" and target_relative.as_posix() == "vendor/pdfjs"):
                pdf_runtime_assets(site)
                continue
            if not target.is_file():
                raise ValueError("Broken transitive module import: " + relative.as_posix() + " -> " + specifier)
            pending.append(target_relative)
    return len(visited)


def validate_preview(site: Path, *, require_pdf_runtime=False):
    missing = [name for name in REQUIRED if not (site / name).is_file()]
    if missing:
        raise ValueError("Missing preview files: " + ", ".join(missing))
    if (site / ".git").exists() or (site / ".github").exists():
        raise ValueError("Git metadata or workflows must not be in the preview")
    from scripts.assemble_yahoo_test_site_preview import public_asset
    for candidate in site.rglob("*"):
        if not candidate.is_file():
            continue
        relative = candidate.relative_to(site)
        if relative.as_posix() in {"data/yahoo-public-review.json", "data/market-index-benchmarks.json", "data/market-trends-public-review.json", "data/portfolio-etf-quotes.json", "data/portfolio-public-history.json"}:
            continue
        if not public_asset(relative):
            raise ValueError("Unexpected non-public preview file: " + relative.as_posix())
    pdf_assets = pdf_runtime_assets(site, required=require_pdf_runtime)
    history = site / "data/portfolio-public-history.json"
    if history.exists():
        if history.is_symlink() or history.stat().st_size > 2_000_000:
            raise ValueError("Unsafe history asset")
        from scripts.portfolio_history_public import verify_history
        verify_history(json.loads(history.read_text(encoding="utf-8")))
    optional_etf = site / "data/portfolio-etf-quotes.json"
    if optional_etf.exists():
        if optional_etf.is_symlink() or optional_etf.stat().st_size > 8_000:
            raise ValueError("Unsafe TEST ETF public quotes asset")
        from scripts.portfolio_etf_quotes_test import verify_snapshot
        try:
            verify_snapshot(json.loads(optional_etf.read_text(encoding="utf-8")))
        except (ValueError,TypeError,KeyError,OverflowError) as exc:
            raise ValueError("Invalid TEST ETF public quotes snapshot") from exc
    review_snapshot = site / "data/sec-financial-review-20261124.txt"
    if review_snapshot.exists():
        if review_snapshot.is_symlink() or review_snapshot.stat().st_size != 8425 or hashlib.sha256(review_snapshot.read_bytes()).hexdigest() != "62af62179792df99f45a4b1b5e81a900778f9ee16c8d9dbdb8a90827866ac1b8":
            raise ValueError("SEC initial review snapshot integrity mismatch")
    optional_sec = site / "data/sec-quarterly-financials.json"
    if optional_sec.exists():
        if optional_sec.is_symlink() or optional_sec.stat().st_size > 1_000_000:
            raise ValueError("Unsafe TEST SEC financial asset")
        sec_data = json.loads(optional_sec.read_text(encoding="utf-8"))
        rows = sec_data.get("rows", [])
        if (sec_data.get("format") != "INVESTLAB_SEC_QUARTERLY_PREVIEW_V1"
            or sec_data.get("source") != "SEC Company Facts"
            or sec_data.get("database_writes") != 0 or not isinstance(rows, list)
            or not rows or len(rows) > 300):
            raise ValueError("Invalid TEST SEC quarterly financial preview")
        for row in rows:
            if (row.get("ticker") not in {"MSFT", "GOOGL", "AMZN", "META", "TSLA", "SPCX"}
                or row.get("status") != "SEC_XBRL_PRELIMINARY"
                or not re.fullmatch(r"\d{4}-Q[1-4]", row.get("fiscal_period", ""))
                or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", row.get("period_end", ""))
                or not str(row.get("source_url", "")).startswith("https://data.sec.gov/api/xbrl/companyfacts/")):
                raise ValueError("Invalid TEST SEC quarterly financial row")
    optional_market = site / "data/market-index-benchmarks.json"
    if optional_market.exists():
        if optional_market.is_symlink() or optional_market.stat().st_size > 1_000_000:
            raise ValueError("Unsafe benchmark file")
        market = json.loads(optional_market.read_text(encoding="utf-8"))
        rows = market.get("observations")
        if (market.get("mode") != "BENCHMARK_REVIEW_ONLY" or
            market.get("source") != "Yahoo Finance" or
            market.get("database_writes") != 0 or market.get("writes_performed") != 0 or
            not isinstance(rows,list) or market.get("row_count") != len(rows) or
            not 40 <= len(rows) <= 6000):
            raise ValueError("Invalid benchmark metadata")
        seen = set()
        coverage = {"NDX": [], "SPX": []}
        for row in rows:
            ticker = row.get("ticker")
            day = row.get("date")
            try:
                price = float(row.get("close"))
                valid_date = date.fromisoformat(day).isoformat() == day
            except (TypeError,ValueError):
                raise ValueError("Invalid benchmark date or level")
            if (ticker not in coverage or row.get("source_symbol") != {"NDX":"^NDX","SPX":"^GSPC"}[ticker] or
                row.get("unit") != "index_points" or row.get("currency") != "USD" or
                row.get("price_basis") != "index_close" or not valid_date or
                not (0 < price < float("inf")) or (ticker,day) in seen):
                raise ValueError("Invalid benchmark observation")
            seen.add((ticker,day))
            coverage[ticker].append(day)
        if any(len(days)<20 for days in coverage.values()):
            raise ValueError("Incomplete benchmark coverage")
    optional_trends = site / "data/market-trends-public-review.json"
    if optional_trends.exists():
        if optional_trends.is_symlink() or optional_trends.stat().st_size > 2_000_000:
            raise ValueError("Unsafe market trends file")
        trends = json.loads(optional_trends.read_text(encoding="utf-8"))
        rows = trends.get("observations")
        if (trends.get("mode") != "MARKET_TRENDS_REVIEW_ONLY"
            or trends.get("source") != "Yahoo Finance"
            or trends.get("database_writes") != 0 or trends.get("writes_performed") != 0
            or not isinstance(rows,list) or not 1 <= len(rows) <= 20000
            or trends.get("row_count") != len(rows)):
            raise ValueError("Invalid market trends metadata")
        from math import isfinite
        from scripts.yahoo_market_trends_test import SYMBOLS
        seen=set()
        for row in rows:
            sym=row.get("ticker")
            day=row.get("trading_date")
            try:
                close=float(row.get("close_price"))
                if date.fromisoformat(day).isoformat()!=day:raise ValueError("Not ISO")
            except (TypeError,ValueError):
                raise ValueError("Invalid trends close or date")
            if (sym not in SYMBOLS or row.get("source_symbol") != sym
                or row.get("currency") != "USD" or row.get("price_basis") != "unadjusted_close"
                or not isfinite(close) or close <= 0 or (sym,day) in seen):
                raise ValueError("Invalid market trends observation")
            seen.add((sym,day))
    data = json.loads((site / "data/yahoo-public-review.json").read_text(encoding="utf-8"))
    if (data.get("mode") != "REVIEW_ONLY" or data.get("source") != "Yahoo Finance"
            or data.get("database_insert_authorized") is not False
            or data.get("writes_performed") != 0
            or not isinstance(data.get("observations"), list)
            or data.get("row_count") != len(data["observations"])
            or not data["observations"]):
        raise ValueError("Invalid published-review data")
    from scripts.export_yahoo_public_review import build_public_snapshot
    try:
        sanitized = build_public_snapshot(data)
    except (ValueError, KeyError, TypeError, OverflowError) as error:
        raise ValueError("Invalid public Yahoo observations") from error
    if sanitized["observations"] != sorted(data["observations"], key=lambda row: (row["ticker"], row["trading_date"])):
        raise ValueError("Public Yahoo observations contain unexpected or unsanitized fields")
    tickers = {row.get("ticker") for row in data["observations"]}
    if not EXPECTED.issubset(tickers) or tickers - EXPECTED - {"SPCX"}:
        raise ValueError("Unexpected ticker coverage: " + str(sorted(tickers)))
    html = (site / "test-yahoo-price-review.html").read_text(encoding="utf-8")
    if "loadPublishedYahooReview({origin:location.href})" not in html:
        raise ValueError("Browser published JSON loader is not wired")
    if 'id="preview"' not in html or "void autoLoadYahooReview()" not in html or "renderReviewCharts(" not in html:
        raise ValueError("Yahoo chart preview or startup auto-loading is not wired")
    if 'id="freshness"' not in html or "assessYahooChartFreshness(snapshot)" not in html:
        raise ValueError("Yahoo data freshness warning is not wired")
    if "reviewYahooCandidate(candidate,snapshot,companyMap)" not in html:
        raise ValueError("Browser read-only review is not wired")
    for import_path in re.findall(r'from\s+["\'](\./[^"\']+)["\']', html):
        target = site / import_path.removeprefix("./")
        if not target.is_file():
            raise ValueError("Broken local module import: " + import_path)
    portfolio = (site / "test-my-portfolio-ledger.html").read_text(encoding="utf-8")
    for marker in ('id="yahoo-price-fill"', "loadPublishedYahooReview({origin:location.href})",
                   "previewYahooPortfolioPriceFill(snapshot,view.holdings,prices)",
                   "el('portfolio-price-calc').click()"):
        if marker not in portfolio:
            raise ValueError("TEST portfolio Yahoo integration missing: " + marker)
    for import_path in re.findall(r'from\s+["\'](\./[^"\']+)["\']', portfolio):
        target = site / import_path.removeprefix("./")
        if not target.is_file():
            raise ValueError("Broken TEST portfolio module import: " + import_path)
    if not (site / "market-trends.html").is_file():
        raise ValueError("Pilot market-trends.html missing")
    if 'href="./market-trends.html"' not in (site / "index.html").read_text(encoding="utf-8"):
        raise ValueError("Market Trends home navigation missing")
    checked_modules = check_transitive_modules(site, "test-my-portfolio-ledger.html") + check_transitive_modules(site, "test-yahoo-price-review.html")
    checked_modules += check_transitive_modules(site, "market-trends.html")
    if (site / "research-dashboard.html").is_file():
        if 'href="./pattern-research.html"' not in (site / "index.html").read_text(encoding="utf-8"):
            raise ValueError("Independent pattern research home link missing")
        pattern_page = site / "pattern-research.html"
        if not pattern_page.is_file() or 'href="./research-dashboard.html"' not in pattern_page.read_text(encoding="utf-8"):
            raise ValueError("Pattern research to model dashboard navigation missing")
        checked_modules += check_transitive_modules(site, "pattern-research.html")
        asset = site / "research/public-price-history.json"
        if asset.exists():
            if asset.is_symlink() or asset.stat().st_size > 5_000_000:
                raise ValueError("Unsafe public chart asset")
            chart = json.loads(asset.read_text(encoding="utf-8"))
            if set(chart) != {"format", "source", "calendar", "asOf", "requestedFrom", "database_writes", "series"} or chart.get("database_writes") != 0 or chart.get("format") != "INVESTLAB_PATTERN_RESEARCH_V1":
                raise ValueError("Invalid public chart metadata")
            if set(chart["series"]) != {"NDX", "SPX", "TSLA", "TQQQ", "QLD", "USD", "BITU"}:
                raise ValueError("Invalid public chart tickers")
            for ticker, entry in chart["series"].items():
                if entry.get("status") == "unavailable":
                    if set(entry) != {"status"}:
                        raise ValueError("Invalid unavailable series")
                    continue
                if entry.get("status") != "ok" or set(entry) != {"status", "ticker", "source_symbol", "priceBasis", "count", "first", "last", "rows"} or entry["ticker"] != ticker or entry["count"] != len(entry["rows"]):
                    raise ValueError("Unexpected public chart series field")
                for row in entry["rows"]:
                    fields = set(row)
                    if not {"date", "close"} <= fields or fields - {"date", "close", "open", "high", "low", "volume"} or (ticker in {"NDX", "SPX"} and "volume" in fields):
                        raise ValueError("Unexpected public chart row field")
        summary = json.loads((site / "research/research-summary.json").read_text(encoding="utf-8"))
        if summary.get("format") != "INVESTLAB_RESEARCH_DASHBOARD_V1" or summary.get("notificationsEnabled") is not False or summary.get("retrospective") is not True:
            raise ValueError("Research dashboard safety gate failed")
        checked_modules += check_transitive_modules(site, "src/ui/research-dashboard-page.mjs")
        checked_modules += check_transitive_modules(site, "src/ui/pattern-research-page.mjs")
        if (site / "macro-research.html").is_file():
            if 'href="./macro-research.html"' not in (site / "research-dashboard.html").read_text(encoding="utf-8"):
                raise ValueError("Macro research navigation missing")
            macro = json.loads((site / "research/macro-research-summary.json").read_text(encoding="utf-8"))
            if macro.get("format") != "INVESTLAB_MACRO_SUMMARY_V1" or macro.get("notificationsEnabled") is not False or macro.get("retrospective") is not True:
                raise ValueError("Macro research safety gate failed")
            checked_modules += check_transitive_modules(site, "src/ui/macro-research-page.mjs")
        if (site / "model-review.html").is_file():
            if 'href="./model-review.html"' not in (site / "research-dashboard.html").read_text(encoding="utf-8"):
                raise ValueError("Model review navigation missing")
            model_review = json.loads((site / "research/model-review.json").read_text(encoding="utf-8"))
            if model_review.get("format") != "INVESTLAB_MODEL_REVIEW_V1" or model_review.get("notificationsEnabled") is not False or model_review.get("retrospective") is not True:
                raise ValueError("Model review safety gate failed")
            if (site / "research/forward-review.json").is_file():
                forward = json.loads((site / "research/forward-review.json").read_text(encoding="utf-8"))
                if forward.get("format") != "INVESTLAB_FORWARD_REVIEW_V1" or forward.get("notificationsEnabled") is not False or forward.get("nonoverlapping") is not True:
                    raise ValueError("Forward review safety gate failed")
            checked_modules += check_transitive_modules(site, "src/ui/model-review-page.mjs")
    # For the integrated research Pilot, check all seven entry pages and their
    # local script/worker dependencies. Keep the older phase-one preview valid.
    if 'id="phase2PilotEntry"' in (site / "index.html").read_text(encoding="utf-8"):
        for research_page in ("market-research-overview.html", "pattern-research.html",
                              "long-risk-research.html", "market-inflection-research.html",
                              "model-review.html", "knowledge-center.html", "institution-outlook.html"):
            if f'href="./{research_page}"' not in (site / "index.html").read_text(encoding="utf-8"):
                raise ValueError("Phase 2 research entry missing: " + research_page)
            checked_modules += check_transitive_modules(site, research_page)
        if 'href="./news-briefing.html"' in (site / "index.html").read_text(encoding="utf-8"):
            raise ValueError("Retired news briefing is still a home menu")
        if 'href="knowledge-center.html#knowledgeBriefing"' not in (site / "news-briefing.html").read_text(encoding="utf-8"):
            raise ValueError("Legacy briefing handoff missing")
        checked_modules += check_transitive_modules(site, "news-briefing.html")
    # The live Pilot company chart imports an additional alignment module.
    # Validate its full import chain before publishing the TEST site.
    if (site / "company-investment-analysis.html").is_file():
        checked_modules += check_transitive_modules(site, "company-investment-analysis.html")
    if (site / "my-portfolio.html").is_file():
        checked_modules += check_transitive_modules(site, "my-portfolio.html")
    if (site / "investment-performance.html").is_file():
        checked_modules += check_transitive_modules(site, "investment-performance.html")
        checked_modules += check_transitive_modules(site, "src/ui/pilot-investment-performance-page.mjs")
    for page in ("index.html","my-portfolio.html","investment-performance.html","virtual-trade-simulator.html","company-investment-analysis.html","market-trends.html","pilot-ledger.html","data-management.html"):
        if 'href="./investment-strategy-tracker.html"' not in (site / page).read_text(encoding="utf-8"):
            raise ValueError("Tracker navigation missing: " + page)
    checked_modules += check_transitive_modules(site, "src/ui/pilot-strategy-tracker-page.mjs")
    checked_modules += check_transitive_modules(site, "virtual-trade-simulator.html")
    checked_modules += check_transitive_modules(site, "src/ui/pilot-strategy-start-panel.mjs")
    simulator_html = (site / "virtual-trade-simulator.html").read_text(encoding="utf-8")
    if 'id="startTrackOpen"' not in simulator_html or "wireStrategyStart(" not in simulator_html:
        raise ValueError("Simulator strategy activation missing")
    tracker_html = (site / "investment-strategy-tracker.html").read_text(encoding="utf-8")
    if any('id="' + key + '"' in tracker_html for key in ("saveStrategy","applyPlan","newStrategy","importPlan")):
        raise ValueError("Duplicate strategy authoring controls in tracker")
    if './src/ui/pilot-strategy-tracker-page.mjs' not in tracker_html:
        raise ValueError("Tracker entry module missing")
    loader = (site / "src/market/load-published-yahoo-review.mjs").read_text(encoding="utf-8")
    if "./data/yahoo-public-review.json" not in loader:
        raise ValueError("Published JSON path does not match preview asset")
    return {"mode": "TEST_SITE_STATIC_VALIDATION", "checks_passed": True,
            "published": False, "database_writes": 0,
            "rows": data["row_count"], "tickers": sorted(tickers),
            "json_sha256": hashlib.sha256((site / "data/yahoo-public-review.json").read_bytes()).hexdigest(),
            "local_module_imports_checked": checked_modules,
            "pdf_runtime_assets": pdf_assets}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", type=Path, required=True)
    parser.add_argument("--require-pdf-runtime", action="store_true", help="Require separately staged PDF.js assets")
    args = parser.parse_args()
    print(json.dumps(validate_preview(args.site, require_pdf_runtime=args.require_pdf_runtime), ensure_ascii=False))


if __name__ == "__main__":
    main()
