"""Offline validation of five-menu TEST Pilot bundle; no real services needed."""
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from scripts.validate_pilot_site_integration import (
    CORE, MENU, validate_five_year_coverage, validate_menu_pages,
)


def synthetic_public_quotes():
    first = date(2021, 11, 22)
    days = [(first + timedelta(days=n)).isoformat() for n in range(1099)]
    days.append("2026-11-19")
    rows = [{"ticker": ticker, "trading_date": day, "close_price": "100",
             "currency": "USD", "price_basis": "unadjusted_close"}
            for ticker in CORE for day in days]
    return {"row_count": len(rows), "observations": rows}


class PilotSiteIntegrationTests(unittest.TestCase):
    def test_valid_five_year_daily_prices_have_separate_issuer_coverage(self):
        result = validate_five_year_coverage(synthetic_public_quotes(), date(2026, 11, 20))
        self.assertEqual(set(result), set(CORE))
        self.assertTrue(all(entry["rows"] == 1100 for entry in result.values()))
        self.assertEqual(result["TSLA"]["first"], "2021-11-22")
        self.assertEqual(result["TSLA"]["last"], "2026-11-19")

    def test_short_history_is_not_misrepresented_as_five_years(self):
        candidate = synthetic_public_quotes()
        candidate["observations"] = [r for r in candidate["observations"]
                                      if r["ticker"] != "TSLA" or r["trading_date"] >= "2023-01-01"]
        candidate["row_count"] = len(candidate["observations"])
        with self.assertRaisesRegex(ValueError, "TSLA: insufficient"):
            validate_five_year_coverage(candidate, date(2026, 11, 20))

    def test_stale_core_close_blocks_site_integration(self):
        candidate = synthetic_public_quotes()
        for row in candidate["observations"]:
            if row["ticker"] == "META" and row["trading_date"] == "2026-11-19":
                row["trading_date"] = "2026-11-01"
        with self.assertRaisesRegex(ValueError, "META: last daily close"):
            validate_five_year_coverage(candidate, date(2026, 11, 20))

    def test_all_five_home_links_and_transitive_modules_required(self):
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            company = ("id=\"financialTicker\" value=\"3y\" value=\"5y\" "
                       "companyPeriodStart alignCompanyPriceSeries loadPublishedYahooReview "
                       "readPublishedSecFinancials operating_income_usd_bn operating_margin_pct")
            for target in MENU.values():
                (root / target).write_text(company if target == "company-investment-analysis.html"
                                           else "<html>TEST preview</html>", encoding="utf-8")
            home = " ".join(f'<a href="./{target}">{title}</a>' for title, target in MENU.items())
            (root / "index.html").write_text(home, encoding="utf-8")
            result = validate_menu_pages(root)
            self.assertEqual(set(result), set(MENU.values()))
            (root / "data-management.html").unlink()
            with self.assertRaisesRegex(ValueError, "target is missing"):
                validate_menu_pages(root)

    def test_versioned_local_modules_still_require_existing_safe_paths(self):
        from scripts.validate_yahoo_test_site_preview import check_transitive_modules
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            (root / "a.mjs").write_text("import {b} from './b.mjs?v=release-2';", encoding="utf-8")
            (root / "b.mjs").write_text("export const b=1;", encoding="utf-8")
            self.assertEqual(check_transitive_modules(root, "a.mjs"), 2)
            (root / "b.mjs").unlink()
            with self.assertRaisesRegex(ValueError, "Broken transitive"):
                check_transitive_modules(root, "a.mjs")
            (root / "a.mjs").write_text("import {b} from './b.mjs?other=1';", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Unsupported"):
                check_transitive_modules(root, "a.mjs")

    def test_pdf_directory_url_is_specific_optional_resource_not_a_missing_module(self):
        from scripts.validate_yahoo_test_site_preview import check_transitive_modules, pdf_runtime_assets
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            loader = root / "src/ledger/pilot-pdf-reader.mjs"
            loader.parent.mkdir(parents=True)
            loader.write_text("const root=new URL('../../vendor/pdfjs/',import.meta.url);")
            self.assertEqual(check_transitive_modules(root, "src/ledger/pilot-pdf-reader.mjs"), 1)
            self.assertEqual(pdf_runtime_assets(root), "not-staged")
            with self.assertRaisesRegex(ValueError, "required but not staged"):
                pdf_runtime_assets(root, required=True)
            # A static import of the same directory is still invalid.
            loader.write_text("import {x} from '../../vendor/pdfjs/';")
            with self.assertRaisesRegex(ValueError, "Broken transitive"):
                check_transitive_modules(root, "src/ledger/pilot-pdf-reader.mjs")
            # Other source URLs are not exempted.
            other = loader.with_name("other.mjs")
            other.write_text("const root=new URL('../../vendor/pdfjs/',import.meta.url);")
            with self.assertRaisesRegex(ValueError, "Broken transitive"):
                check_transitive_modules(root, "src/ledger/other.mjs")
            loader.write_text("const root=new URL('../../vendor/pdfjs/',import.meta.url); import {x} from './missing.mjs';")
            with self.assertRaisesRegex(ValueError, "Broken transitive"):
                check_transitive_modules(root, "src/ledger/pilot-pdf-reader.mjs")

    def test_pdf_runtime_partial_and_unsafe_staging_fails_closed(self):
        from scripts.validate_yahoo_test_site_preview import pdf_runtime_assets
        with tempfile.TemporaryDirectory() as work:
            root = Path(work)
            runtime = root / "vendor/pdfjs"
            runtime.mkdir(parents=True)
            with self.assertRaisesRegex(ValueError, "Incomplete PDF runtime"):
                pdf_runtime_assets(root)
            # Dummy bytes are completeness-only fixtures; actual engine runs in browser CI.
            for filename in ("pdf.mjs", "pdf.worker.mjs", "LICENSE"):
                (runtime / filename).write_bytes(b"x" * (100001 if filename.endswith(".mjs") else 1))
            for name, filename in (("cmaps", "test.bcmap"), ("standard_fonts", "test.pfb"), ("wasm", "test.wasm")):
                folder = runtime / name
                folder.mkdir()
                (folder / filename).write_bytes(b"x")
            self.assertEqual(pdf_runtime_assets(root, required=True), "assets-staged")
            (runtime / "wasm/test.wasm").unlink()
            with self.assertRaisesRegex(ValueError, "Incomplete PDF runtime asset directory"):
                pdf_runtime_assets(root)
            (runtime / "wasm/test.wasm").symlink_to(runtime / "LICENSE")
            with self.assertRaisesRegex(ValueError, "Unsafe PDF runtime asset"):
                pdf_runtime_assets(root)


if __name__ == "__main__":
    unittest.main()
