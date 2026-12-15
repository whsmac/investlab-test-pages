import sys,json,unittest
from pathlib import Path
from itertools import combinations
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_spread_window_grouping import group_windows,review_events
class TestWindowGrouping(unittest.TestCase):
    def test_touching_and_transitive_overlap(self):
        w=[('2026-01-02','2026-01-05'),('2026-01-05','2026-01-07'),('2026-01-06','2026-01-08')]
        r=group_windows(w)
        self.assertEqual((r['overlapPairs'],r['overlapGroupCount'],r['maxNonoverlapCount']),(2,1,2))
        self.assertEqual(r['selectedExitDates'],['2026-01-02','2026-01-06'])
        self.assertIsNone(r['independentSampleCount'])
        with self.assertRaises(ValueError):group_windows(w+[w[0]])
    def test_greedy_matches_bruteforce(self):
        d=['2026-01-02','2026-01-05','2026-01-06','2026-01-07','2026-01-08']
        w=[(d[0],d[-1]),(d[1],d[2]),(d[3],d[4])]
        r=group_windows(w)
        brute=max(len(c) for k in range(len(w)+1) for c in combinations(w,k) if all(b<x or y<a for (a,b),(x,y) in combinations(c,2)))
        self.assertEqual(r['maxNonoverlapCount'],brute)
        self.assertEqual(r,group_windows(list(reversed(w))))
    def test_exact_match_and_right_censoring(self):
        d=['2026-01-02','2026-01-05','2026-02-05']
        e=[{'exit':'2026-01-02','n':5},{'exit':'2026-01-06','n':5},{'exit':None,'n':60}]
        r=review_events(e,{'NDX':d,'SPX':d},consent=True)
        self.assertEqual(r['results'][0]['candidateCount'],1)
        self.assertEqual(r['results'][1]['candidateCount'],0)
        self.assertIsNone(r['actualMarketReturns'])
        with self.assertRaises(ValueError):review_events(e,{'NDX':d,'SPX':d})
    def test_recorded_matches_prior(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        r=json.loads((p/'spread-window-grouping-20261215.json').read_text())
        prior=json.loads((p/'spread-sensitivity-20261215.json').read_text())
        self.assertEqual(len(r['results']),16)
        for x in r['results']:
            a=next(y for y in prior['dateCoverage'] if y['minimumObservedDays']==x['minimumObservedDays'])
            self.assertEqual(x['candidateCount'],a['candidateHorizonCounts'][str(x['horizonMonths'])])
            self.assertEqual(x['overlapPairs'],a['overlappingWindowPairs'][str(x['horizonMonths'])])
            self.assertEqual(sum(x['groupSizes']),x['candidateCount'])
            self.assertEqual(len(x['selectedExitDates']),x['maxNonoverlapCount'])
            self.assertIsNone(x['independentSampleCount'])
        self.assertEqual([x['maxNonoverlapCount'] for x in r['results']],[5,4,4,4,3,2,2,2,2,2,2,2,2,2,2,2])
        self.assertFalse(r['modelEligible'])
