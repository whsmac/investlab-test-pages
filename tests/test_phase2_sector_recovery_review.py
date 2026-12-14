import copy,datetime as dt,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_sector_recovery_review import review
def fixture():
    dates=[];d=dt.date(2024,1,1)
    while len(dates)<12:
        if d.weekday()<5:dates.append(d.isoformat())
        d+=dt.timedelta(days=1)
    def rows(values):
        return [{'date':d,'value':v,'availableDate':d} for d,v in zip(dates,values)]
    return {'format':'INVESTLAB_SECTOR_RECOVERY_LOCAL_V1','study':'dollar-em','definitions':{'driverId':'synthetic-dollar','driverUnit':'index-points','sectorId':'synthetic-sector','benchmarkId':'synthetic-benchmark','returnBasis':'price','currency':'USD'},'plan':{'cutoff':'2024-02-01','anchors':[dates[3],dates[6],dates[9]],'lookback':2,'horizon':2,'declineThreshold':5,'relativeRecoveryPct':0},'sessions':dates,'driver':rows([100,99,90,100,99,98,100,99,90,100,100,100]),'sector':rows([100,100,100,100,105,110,100,99,98,100,99,95]),'benchmark':rows([100]*12)}
class SectorRecoveryTests(unittest.TestCase):
    def test_signal_control_and_failure(self):
        r=review(fixture(),local_review_confirmed=True)
        self.assertEqual(r['groups']['signal']['n'],2)
        self.assertEqual(r['groups']['signal']['recovered'],1)
        self.assertEqual(r['groups']['control']['n'],1)
        self.assertEqual(r['falseDiscoveryRate'],0.5)
        self.assertFalse(r['modelEligible']);self.assertFalse(r['actualPerformanceVerified'])
    def test_missing_late_and_future_are_not_controls(self):
        p=fixture();p['driver'][2]['availableDate']=p['sessions'][3]
        p['sector'][8]['value']=None
        p['plan']['cutoff']=p['sessions'][11]
        r=review(p,local_review_confirmed=True)
        self.assertEqual([x['status'] for x in r['audit']],['driver-missing-or-late','outcome-missing-or-late','pending'])
        self.assertEqual(r['includedCount'],0);self.assertIsNone(r['falseDiscoveryRate'])
    def test_overlap_definition_and_permission(self):
        p=fixture()
        with self.assertRaises(ValueError):review(p)
        q=copy.deepcopy(p);q['plan']['anchors']=[q['sessions'][3],q['sessions'][4]]
        with self.assertRaises(ValueError):review(q,local_review_confirmed=True)
        q=copy.deepcopy(p);q['definitions']['driverUnit']='bp'
        with self.assertRaises(ValueError):review(q,local_review_confirmed=True)
    def test_bp_and_negative_oil(self):
        p=fixture();p['study']='yield-homebuilders';p['definitions']['driverUnit']='percent-level';p['plan']['declineThreshold']=25
        for r,v in zip(p['driver'],[5,4.9,4.5]*4):r['value']=v
        self.assertTrue(review(p,local_review_confirmed=True)['audit'][0]['signal'])
        p['study']='oil-consumer';p['definitions']['driverUnit']='USD-per-barrel';p['driver'][0]['value']=-1
        self.assertEqual(review(p,local_review_confirmed=True)['audit'][0]['status'],'nonpositive-driver-peak')

    def test_path_detail_and_recovery_loss(self):
        p=fixture()
        p['sector'][4]['value']=110
        p['sector'][5]['value']=95
        r=review(p,local_review_confirmed=True);a=r['audit'][0]
        self.assertEqual(a['driverPeakDate'],p['sessions'][0])
        self.assertAlmostEqual(a['driverPreviousDecline'],1)
        self.assertAlmostEqual(a['driverLatestDecline'],10)
        self.assertEqual(a['firstRecoveryDate'],p['sessions'][4])
        self.assertEqual(a['firstRecoveryObservations'],1)
        self.assertFalse(a['recovered'])
        self.assertFalse(a['recoveryRetainedAtHorizon'])
        self.assertAlmostEqual(a['maxDrawdownPct'],100*(95/110-1))
        self.assertEqual(a['drawdownPeakDate'],p['sessions'][4])
        self.assertEqual(a['drawdownTroughDate'],p['sessions'][5])
        self.assertIsNone(a['drawdownRecoveryDate'])
        self.assertEqual(r['groups']['signal']['recoveryThenLostCount'],1)
        self.assertEqual(r['coverage']['signal']['included'],2)
        self.assertFalse(r['comparison']['matchedControlsVerified'])
    def test_numeric_failure_is_not_a_control_or_outcome(self):
        p=fixture();p['sector'][3]['value']=1e-320
        r=review(p,local_review_confirmed=True)
        self.assertEqual(r['audit'][0]['status'],'outcome-numeric-range')
        self.assertIsNone(r['audit'][0]['sectorReturnPct'])
        self.assertTrue(r['audit'][0]['signal'])
        self.assertEqual(r['coverage']['signal']['outcome-numeric-range'],1)
        self.assertEqual(r['includedCount'],2)
    def test_cutoff_and_missing_breakdown(self):
        p=fixture();p['driver'][2]['availableDate']=p['sessions'][3]
        p['sector'][8]['value']=None;p['plan']['cutoff']=p['sessions'][11]
        r=review(p,local_review_confirmed=True)
        self.assertEqual(r['coverage']['unclassified'],{'driver-missing-or-late':1,'pending':1})
        self.assertEqual(r['coverage']['control'],{'outcome-missing-or-late':1})
        self.assertIsNone(r['comparison']['recoveryRateDifferencePctPoints'])
        self.assertTrue(all(x['firstRecoveryDate'] is None for x in r['audit']))
