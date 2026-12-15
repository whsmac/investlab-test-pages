import sys,json,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_spread_sensitivity import review_rows,runs,direction,add_months,coverage
class TestSensitivity(unittest.TestCase):
    def test_strict_boundary_and_types(self):
        r=[('2026-01-02',410,400),('2026-01-05',410,405),('2026-01-06',405,405),('2026-01-07',410,405),('2026-01-08',405,410)]
        x=runs(r,0);self.assertEqual([e['n'] for e in x],[2,1]);self.assertEqual(x[0]['exitDayType'],'short-fall');self.assertEqual(x[1]['exitDayType'],'both')
        self.assertEqual([e['n'] for e in runs(r,-5)],[1])
        self.assertEqual(direction(2,5),'long-rise');self.assertEqual(direction(-5,-2),'short-fall')
        self.assertEqual(add_months('2024-01-31',1),'2024-02-29')
        self.assertEqual(runs(r[:1],0)[0]['exit'],None)
    def test_coverage_overlap_and_no_substituted_exit(self):
        events=[{'exit':'2026-01-02','n':5},{'exit':'2026-01-05','n':20},{'exit':'2026-01-06','n':1},{'exit':None,'n':60}]
        d=['2026-01-02','2026-01-05','2026-02-05','2026-04-06','2026-07-06','2027-01-05']
        x=coverage(events,{'NDX':d,'SPX':d})
        self.assertEqual(x[0]['completedRuns'],3);self.assertEqual(x[0]['exactExitDateMatches'],2)
        self.assertEqual(x[0]['candidateHorizonCounts']['12'],2);self.assertEqual(x[0]['overlappingWindowPairs']['1'],1)
        self.assertEqual(x[-1]['completedRuns'],0)
    def test_scoped_left_boundary_not_new_candidate(self):
        from phase2_spread_window_grouping import review_rows as group_rows
        rows=[('1999-12-31',4,3),('2000-01-03',4,3),('2000-01-04',4,4),('2000-01-05',4,3),('2000-01-06',4,4)]
        dates=['2000-01-04','2000-01-06','2000-02-07']
        idx={'NDX':dates,'SPX':dates}
        r=review_rows(rows,idx,consent=True)
        self.assertEqual(r['dates'],4);self.assertEqual(r['sensitivity'][0]['runs'],2)
        self.assertEqual(r['excludedLeftBoundaryRunCount'],1)
        self.assertEqual(r['dateCoverage'][0]['completedRuns'],1)
        self.assertEqual(r['dateCoverage'][0]['exactExitDateMatches'],1)
        g=group_rows(rows,idx,consent=True)
        self.assertEqual(g['excludedLeftBoundaryRunCount'],1)
        self.assertEqual(g['results'][0]['candidateCount'],1)
        self.assertEqual(g['results'][0]['selectedExitDates'],['2000-01-06'])
        self.assertIsNone(g['actualMarketReturns'])
        self.assertFalse(g['modelEligible'])
    def test_recorded_aggregate(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        r=json.loads((p/'spread-sensitivity-20261215.json').read_text())
        b=json.loads((p/'nominal-spread-observed-20261215.json').read_text())
        self.assertEqual(r['dates'],b['dates']);self.assertEqual(r['sensitivity'][0]['runs'],b['episodeCount'])
        self.assertEqual(r['sensitivity'][0]['days'],b['counts']['negative'])
        self.assertEqual(sum(r['exits']['day'].values()),25);self.assertEqual(sum(r['exits']['whole'].values()),25)
        self.assertEqual([x['exactExitDateMatches'] for x in r['dateCoverage']],[8,4,2,2])
        self.assertEqual(r['dateCoverage'][0]['overlappingWindowPairs']['12'],6)
        self.assertIsNone(r['actualMarketReturns']);self.assertIsNone(r['independentSampleCount']);self.assertFalse(r['modelEligible'])
