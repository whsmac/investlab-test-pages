import sys,json,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_nominal_spread_observed import describe,describe_windows,review
class TestSpread(unittest.TestCase):
    def test_zero_ends_episode_and_open_episode(self):
        r=describe([('2026-01-02',4.2,4.1),('2026-01-05',4.3,4.1),('2026-01-06',4.2,4.2),('2026-01-07',4.2,4.3),('2026-01-08',4.2,4.1)],consent=True)
        self.assertEqual(r['counts'],{'positive':1,'zero':1,'negative':3})
        self.assertEqual(r['episodeCount'],2)
        self.assertEqual(r['longest'][0],{'first':'2026-01-02','last':'2026-01-05','n':2,'min':-20,'firstNonnegative':'2026-01-06'})
        self.assertIsNone(r['longest'][1]['firstNonnegative']);self.assertFalse(r['modelEligible'])
        for bad in [[('2026-01-03',4,3)],[('2026-01-02',4.123,3)],[('2026-01-02',4,3),('2026-01-02',3,4)]]:
            with self.assertRaises(ValueError):describe(bad,consent=True)
        with self.assertRaises(ValueError):review([b'x']*3,b'x',consent=True)
    def test_research_floor_and_left_boundary(self):
        rows=[('1999-12-31',4,1),('2000-01-03',4,3),('2000-01-04',4,4),('2023-12-08',4,3),('2023-12-11',4,3),('2026-12-08',3,4)]
        r=describe(rows,consent=True)
        self.assertEqual(r['dates'],5);self.assertEqual(r['minBp'],-100)
        self.assertTrue(r['leftBoundaryInverted']);self.assertEqual(r['first'],'2000-01-03')
        w=describe_windows(rows,consent=True)
        self.assertEqual(w['recent']['scope']['start'],'2023-12-09')
        self.assertEqual(w['recent']['dates'],2);self.assertTrue(w['recent']['leftBoundaryInverted'])
        self.assertFalse(w['modelEligible']);self.assertIsNone(w['predictiveResults'])
        with self.assertRaises(ValueError):describe(rows,consent=True,start='1999-01-01')
        with self.assertRaises(ValueError):describe(rows,consent=True,start='2027-01-01')
        with self.assertRaises(ValueError):describe_windows(rows)
    # Retain the historical aggregate, not a new scoped result.
    def test_recorded_counts(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        r=json.loads((p/'nominal-spread-observed-20261215.json').read_text())
        a=json.loads((p/'macro-upload-review-20261215.json').read_text())
        self.assertEqual(r['dates'],a['crosschecks']['nominalCandidateCombinedRows'])
        self.assertEqual(sum(r['counts'].values()),r['dates'])
        self.assertEqual(r['episodeCount'],25);self.assertEqual(r['longest'][0]['n'],537)
        self.assertEqual(r['lastBp'],14);self.assertEqual(r['year2026']['dates'],238)
        self.assertIsNone(r['predictiveResults']);self.assertFalse(r['marketReturnsUsed'])
