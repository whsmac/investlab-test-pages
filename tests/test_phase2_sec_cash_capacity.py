import sys
import unittest
import json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_sec_cash_capacity import (QUARTERS, METRICS, CIKS, quarter_value, window_metrics,
                                      analyze, metadata, direction, review)


def row(start, end, value, filed, accession='0000000001-26-000001', form='10-Q'):
    return dict(start=start, end=end, val=value, filed=filed, accn=accession, form=form)


def gaap(metric, rows):
    return {METRICS[metric]: {'units': {'USD': rows}}}


class CashCapacityTest(unittest.TestCase):
    def test_window_scope_and_quarter_candidates(self):
        self.assertEqual(len(QUARTERS), 12)
        self.assertEqual((QUARTERS[0], QUARTERS[-1]), ('2023-12-31', '2026-09-30'))
        e = '2026-06-30'
        direct = row('2026-04-01', e, 20, '2026-07-31')
        ytd = row('2026-01-01', e, 30, '2026-07-31')
        prior = row('2026-01-01', '2026-03-31', 10, '2026-04-30')
        self.assertEqual(quarter_value(gaap('cashPpe', [direct, ytd, prior]), 'cashPpe', e, 1), (20, 'agreed'))
        self.assertEqual(quarter_value(gaap('cashPpe', [direct, ytd, {**prior, 'val': 8}]), 'cashPpe', e, 1), (None, 'conflicting'))
        self.assertEqual(quarter_value(gaap('cashPpe', [ytd]), 'cashPpe', e, 1), (None, 'no-candidate'))
        self.assertEqual(quarter_value(gaap('cashPpe', [{**direct, 'filed': '2026-12-09'}]), 'cashPpe', e, 1), (None, 'no-candidate'))

    def test_msft_different_fiscal_year_and_no_fallback(self):
        e = '2026-03-31'
        ytd = row('2025-07-01', e, 90, '2026-04-30')
        prior = row('2025-07-01', '2025-12-31', 50, '2026-01-31')
        self.assertEqual(quarter_value(gaap('operatingCash', [ytd, prior]), 'operatingCash', e, 7), (40, 'agreed'))
        self.assertEqual(quarter_value(gaap('operatingCash', [ytd, prior]), 'operatingCash', e, 1), (None, 'no-candidate'))
        self.assertEqual(quarter_value({'SalesRevenueNet': {'units': {'USD': [row('2026-01-01', e, 10, '2026-04-30')]}}}, 'revenue', e, 1), (None, 'no-candidate'))
        self.assertEqual(quarter_value(gaap('cashPpe', [row('2026-01-01', e, -1, '2026-04-30')]), 'cashPpe', e, 1), (None, 'invalid-sign'))

    def test_four_quarters_and_denominator_safety(self):
        r = window_metrics(dict(revenue=[100]*4, operatingIncome=[10]*4, cashPpe=[20]*4, operatingCash=[30]*4))
        self.assertEqual(r['cashAfterPpe'], 40)
        self.assertAlmostEqual(r['cashPpeToOcfPct'], 100*80/120)
        self.assertEqual(r['operatingMarginPct'], 10)
        z = window_metrics(dict(revenue=[0]*4, operatingIncome=[-1]*4, cashPpe=[1]*4, operatingCash=[-2]*4))
        self.assertEqual(z['cashAfterPpe'], -12)
        self.assertIsNone(z['cashPpeToOcfPct'])
        self.assertIsNone(z['operatingMarginPct'])
        m = window_metrics(dict(revenue=[100]*4, operatingIncome=[10]*4, cashPpe=[20, None, 20, 20], operatingCash=[30]*4))
        self.assertIsNone(m['cashPpe']); self.assertIsNone(m['cashAfterPpe'])
        self.assertEqual(m['operatingCash'], 120)
        self.assertEqual(direction(None, 0), 'unknown')

    def test_metadata_excludes_values_and_issuer_directions(self):
        payloads = {ticker: {'cik': cik, 'facts': {'us-gaap': {}}} for ticker, cik in CIKS.items()}
        private = analyze(payloads, consent=True)
        a = metadata(private, 'fixture')
        self.assertEqual(a['quarterMetricSlots'], 288)
        self.assertEqual(a['quarterStatusCounts']['no-candidate'], 288)
        self.assertEqual(a['windows'][2]['eligibleIssuerCounts']['cashPpeToOcfPct'], 0)
        self.assertEqual(a['comparableLatestTwoWindows']['cashAfterPpe'], 0)
        self.assertNotIn('issuers', a)
        self.assertFalse(a['aiRoiComputed']); self.assertFalse(a['issuerAmountsOrRatiosPublished'])
        self.assertFalse(private['publicationAllowed'])
        with self.assertRaises(ValueError): analyze(payloads)
        with self.assertRaises(ValueError): review(b'bad', '0'*64, consent=True)

    def test_recorded_actual_audit_is_metadata_only_and_conserves_counts(self):
        a = json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/sec-cash-capacity-a01-803-20261218.json').read_text())
        self.assertEqual(a['quarters'], list(QUARTERS))
        self.assertEqual(a['quarterMetricSlots'], 6*12*4)
        self.assertEqual(sum(a['quarterStatusCounts'].values()), a['quarterMetricSlots'])
        self.assertEqual(a['quarterStatusCounts'], {'agreed':222,'no-candidate':54,'conflicting':12,'invalid-sign':0})
        self.assertEqual(a['windows'][2]['eligibleIssuerCounts']['cashPpeToOcfPct'], 4)
        self.assertEqual(a['comparableLatestTwoWindows']['cashPpeToOcfPct'], 3)
        self.assertTrue(a['privateArithmeticPerformed'])
        for k in ('issuerAmountsOrRatiosPublished','sourceVerified','firstAvailableVerified','filingsReconciled','aiSpecificCapexVerified','aiRoiComputed','modelEligible'):
            self.assertIs(a[k], False)
        self.assertNotIn('issuers', a)


if __name__ == '__main__':
    unittest.main()
