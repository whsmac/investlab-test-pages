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

    def test_exit_yield_paths_common_cohort(self):
        import datetime as dt
        from phase2_spread_sensitivity import review_exit_yield_paths
        days=[];d=dt.date(2024,1,1)
        while len(days)<145:
            if d.weekday()<5:days.append(d.isoformat())
            d+=dt.timedelta(days=1)
        rows=[(day,4,3 if i in (0,1,3,4,9,10,79,80,139,140) else (400+i)/100) for i,day in enumerate(days)]
        r=review_exit_yield_paths(rows,consent=True);g=r['results'][0]
        self.assertTrue(r['leftBoundaryInverted'])
        self.assertEqual(g['candidateCount'],4)
        self.assertEqual(g['includedCount'],2)
        self.assertEqual(g['overlapCount'],1)
        self.assertEqual(g['incompleteCount'],1)
        self.assertEqual([x['status'] for x in g['audit']],['included','overlap','included','incomplete'])
        self.assertEqual([x['n'] for x in g['horizons']],[2,2])
        self.assertEqual([x['spreadMeanBp'] for x in g['horizons']],[20,60])
        self.assertEqual([x['shortMeanBp'] for x in g['horizons']],[0,0])
        self.assertIsNone(r['actualMarketReturns']);self.assertIsNone(r['predictiveResults']);self.assertFalse(r['modelEligible'])
        self.assertEqual(r['results'][1]['includedCount'],0)
        self.assertIsNone(r['results'][1]['horizons'][0]['spreadMeanBp'])
        with self.assertRaises(Exception):review_exit_yield_paths(rows)

    def test_exit_type_segments_share_reserved_cohort(self):
        import datetime as dt
        from phase2_spread_sensitivity import review_exit_yield_paths
        days=[];d=dt.date(2024,1,1)
        while len(days)<145:
            if d.weekday()<5:days.append(d.isoformat())
            d+=dt.timedelta(days=1)
        rows=[(day,4,4) for day in days]
        # Three separated exits: two fit; the middle one overlaps the first.
        for i,a,b in [(2,5,4),(3,4,4),(9,5,4),(10,5,5),(75,5,4),(76,4.5,4.5)]:
            rows[i]=(days[i],a,b)
        r=review_exit_yield_paths(rows,consent=True)['results'][0]
        self.assertEqual([a['exitDayType'] for a in r['audit']],['short-fall','long-rise','both'])
        self.assertEqual([a['status'] for a in r['audit']],['included','overlap','included'])
        g={s['exitDayType']:s for s in r['exitDaySegments']}
        self.assertEqual(sum(s['includedCount'] for s in g.values()),r['includedCount'])
        self.assertEqual(sum(s['candidateCount'] for s in g.values()),r['candidateCount'])
        self.assertEqual(g['long-rise']['candidateCount'],1)
        self.assertEqual(g['long-rise']['includedCount'],0)
        self.assertIsNone(g['long-rise']['horizons'][0]['spreadMeanBp'])
        for j,h in enumerate(r['horizons']):
            self.assertEqual(sum(s['horizons'][j]['n'] for s in g.values()),h['n'])
            self.assertAlmostEqual(sum(s['includedCount']*s['horizons'][j]['spreadMeanBp'] for s in g.values() if s['includedCount'])/h['n'],h['spreadMeanBp'])

    def test_exit_policy_proximity_incomplete_samples(self):
        from phase2_spread_sensitivity import review_exit_policy_proximity
        rows=[('2024-01-02',4,3),('2024-01-03',4,4),('2024-01-04',4,3),('2024-01-05',4,4),('2024-01-08',4,3),('2024-01-09',4,4),('2024-05-01',4,3),('2024-05-02',4,4)]
        policy={'historyComplete':False,'rows':[{'date':'2024-01-02','action':'hike','changeBp':25},{'date':'2024-02-01','action':'cut','changeBp':-25}]}
        r=review_exit_policy_proximity(rows,policy,consent=True,start='2024-01-01')
        self.assertTrue(r['leftBoundaryInverted'])
        self.assertEqual(r['exitCount'],3)
        self.assertEqual(r['matchedExitCount'],2)
        self.assertEqual(r['unmatchedExitCount'],1)
        self.assertEqual(r['distinctMatchedPolicyDates'],2)
        self.assertEqual([x['calendarDayOffset'] for x in r['results'][0]['matches']],[-3,27])
        self.assertEqual(r['results'][-1]['status'],'no-stored-sample')
        self.assertFalse(r['noMatchImpliesHold']);self.assertFalse(r['historyComplete'])
        self.assertIsNone(r['predictiveResults']);self.assertFalse(r['modelEligible'])
        with self.assertRaises(ValueError):review_exit_policy_proximity(rows,policy)
        with self.assertRaises(ValueError):review_exit_policy_proximity(rows,{**policy,'historyComplete':True},consent=True)
        with self.assertRaises(ValueError):review_exit_policy_proximity(rows,{**policy,'rows':policy['rows']+[policy['rows'][0]]},consent=True)
        with self.assertRaises(ValueError):review_exit_policy_proximity(rows,{**policy,'rows':[{'date':'2024-01-02','action':'cut','changeBp':25}]},consent=True)
