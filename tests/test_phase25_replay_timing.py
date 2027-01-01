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
