import unittest
from scripts.phase25_replay_timing import first_windows, shared_editions


class ReportTiming(unittest.TestCase):
    def test_boundary_and_repeated_edition(self):
        record = dict(date='2026-04-01', published='2026-04-10', source='Nasdaq',
                      url='https://www.nasdaq.com/', kind='보고/추정')
        cutoffs = ['2026-04-10', '2026-04-24']
        records = [record, record, dict(record, date='2026-04-02'),
                   dict(record, published='2026-04-24')]
        first, last = first_windows(records, cutoffs, '2026-04-30')
        self.assertEqual(first['observations'], ['2026-04-01', '2026-04-02'])
        self.assertEqual(first['firstLaterCutoff'], cutoffs[1])
        self.assertIsNone(last['firstLaterCutoff'])
        rows = [dict(id=k, label=k, datedReports=[first, last]) for k in ('a', 'b')]
        shared = shared_editions({s: dict(indicators=rows) for s in ('NDX', 'SPX')})
        self.assertEqual(len(shared), 2)
        self.assertEqual(shared[0]['indicators'], {'a': 'a', 'b': 'b'})
        with self.assertRaises(ValueError):
            first_windows([dict(record, date='2026-04-11')], cutoffs, '2026-04-30')

    def test_only_policy_decisions_can_precede_effective_date(self):
        record = dict(date='2026-12-10', published='2026-12-09', source='Federal Reserve',
                      url='https://www.federalreserve.gov/', kind='보고', publicationKind='결정일 · 관측일은 효력일')
        args = ([record], ['2026-12-09', '2026-12-10'], '2026-12-29')
        self.assertEqual(first_windows(*args, 'fed_target_range')[0]['firstLaterCutoff'], '2026-12-10')
        with self.assertRaises(ValueError):
            first_windows(*args, 'sofr')

    def test_report_date_is_not_an_observation(self):
        record = dict(date=None, published='2026-12-04', source='Longbridge',
                      url='https://longbridge.com/', kind='추정/전망', publicationKind='보도 · 전망 · 산정일 미확인')
        args = ([record], ['2026-12-04', '2026-12-14'], '2026-12-29')
        edition, = first_windows(*args, 'nasdaq100_growth_margin')
        self.assertEqual(edition['observations'], [])
        self.assertEqual(edition['firstLaterCutoff'], '2026-12-14')
        with self.assertRaises(ValueError):
            first_windows(*args, 'sofr')
        record.pop('publicationKind')
        with self.assertRaises(ValueError):
            first_windows(*args, 'nasdaq100_growth_margin')
